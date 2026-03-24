from flask import Blueprint, request, jsonify
from models import db, User, Task, Milestone, ActivityLog
from routes.auth import token_required, role_required
from datetime import datetime, timedelta
import json

tasks_bp = Blueprint('tasks', __name__)

ONBOARDING_TEMPLATE = {
    'fresher': [
        # Phase 1: Days 1-30 - Foundation
        {'title': 'Complete IT Setup & Account Creation', 'category': 'setup', 'day': 1, 'phase': 1, 'description': 'Set up laptop, email, VPN, and all required tools'},
        {'title': 'Sign HR Documents & Policy Review', 'category': 'setup', 'day': 2, 'phase': 1, 'description': 'Complete all joining formalities and policy acknowledgements'},
        {'title': 'Meet Your Mentor & Buddy', 'category': 'setup', 'day': 3, 'phase': 1, 'description': 'Introduction meeting with assigned mentor and buddy'},
        {'title': 'Agilisium Company Overview Session', 'category': 'learning', 'day': 4, 'phase': 1, 'description': 'Attend company orientation and understand our mission'},
        {'title': 'Life Sciences Domain Introduction', 'category': 'learning', 'day': 5, 'phase': 1, 'description': 'Learn about clinical data management and life sciences industry'},
        {'title': 'CDISC Standards Training', 'category': 'learning', 'day': 7, 'phase': 1, 'description': 'Complete CDISC SDTM and ADaM standards basics'},
        {'title': 'Python/SQL Fundamentals Review', 'category': 'learning', 'day': 10, 'phase': 1, 'description': 'Refresh core programming skills needed for data analytics'},
        {'title': 'GCP & Regulatory Compliance Training', 'category': 'learning', 'day': 14, 'phase': 1, 'description': 'Good Clinical Practice guidelines and compliance requirements'},
        {'title': 'First Project Shadowing Session', 'category': 'learning', 'day': 17, 'phase': 1, 'description': 'Shadow a senior team member on an active project'},
        {'title': 'Week 3 Knowledge Assessment', 'category': 'assessment', 'day': 21, 'phase': 1, 'description': 'MCQ Assessment on trainings completed so far'},
        {'title': 'Record 30-Day Video Journal Entry', 'category': 'setup', 'day': 30, 'phase': 1, 'description': 'Record your reflections and achievements at 30-day mark'},
        # Phase 2: Days 31-60 - Core Skills
        {'title': 'Advanced CDISC Implementation', 'category': 'learning', 'day': 35, 'phase': 2, 'description': 'Deep dive into SDTM mapping and ADaM derivations'},
        {'title': 'Clinical Database Design Workshop', 'category': 'learning', 'day': 40, 'phase': 2, 'description': 'Learn Oracle Clinical / Medidata Rave basics'},
        {'title': 'First Independent Data Review', 'category': 'learning', 'day': 45, 'phase': 2, 'description': 'Perform data review on a real but supervised dataset'},
        {'title': 'SAS Programming Basics', 'category': 'learning', 'day': 50, 'phase': 2, 'description': 'Introduction to SAS for clinical data processing'},
        {'title': 'Mid-Point Assessment (60-Day)', 'category': 'assessment', 'day': 60, 'phase': 2, 'description': 'Comprehensive mid-point evaluation'},
        # Phase 3: Days 61-90 - Advanced Practice
        {'title': 'Full Project Assignment', 'category': 'learning', 'day': 65, 'phase': 3, 'description': 'Take ownership of a real client project component'},
        {'title': 'Webinar Presentation Preparation', 'category': 'learning', 'day': 70, 'phase': 3, 'description': 'Prepare and submit a knowledge-sharing webinar'},
        {'title': 'Peer Review & Collaboration', 'category': 'learning', 'day': 75, 'phase': 3, 'description': 'Participate in peer review sessions'},
        {'title': '90-Day Review with Manager', 'category': 'milestone', 'day': 90, 'phase': 3, 'description': 'Formal performance review at 90-day mark'},
        # Phase 4: Days 91-100 - Integration
        {'title': 'Final Project Presentation', 'category': 'assessment', 'day': 95, 'phase': 4, 'description': 'Present your 100-day learnings and project work'},
        {'title': 'Skill DNA Self-Assessment', 'category': 'assessment', 'day': 98, 'phase': 4, 'description': 'Complete comprehensive self-assessment of skills gained'},
        {'title': 'Time Capsule Video - Day 100', 'category': 'setup', 'day': 100, 'phase': 4, 'description': 'Record your Day 100 video to compare with Day 1'},
    ]
}


def create_default_tasks(user_id, role):
    """Create default onboarding tasks for a new user."""
    user = User.query.get(user_id)
    if not user:
        return
    joining_date = user.joining_date or datetime.utcnow()
    template = ONBOARDING_TEMPLATE.get('fresher', [])
    for t in template:
        due = joining_date + timedelta(days=t['day'])
        task = Task(
            user_id=user_id,
            title=t['title'],
            description=t['description'],
            category=t['category'],
            day_number=t['day'],
            phase=t['phase'],
            status='pending',
            due_date=due
        )
        db.session.add(task)
    # Create milestones
    milestones_data = [
        {'day': 30, 'title': '30-Day Milestone', 'description': 'Foundation complete - IT setup, policy review, domain basics'},
        {'day': 60, 'title': '60-Day Milestone', 'description': 'Core skills acquired - CDISC, database, first project exposure'},
        {'day': 90, 'title': '90-Day Milestone', 'description': 'Advanced practice - Full project ownership, webinar, peer review'},
        {'day': 100, 'title': '100-Day Completion', 'description': 'Full onboarding journey complete - ready for independent work'},
    ]
    for m in milestones_data:
        milestone = Milestone(
            user_id=user_id,
            day=m['day'],
            title=m['title'],
            description=m['description'],
            status='pending'
        )
        db.session.add(milestone)
    db.session.commit()


@tasks_bp.route('/api/tasks', methods=['GET'])
@token_required
def get_tasks(current_user):
    user_id = request.args.get('user_id', current_user.id)
    # Freshers can only see their own tasks
    if current_user.role == 'fresher':
        user_id = current_user.id
    tasks = Task.query.filter_by(user_id=user_id).order_by(Task.day_number).all()
    return jsonify({'tasks': [t.to_dict() for t in tasks]})


@tasks_bp.route('/api/tasks/<int:task_id>/complete', methods=['POST'])
@token_required
def complete_task(current_user, task_id):
    task = Task.query.get_or_404(task_id)
    if current_user.role == 'fresher' and task.user_id != current_user.id:
        return jsonify({'error': 'Access denied'}), 403
    task.status = 'completed'
    task.completed_at = datetime.utcnow()
    # Log activity
    log = ActivityLog(user_id=current_user.id, action='task_completed', details=f'Task: {task.title}')
    db.session.add(log)
    # Update skill DNA
    _update_skill_dna(task.user_id)
    # Check milestones
    _check_milestones(task.user_id)
    db.session.commit()
    return jsonify({'message': 'Task completed', 'task': task.to_dict()})


@tasks_bp.route('/api/tasks/<int:task_id>/status', methods=['PUT'])
@token_required
def update_task_status(current_user, task_id):
    task = Task.query.get_or_404(task_id)
    if current_user.role == 'fresher' and task.user_id != current_user.id:
        return jsonify({'error': 'Access denied'}), 403
    data = request.get_json()
    status = data.get('status')
    if status in ['pending', 'in_progress', 'completed', 'delayed']:
        task.status = status
        if status == 'completed':
            task.completed_at = datetime.utcnow()
        db.session.commit()
    return jsonify({'task': task.to_dict()})


@tasks_bp.route('/api/milestones', methods=['GET'])
@token_required
def get_milestones(current_user):
    user_id = request.args.get('user_id', current_user.id)
    if current_user.role == 'fresher':
        user_id = current_user.id
    milestones = Milestone.query.filter_by(user_id=user_id).all()
    return jsonify({'milestones': [m.to_dict() for m in milestones]})


@tasks_bp.route('/api/tasks/stats', methods=['GET'])
@token_required
def get_task_stats(current_user):
    user_id = request.args.get('user_id', current_user.id)
    if current_user.role == 'fresher':
        user_id = current_user.id
    tasks = Task.query.filter_by(user_id=user_id).all()
    now = datetime.utcnow()
    stats = {
        'total': len(tasks),
        'completed': sum(1 for t in tasks if t.status == 'completed'),
        'in_progress': sum(1 for t in tasks if t.status == 'in_progress'),
        'pending': sum(1 for t in tasks if t.status == 'pending'),
        'delayed': sum(1 for t in tasks if t.due_date and t.due_date < now and t.status not in ['completed']),
        'completion_rate': 0
    }
    if stats['total'] > 0:
        stats['completion_rate'] = round((stats['completed'] / stats['total']) * 100, 1)
    return jsonify({'stats': stats})


def _update_skill_dna(user_id):
    """Update skill DNA based on completed tasks."""
    from ai_engine import generate_skill_dna
    user = User.query.get(user_id)
    if not user:
        return
    completed_tasks = Task.query.filter_by(user_id=user_id, status='completed').count()
    skill_dna = generate_skill_dna(completed_tasks, [], [])
    user.skill_dna = json.dumps(skill_dna)


def _check_milestones(user_id):
    """Check and update milestone status."""
    milestones = Milestone.query.filter_by(user_id=user_id, status='pending').all()
    user = User.query.get(user_id)
    if not user:
        return
    days_since_joining = (datetime.utcnow() - user.joining_date).days if user.joining_date else 0
    for m in milestones:
        if days_since_joining >= m.day:
            # Check if tasks for this phase are mostly done
            phase = 1 if m.day <= 30 else 2 if m.day <= 60 else 3 if m.day <= 90 else 4
            phase_tasks = Task.query.filter_by(user_id=user_id, phase=phase).all()
            if phase_tasks:
                completion_rate = sum(1 for t in phase_tasks if t.status == 'completed') / len(phase_tasks)
                if completion_rate >= 0.7:
                    m.status = 'achieved'
                    m.achieved_at = datetime.utcnow()
