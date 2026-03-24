from flask import Blueprint, request, jsonify
from models import db, User, Feedback, ActivityLog
from routes.auth import token_required, role_required
from datetime import datetime
import json

users_bp = Blueprint('users', __name__)


@users_bp.route('/api/users', methods=['GET'])
@token_required
@role_required('admin')
def get_all_users(current_user):
    role = request.args.get('role')
    if role:
        users = User.query.filter_by(role=role).all()
    else:
        users = User.query.all()
    return jsonify({'users': [u.to_dict() for u in users]})


@users_bp.route('/api/users/<int:user_id>', methods=['GET'])
@token_required
def get_user(current_user, user_id):
    if current_user.role == 'fresher' and current_user.id != user_id:
        return jsonify({'error': 'Access denied'}), 403
    user = User.query.get_or_404(user_id)
    return jsonify({'user': user.to_dict()})


@users_bp.route('/api/users/<int:user_id>', methods=['PUT'])
@token_required
def update_user(current_user, user_id):
    if current_user.role == 'fresher' and current_user.id != user_id:
        return jsonify({'error': 'Access denied'}), 403
    if current_user.role not in ['admin'] and current_user.id != user_id:
        return jsonify({'error': 'Access denied'}), 403
    user = User.query.get_or_404(user_id)
    data = request.get_json()
    allowed_fields = ['name', 'department', 'avatar']
    if current_user.role == 'admin':
        allowed_fields += ['role', 'mentor_id', 'buddy_id', 'risk_score', 'rank_badge']
    for field in allowed_fields:
        if field in data:
            setattr(user, field, data[field])
    db.session.commit()
    return jsonify({'user': user.to_dict()})


@users_bp.route('/api/users/<int:user_id>', methods=['DELETE'])
@token_required
@role_required('admin')
def delete_user(current_user, user_id):
    user = User.query.get_or_404(user_id)
    user.is_active = False
    db.session.commit()
    return jsonify({'message': 'User deactivated'})


@users_bp.route('/api/users/mentees', methods=['GET'])
@token_required
def get_mentees(current_user):
    if current_user.role == 'mentor':
        mentees = User.query.filter_by(mentor_id=current_user.id, role='fresher').all()
    elif current_user.role == 'buddy':
        mentees = User.query.filter_by(buddy_id=current_user.id, role='fresher').all()
    else:
        return jsonify({'error': 'Access denied'}), 403
    result = []
    for u in mentees:
        from models import Task
        tasks = Task.query.filter_by(user_id=u.id).all()
        completed = sum(1 for t in tasks if t.status == 'completed')
        user_data = u.to_dict()
        user_data['task_completion'] = round((completed / len(tasks) * 100) if tasks else 0, 1)
        result.append(user_data)
    return jsonify({'mentees': result})


@users_bp.route('/api/users/<int:user_id>/digital-twin', methods=['GET'])
@token_required
def get_digital_twin(current_user, user_id):
    if current_user.role == 'fresher' and current_user.id != user_id:
        return jsonify({'error': 'Access denied'}), 403
    user = User.query.get_or_404(user_id)
    from models import Task, Video, SentimentLog
    from ai_engine import generate_digital_twin
    tasks = [t.to_dict() for t in Task.query.filter_by(user_id=user_id).limit(20).all()]
    videos = [v.to_dict() for v in Video.query.filter_by(user_id=user_id).all()]
    sentiments = [s.to_dict() for s in SentimentLog.query.filter_by(user_id=user_id).all()]
    completed_count = sum(1 for t in tasks if t['status'] == 'completed')
    twin_data = generate_digital_twin(
        {'name': user.name, 'completed_tasks': completed_count, 'role': user.role},
        tasks, videos, sentiments
    )
    user.digital_twin = json.dumps(twin_data)
    db.session.commit()
    return jsonify({'digital_twin': twin_data, 'user': user.to_dict()})


@users_bp.route('/api/users/<int:user_id>/risk', methods=['GET'])
@token_required
@role_required('admin', 'mentor')
def get_risk_score(current_user, user_id):
    from models import Task, SentimentLog, ActivityLog as AL
    from ai_engine import calculate_risk_score
    user = User.query.get_or_404(user_id)
    tasks = Task.query.filter_by(user_id=user_id).all()
    now = datetime.utcnow()
    delayed = sum(1 for t in tasks if t.due_date and t.due_date < now and t.status not in ['completed'])
    completed = sum(1 for t in tasks if t.status == 'completed')
    last_sentiment = SentimentLog.query.filter_by(user_id=user_id).order_by(SentimentLog.logged_at.desc()).first()
    last_login = AL.query.filter_by(user_id=user_id, action='login').order_by(AL.logged_at.desc()).first()
    days_inactive = (now - last_login.logged_at).days if last_login else 0
    risk_data = {
        'name': user.name,
        'delayed_tasks': delayed,
        'completed_tasks': completed,
        'total_tasks': len(tasks),
        'last_sentiment': last_sentiment.sentiment if last_sentiment else 'neutral',
        'days_inactive': days_inactive
    }
    result = calculate_risk_score(risk_data)
    user.risk_score = result['risk_level']
    db.session.commit()
    return jsonify({'risk': result, 'user_id': user_id})


@users_bp.route('/api/users/<int:user_id>/skill-dna', methods=['GET'])
@token_required
def get_skill_dna(current_user, user_id):
    if current_user.role == 'fresher' and current_user.id != user_id:
        return jsonify({'error': 'Access denied'}), 403
    user = User.query.get_or_404(user_id)
    from models import Task
    from ai_engine import generate_skill_dna
    from models import AssessmentSubmission
    tasks = Task.query.filter_by(user_id=user_id, status='completed').count()
    submissions = AssessmentSubmission.query.filter_by(user_id=user_id).all()
    scores = [s.score for s in submissions if s.score]
    skill_dna = generate_skill_dna(tasks, scores, [])
    user.skill_dna = json.dumps(skill_dna)
    db.session.commit()
    return jsonify({'skill_dna': skill_dna})


@users_bp.route('/api/feedback', methods=['POST'])
@token_required
def submit_feedback(current_user):
    data = request.get_json()
    to_user_id = data.get('to_user_id')
    if not to_user_id:
        return jsonify({'error': 'Target user required'}), 400
    # Validate role permissions
    if current_user.role == 'fresher':
        # Freshers can only give peer feedback
        category = 'peer'
    elif current_user.role in ['mentor', 'buddy']:
        category = current_user.role
    else:
        category = data.get('category', 'admin')
    feedback = Feedback(
        from_user_id=current_user.id,
        to_user_id=to_user_id,
        feedback_text=data.get('feedback_text', ''),
        score=data.get('score'),
        category=category
    )
    db.session.add(feedback)
    db.session.commit()
    return jsonify({'message': 'Feedback submitted', 'feedback': feedback.to_dict()}), 201


@users_bp.route('/api/feedback/<int:user_id>', methods=['GET'])
@token_required
def get_feedback(current_user, user_id):
    # Only admin can see scores - others see text only
    feedbacks = Feedback.query.filter_by(to_user_id=user_id).all()
    result = []
    for f in feedbacks:
        fd = f.to_dict()
        if current_user.role != 'admin':
            fd.pop('score', None)
        result.append(fd)
    return jsonify({'feedback': result})


@users_bp.route('/api/leaderboard', methods=['GET'])
@token_required
def get_leaderboard(current_user):
    from models import Task, AssessmentSubmission
    freshers = User.query.filter_by(role='fresher').all()
    board = []
    for u in freshers:
        tasks = Task.query.filter_by(user_id=u.id, status='completed').count()
        submissions = AssessmentSubmission.query.filter_by(user_id=u.id).all()
        avg_score = sum(s.score for s in submissions if s.score) / len(submissions) if submissions else 0
        board.append({
            'user': u,
            'user_id': u.id,
            'tasks_completed': tasks,
            'avg_assessment_score': round(avg_score, 1),
        })
    board.sort(key=lambda x: (x['tasks_completed'], x['avg_assessment_score']), reverse=True)

    if current_user.role == 'fresher':
        user_rank = next((i + 1 for i, m in enumerate(board) if m['user_id'] == current_user.id), 0)
        return jsonify({'rank': user_rank})

    for i, item in enumerate(board):
        item['rank'] = i + 1
        item['user'] = item['user'].to_dict()
    return jsonify({'leaderboard': board})
