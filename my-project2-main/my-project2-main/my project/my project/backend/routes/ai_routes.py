from flask import Blueprint, request, jsonify
from models import db, SentimentLog, ActivityLog, User
from routes.auth import token_required, role_required
from ai_engine import analyze_sentiment, generate_learning_path
from datetime import datetime
import json

ai_bp = Blueprint('ai', __name__)


@ai_bp.route('/api/ai/sentiment', methods=['POST'])
@token_required
def log_sentiment(current_user):
    data = request.get_json()
    mood_text = data.get('mood_text', '')
    if not mood_text:
        return jsonify({'error': 'Mood text required'}), 400
    user = User.query.get(current_user.id)
    joining_date = user.joining_date or datetime.utcnow()
    days = (datetime.utcnow() - joining_date).days
    week_number = (days // 7) + 1
    result = analyze_sentiment(mood_text, current_user.name, week_number)
    log = SentimentLog(
        user_id=current_user.id,
        mood_text=mood_text,
        sentiment=result.get('sentiment', 'neutral'),
        stress_level=result.get('stress_level', 0.0),
        confusion_level=result.get('confusion_level', 0.0),
        ai_analysis=json.dumps(result),
        week_number=week_number
    )
    db.session.add(log)
    act_log = ActivityLog(user_id=current_user.id, action='sentiment_logged', details=f'Week {week_number}')
    db.session.add(act_log)
    db.session.commit()
    return jsonify({'analysis': result, 'week_number': week_number}), 201


@ai_bp.route('/api/ai/sentiment/history', methods=['GET'])
@token_required
def get_sentiment_history(current_user):
    user_id = request.args.get('user_id', current_user.id)
    if current_user.role == 'fresher':
        user_id = current_user.id
    logs = SentimentLog.query.filter_by(user_id=user_id).order_by(SentimentLog.logged_at.desc()).limit(12).all()
    result = []
    for l in logs:
        d = l.to_dict()
        try:
            d['full_analysis'] = json.loads(l.ai_analysis) if l.ai_analysis else {}
        except:
            d['full_analysis'] = {}
        result.append(d)
    return jsonify({'sentiment_history': result})


@ai_bp.route('/api/ai/learning-path', methods=['POST'])
@token_required
def generate_path(current_user):
    from models import LearningPath
    data = request.get_json()
    role = data.get('role', current_user.role)
    skill_level = data.get('skill_level', 'beginner')
    # Check if path already exists
    existing = LearningPath.query.filter_by(user_id=current_user.id).first()
    path_data = generate_learning_path(role, skill_level, current_user.name)
    if existing:
        existing.path_data = json.dumps(path_data)
        existing.role = role
        existing.skill_level = skill_level
        db.session.commit()
        return jsonify({'learning_path': existing.to_dict()})
    lp = LearningPath(
        user_id=current_user.id,
        role=role,
        skill_level=skill_level,
        path_data=json.dumps(path_data)
    )
    db.session.add(lp)
    db.session.commit()
    return jsonify({'learning_path': lp.to_dict()}), 201


@ai_bp.route('/api/ai/learning-path', methods=['GET'])
@token_required
def get_learning_path(current_user):
    from models import LearningPath
    user_id = request.args.get('user_id', current_user.id)
    if current_user.role == 'fresher':
        user_id = current_user.id
    lp = LearningPath.query.filter_by(user_id=user_id).first()
    if not lp:
        return jsonify({'learning_path': None})
    return jsonify({'learning_path': lp.to_dict()})


@ai_bp.route('/api/ai/activity-alerts', methods=['GET'])
@token_required
@role_required('admin', 'mentor')
def get_activity_alerts(current_user):
    """Detect users with inactivity, delayed tasks, or no assessments."""
    from models import Task, AssessmentSubmission
    freshers = User.query.filter_by(role='fresher').all()
    alerts = []
    now = datetime.utcnow()
    for u in freshers:
        user_alerts = []
        # Check last activity
        last_log = ActivityLog.query.filter_by(user_id=u.id).order_by(ActivityLog.logged_at.desc()).first()
        if last_log:
            days_inactive = (now - last_log.logged_at).days
            if days_inactive > 2:
                user_alerts.append({'type': 'inactivity', 'message': f'No activity for {days_inactive} days'})
        # Check delayed tasks
        delayed_tasks = Task.query.filter_by(user_id=u.id).filter(
            Task.due_date < now, Task.status.notin_(['completed'])
        ).count()
        if delayed_tasks > 0:
            user_alerts.append({'type': 'delayed_tasks', 'message': f'{delayed_tasks} tasks overdue'})
        # Check assessments
        submissions = AssessmentSubmission.query.filter_by(user_id=u.id).count()
        if submissions == 0:
            user_alerts.append({'type': 'no_assessment', 'message': 'No assessments submitted yet'})
        if user_alerts:
            alerts.append({'user': u.to_dict(), 'alerts': user_alerts})
    return jsonify({'alerts': alerts})


@ai_bp.route('/api/ai/blogs/generate', methods=['POST'])
@token_required
@role_required('admin')
def generate_blog(current_user):
    from models import Blog
    from openai import OpenAI
    import os
    data = request.get_json()
    topic = data.get('topic', 'Clinical Data Management')
    category = data.get('category', 'Life Sciences')
    client_key = os.environ.get('OPENAI_API_KEY', '')
    content = ""
    if client_key:
        try:
            from openai import OpenAI
            cli = OpenAI(api_key=client_key)
            resp = cli.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": "You are an expert life sciences and data analytics writer at Agilisium. Write detailed, informative articles."},
                    {"role": "user", "content": f"Write a comprehensive 800-word article about '{topic}' relevant to clinical data management and life sciences analytics at Agilisium. Include practical insights, industry context, and actionable takeaways."}
                ],
                max_tokens=1200
            )
            content = resp.choices[0].message.content
        except Exception as e:
            content = None
    if not content:
        content = f"""# {topic}

## Introduction
In the dynamic world of life sciences and clinical data management, {topic} plays a crucial role in ensuring data integrity, regulatory compliance, and efficient trial management.

## Key Concepts
Clinical data management at Agilisium involves sophisticated processes for collecting, cleaning, and analyzing data from clinical trials. Our teams work with global pharmaceutical companies to ensure that every data point meets the highest standards of accuracy.

### Industry Standards
- **CDISC Standards**: SDTM and ADaM are the backbone of clinical data interchange
- **FDA 21 CFR Part 11**: Electronic records and signature compliance
- **ICH E6 (R2)**: Good Clinical Practice guidelines

## Practical Applications at Agilisium
Our data engineers and scientists apply {topic} principles across multiple therapeutic areas including oncology, rare diseases, and cardiovascular research. The integration of modern analytics platforms with traditional CDM processes is transforming how we approach clinical data.

## The Role of Technology
Advanced tools like Python, R, SAS, and specialized CDM platforms enable our teams to process millions of data points efficiently while maintaining audit trails and regulatory compliance.

## Career Development
For new hire professionals at Agilisium, mastering {topic} opens pathways to becoming specialists in regulatory submissions, statistical programming, and data architecture.

## Conclusion
As the life sciences industry evolves with real-world data and decentralized trials, {topic} remains a critical competency for every data professional at Agilisium.
"""
    words = len(content.split())
    read_time = max(1, words // 200)
    blog = Blog(
        title=topic,
        content=content,
        category=category,
        author_id=current_user.id,
        read_time=read_time,
        tags=f"{category},life sciences,clinical data,agilisium"
    )
    db.session.add(blog)
    db.session.commit()
    return jsonify({'blog': blog.to_dict()}), 201


@ai_bp.route('/api/blogs', methods=['GET'])
@token_required
def get_blogs(current_user):
    from models import Blog
    blogs = Blog.query.order_by(Blog.created_at.desc()).all()
    return jsonify({'blogs': [b.to_dict() for b in blogs]})


@ai_bp.route('/api/blogs/<int:blog_id>', methods=['GET'])
@token_required
def get_blog(current_user, blog_id):
    from models import Blog
    blog = Blog.query.get_or_404(blog_id)
    return jsonify({'blog': blog.to_dict()})


@ai_bp.route('/api/ai/webinar-check', methods=['POST'])
@token_required
def check_webinar(current_user):
    from models import Webinar
    from ai_engine import check_plagiarism
    data = request.get_json()
    title = data.get('title', '')
    description = data.get('description', '')
    if not title or not description:
        return jsonify({'error': 'Title and description required'}), 400
    plagiarism_result = check_plagiarism(description, title)
    webinar = Webinar(
        user_id=current_user.id,
        title=title,
        description=description,
        status='pending',
        plagiarism_score=plagiarism_result.get('plagiarism_score', 0),
        plagiarism_report=json.dumps(plagiarism_result)
    )
    db.session.add(webinar)
    db.session.commit()
    return jsonify({'webinar': webinar.to_dict(), 'plagiarism': plagiarism_result}), 201


@ai_bp.route('/api/webinars', methods=['GET'])
@token_required
def get_webinars(current_user):
    from models import Webinar
    if current_user.role == 'fresher':
        webinars = Webinar.query.filter_by(user_id=current_user.id).all()
    else:
        webinars = Webinar.query.all()
    return jsonify({'webinars': [w.to_dict() for w in webinars]})


@ai_bp.route('/api/webinars/<int:webinar_id>/approve', methods=['POST'])
@token_required
@role_required('admin')
def approve_webinar(current_user, webinar_id):
    from models import Webinar
    webinar = Webinar.query.get_or_404(webinar_id)
    data = request.get_json()
    webinar.status = data.get('status', 'approved')  # approved or rejected
    webinar.admin_note = data.get('note', '')
    db.session.commit()
    return jsonify({'webinar': webinar.to_dict()})


@ai_bp.route('/api/projects', methods=['GET'])
@token_required
def get_projects(current_user):
    from models import Project
    if current_user.role == 'fresher':
        projects = Project.query.filter_by(user_id=current_user.id).all()
    else:
        projects = Project.query.all()
    return jsonify({'projects': [p.to_dict() for p in projects]})


@ai_bp.route('/api/projects', methods=['POST'])
@token_required
def create_project(current_user):
    from models import Project
    data = request.get_json()
    if not data.get('title'):
        return jsonify({'error': 'Title required'}), 400
    project = Project(
        user_id=current_user.id,
        title=data['title'],
        abstract=data.get('abstract', ''),
        description=data.get('description', ''),
        output=data.get('output', ''),
        project_link=data.get('project_link', '')
    )
    db.session.add(project)
    db.session.commit()
    return jsonify({'project': project.to_dict()}), 201


@ai_bp.route('/api/ai/admin-insights', methods=['GET'])
@token_required
@role_required('admin')
def admin_insights(current_user):
    """Comprehensive admin intelligence dashboard data."""
    from models import Task, AssessmentSubmission, SentimentLog, Video
    freshers = User.query.filter_by(role='fresher').all()
    total_freshers = len(freshers)
    # Risk distribution
    risk_dist = {'low': 0, 'medium': 0, 'high': 0}
    for u in freshers:
        risk_dist[u.risk_score] = risk_dist.get(u.risk_score, 0) + 1
    # Task completion
    all_tasks = Task.query.filter(Task.user_id.in_([u.id for u in freshers])).all()
    completed_tasks = sum(1 for t in all_tasks if t.status == 'completed')
    total_tasks = len(all_tasks)
    # Sentiments
    recent_sentiments = SentimentLog.query.order_by(SentimentLog.logged_at.desc()).limit(50).all()
    sentiment_dist = {'positive': 0, 'neutral': 0, 'negative': 0}
    for s in recent_sentiments:
        sentiment_dist[s.sentiment] = sentiment_dist.get(s.sentiment, 0) + 1
    # Video journals
    total_videos = Video.query.count()
    return jsonify({
        'summary': {
            'total_freshers': total_freshers,
            'total_tasks': total_tasks,
            'completed_tasks': completed_tasks,
            'completion_rate': round((completed_tasks / total_tasks * 100) if total_tasks else 0, 1),
            'total_videos': total_videos,
        },
        'risk_distribution': risk_dist,
        'sentiment_distribution': sentiment_dist,
        'at_risk_users': [u.to_dict() for u in freshers if u.risk_score in ['medium', 'high']]
    })
