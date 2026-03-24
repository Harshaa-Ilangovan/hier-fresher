from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
import json

db = SQLAlchemy()

class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    role = db.Column(db.String(20), nullable=False, default='fresher')  # fresher, admin, mentor, buddy
    department = db.Column(db.String(100))
    joining_date = db.Column(db.DateTime, default=datetime.utcnow)
    face_embedding = db.Column(db.Text)  # JSON array of face descriptor
    avatar = db.Column(db.String(50), default='avatar1')
    risk_score = db.Column(db.String(20), default='low')  # low, medium, high
    skill_dna = db.Column(db.Text, default='{}')  # JSON skill tree
    digital_twin = db.Column(db.Text, default='{}')
    mentor_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    buddy_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    rank_badge = db.Column(db.String(50), default='newcomer')
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    tasks = db.relationship('Task', backref='user', lazy=True, foreign_keys='Task.user_id')
    videos = db.relationship('Video', backref='user', lazy=True)
    tickets = db.relationship('Ticket', backref='user', lazy=True)
    activity_logs = db.relationship('ActivityLog', backref='user', lazy=True)

    def to_dict(self, include_embedding=False):
        d = {
            'id': self.id,
            'name': self.name,
            'email': self.email,
            'role': self.role,
            'department': self.department,
            'joining_date': self.joining_date.isoformat() if self.joining_date else None,
            'avatar': self.avatar,
            'risk_score': self.risk_score,
            'rank_badge': self.rank_badge,
            'mentor_id': self.mentor_id,
            'buddy_id': self.buddy_id,
            'is_active': self.is_active,
            'skill_dna': json.loads(self.skill_dna) if self.skill_dna else {},
            'digital_twin': json.loads(self.digital_twin) if self.digital_twin else {},
        }
        if include_embedding:
            d['face_embedding'] = json.loads(self.face_embedding) if self.face_embedding else None
        return d


class Task(db.Model):
    __tablename__ = 'tasks'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text)
    category = db.Column(db.String(50))  # setup, learning, assessment, milestone
    day_number = db.Column(db.Integer)  # which day in 100-day plan
    phase = db.Column(db.Integer)  # 1=Day1-30, 2=Day31-60, 3=Day61-90, 4=Day91-100
    status = db.Column(db.String(20), default='pending')  # pending, in_progress, completed, delayed
    due_date = db.Column(db.DateTime)
    completed_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'title': self.title,
            'description': self.description,
            'category': self.category,
            'day_number': self.day_number,
            'phase': self.phase,
            'status': self.status,
            'due_date': self.due_date.isoformat() if self.due_date else None,
            'completed_at': self.completed_at.isoformat() if self.completed_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class Milestone(db.Model):
    __tablename__ = 'milestones'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    day = db.Column(db.Integer)  # 30, 60, 90, 100
    title = db.Column(db.String(200))
    description = db.Column(db.Text)
    status = db.Column(db.String(20), default='pending')
    ai_summary = db.Column(db.Text)
    achieved_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'day': self.day,
            'title': self.title,
            'description': self.description,
            'status': self.status,
            'ai_summary': self.ai_summary,
            'achieved_at': self.achieved_at.isoformat() if self.achieved_at else None,
        }


class Video(db.Model):
    __tablename__ = 'videos'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    title = db.Column(db.String(200))
    filename = db.Column(db.String(300))
    day_number = db.Column(db.Integer)
    is_time_capsule = db.Column(db.Boolean, default=False)
    is_unlocked = db.Column(db.Boolean, default=True)
    ai_feedback = db.Column(db.Text)  # JSON: communication, confidence, clarity scores + text
    transcript = db.Column(db.Text)
    uploaded_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'title': self.title,
            'filename': self.filename,
            'day_number': self.day_number,
            'is_time_capsule': self.is_time_capsule,
            'is_unlocked': self.is_unlocked,
            'ai_feedback': json.loads(self.ai_feedback) if self.ai_feedback else None,
            'uploaded_at': self.uploaded_at.isoformat() if self.uploaded_at else None,
        }


class Assessment(db.Model):
    __tablename__ = 'assessments'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200))
    type = db.Column(db.String(20))  # mcq, coding
    questions = db.Column(db.Text)  # JSON
    phase = db.Column(db.Integer)
    day_number = db.Column(db.Integer)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    submissions = db.relationship('AssessmentSubmission', backref='assessment', lazy=True)

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'type': self.type,
            'questions': json.loads(self.questions) if self.questions else [],
            'phase': self.phase,
            'day_number': self.day_number,
        }


class AssessmentSubmission(db.Model):
    __tablename__ = 'assessment_submissions'
    id = db.Column(db.Integer, primary_key=True)
    assessment_id = db.Column(db.Integer, db.ForeignKey('assessments.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    answers = db.Column(db.Text)  # JSON
    score = db.Column(db.Float)
    ai_feedback = db.Column(db.Text)
    ai_detected = db.Column(db.Boolean, default=False)
    submitted_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'assessment_id': self.assessment_id,
            'user_id': self.user_id,
            'score': self.score,
            'ai_feedback': self.ai_feedback,
            'ai_detected': self.ai_detected,
            'submitted_at': self.submitted_at.isoformat() if self.submitted_at else None,
        }


class Webinar(db.Model):
    __tablename__ = 'webinars'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    title = db.Column(db.String(200))
    description = db.Column(db.Text)
    status = db.Column(db.String(20), default='pending')  # pending, approved, rejected
    plagiarism_score = db.Column(db.Float)
    plagiarism_report = db.Column(db.Text)
    admin_note = db.Column(db.Text)
    submitted_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'title': self.title,
            'description': self.description,
            'status': self.status,
            'plagiarism_score': self.plagiarism_score,
            'admin_note': self.admin_note,
            'submitted_at': self.submitted_at.isoformat() if self.submitted_at else None,
        }


class Project(db.Model):
    __tablename__ = 'projects'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    title = db.Column(db.String(200))
    abstract = db.Column(db.Text)
    description = db.Column(db.Text)
    output = db.Column(db.Text)
    project_link = db.Column(db.String(500))
    status = db.Column(db.String(20), default='active')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'title': self.title,
            'abstract': self.abstract,
            'description': self.description,
            'output': self.output,
            'project_link': self.project_link,
            'status': self.status,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class Ticket(db.Model):
    __tablename__ = 'tickets'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    title = db.Column(db.String(200))
    description = db.Column(db.Text)
    category = db.Column(db.String(50))
    status = db.Column(db.String(20), default='open')  # open, in_progress, resolved
    admin_response = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    resolved_at = db.Column(db.DateTime)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'title': self.title,
            'description': self.description,
            'category': self.category,
            'status': self.status,
            'admin_response': self.admin_response,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'resolved_at': self.resolved_at.isoformat() if self.resolved_at else None,
        }


class SentimentLog(db.Model):
    __tablename__ = 'sentiment_logs'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    mood_text = db.Column(db.Text)
    sentiment = db.Column(db.String(20))  # positive, neutral, negative
    stress_level = db.Column(db.Float)
    confusion_level = db.Column(db.Float)
    ai_analysis = db.Column(db.Text)
    week_number = db.Column(db.Integer)
    logged_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'mood_text': self.mood_text,
            'sentiment': self.sentiment,
            'stress_level': self.stress_level,
            'confusion_level': self.confusion_level,
            'ai_analysis': self.ai_analysis,
            'week_number': self.week_number,
            'logged_at': self.logged_at.isoformat() if self.logged_at else None,
        }


class Feedback(db.Model):
    __tablename__ = 'feedbacks'
    id = db.Column(db.Integer, primary_key=True)
    from_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    to_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    feedback_text = db.Column(db.Text)
    score = db.Column(db.Float)
    category = db.Column(db.String(50))  # peer, mentor, buddy
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'from_user_id': self.from_user_id,
            'to_user_id': self.to_user_id,
            'feedback_text': self.feedback_text,
            'score': self.score,
            'category': self.category,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class ActivityLog(db.Model):
    __tablename__ = 'activity_logs'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    action = db.Column(db.String(100))
    details = db.Column(db.Text)
    logged_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'action': self.action,
            'details': self.details,
            'logged_at': self.logged_at.isoformat() if self.logged_at else None,
        }


class Blog(db.Model):
    __tablename__ = 'blogs'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200))
    content = db.Column(db.Text)
    category = db.Column(db.String(100))
    author_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    read_time = db.Column(db.Integer)  # minutes
    tags = db.Column(db.String(300))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'content': self.content,
            'category': self.category,
            'author_id': self.author_id,
            'read_time': self.read_time,
            'tags': self.tags,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class LearningPath(db.Model):
    __tablename__ = 'learning_paths'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    role = db.Column(db.String(100))
    skill_level = db.Column(db.String(50))
    path_data = db.Column(db.Text)  # JSON weekly plan
    generated_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'role': self.role,
            'skill_level': self.skill_level,
            'path_data': json.loads(self.path_data) if self.path_data else [],
            'generated_at': self.generated_at.isoformat() if self.generated_at else None,
        }
