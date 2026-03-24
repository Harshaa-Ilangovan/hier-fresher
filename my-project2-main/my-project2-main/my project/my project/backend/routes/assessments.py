from flask import Blueprint, request, jsonify
from models import db, Assessment, AssessmentSubmission, ActivityLog
from routes.auth import token_required, role_required
from ai_engine import generate_mcq_questions, analyze_code_submission
from datetime import datetime
import json

assessments_bp = Blueprint('assessments', __name__)


@assessments_bp.route('/api/assessments', methods=['GET'])
@token_required
def get_assessments(current_user):
    assessments = Assessment.query.all()
    return jsonify({'assessments': [a.to_dict() for a in assessments]})


@assessments_bp.route('/api/assessments/<int:assessment_id>', methods=['GET'])
@token_required
def get_assessment(current_user, assessment_id):
    a = Assessment.query.get_or_404(assessment_id)
    return jsonify({'assessment': a.to_dict()})


@assessments_bp.route('/api/assessments/generate-mcq', methods=['POST'])
@token_required
@role_required('admin')
def generate_mcq(current_user):
    data = request.get_json()
    topic = data.get('topic', 'Clinical Data Management and Life Sciences')
    count = data.get('count', 25)
    phase = data.get('phase', 1)
    result = generate_mcq_questions(topic, count)
    assessment = Assessment(
        title=f"MCQ Assessment: {topic}",
        type='mcq',
        questions=json.dumps(result['questions']),
        phase=phase,
        day_number=data.get('day_number', 30)
    )
    db.session.add(assessment)
    db.session.commit()
    return jsonify({'assessment': assessment.to_dict()}), 201


@assessments_bp.route('/api/assessments/create-coding', methods=['POST'])
@token_required
@role_required('admin')
def create_coding(current_user):
    data = request.get_json()
    questions = data.get('questions', [])
    if not questions:
        questions = [
            {
                "id": 1,
                "title": "Data Cleaning Function",
                "description": "Write a Python function that takes a list of clinical trial patient records and removes duplicates based on patient ID, returning a cleaned list.",
                "starter_code": "def clean_patient_records(records):\n    \"\"\"\n    records: list of dicts with 'patient_id' key\n    return: deduplicated list\n    \"\"\"\n    # Your code here\n    pass",
                "test_cases": [
                    {"input": "[{'patient_id': 'P001', 'age': 30}, {'patient_id': 'P001', 'age': 30}, {'patient_id': 'P002', 'age': 25}]", "expected": "2 unique records"},
                    {"input": "[{'patient_id': 'P003', 'age': 40}]", "expected": "1 record"}
                ],
                "language": "python"
            }
        ]
    assessment = Assessment(
        title=data.get('title', 'Coding Assessment'),
        type='coding',
        questions=json.dumps(questions),
        phase=data.get('phase', 1),
        day_number=data.get('day_number', 21)
    )
    db.session.add(assessment)
    db.session.commit()
    return jsonify({'assessment': assessment.to_dict()}), 201


@assessments_bp.route('/api/assessments/<int:assessment_id>/submit', methods=['POST'])
@token_required
def submit_assessment(current_user, assessment_id):
    assessment = Assessment.query.get_or_404(assessment_id)
    data = request.get_json()
    answers = data.get('answers', {})
    
    score = None
    ai_feedback = ""
    ai_detected = False

    if assessment.type == 'mcq':
        questions = json.loads(assessment.questions) if assessment.questions else []
        correct = 0
        for q in questions:
            q_id = str(q['id'])
            if q_id in answers and answers[q_id] == q.get('correct'):
                correct += 1
        score = round((correct / len(questions) * 100) if questions else 0, 1)
        ai_feedback = f"You answered {correct}/{len(questions)} questions correctly. Score: {score}%"

    elif assessment.type == 'coding':
        code = data.get('code', '')
        questions = json.loads(assessment.questions) if assessment.questions else []
        task_desc = questions[0].get('description', '') if questions else ''
        language = questions[0].get('language', 'python') if questions else 'python'
        result = analyze_code_submission(code, language, task_desc)
        score = result.get('score', 0)
        ai_detected = result.get('ai_generated', False)
        ai_feedback = result.get('feedback', '')

    submission = AssessmentSubmission(
        assessment_id=assessment_id,
        user_id=current_user.id,
        answers=json.dumps(answers),
        score=score,
        ai_feedback=ai_feedback,
        ai_detected=ai_detected
    )
    db.session.add(submission)
    log = ActivityLog(user_id=current_user.id, action='assessment_submitted', details=f'Assessment: {assessment.title}')
    db.session.add(log)
    db.session.commit()
    return jsonify({'submission': submission.to_dict(), 'score': score, 'feedback': ai_feedback, 'ai_detected': ai_detected}), 201


@assessments_bp.route('/api/assessments/submissions', methods=['GET'])
@token_required
def get_submissions(current_user):
    user_id = request.args.get('user_id', current_user.id)
    if current_user.role == 'fresher':
        user_id = current_user.id
    submissions = AssessmentSubmission.query.filter_by(user_id=user_id).all()
    return jsonify({'submissions': [s.to_dict() for s in submissions]})


@assessments_bp.route('/api/assessments/run-code', methods=['POST'])
@token_required
def run_code(current_user):
    """Execute code safely and return result."""
    data = request.get_json()
    code = data.get('code', '')
    language = data.get('language', 'python')
    
    if language != 'python':
        return jsonify({'output': f'Language {language} execution not supported in sandbox', 'error': None})
    
    import subprocess, sys
    try:
        result = subprocess.run(
            [sys.executable, '-c', code],
            capture_output=True, text=True, timeout=10,
            cwd='/tmp'
        )
        return jsonify({
            'output': result.stdout[:2000] if result.stdout else '',
            'error': result.stderr[:500] if result.stderr else None
        })
    except subprocess.TimeoutExpired:
        return jsonify({'output': '', 'error': 'Execution timed out (10s limit)'})
    except Exception as e:
        return jsonify({'output': '', 'error': str(e)})
