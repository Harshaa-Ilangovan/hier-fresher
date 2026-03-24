from flask import Blueprint, request, jsonify
from models import db, User
from functools import wraps
import jwt
import datetime
import os
import json

auth_bp = Blueprint('auth', __name__)
SECRET_KEY = os.environ.get('SECRET_KEY', 'agilisium-onboarding-secret-2024')


def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if not token:
            return jsonify({'error': 'Token missing'}), 401
        try:
            data = jwt.decode(token, SECRET_KEY, algorithms=['HS256'])
            current_user = User.query.get(data['user_id'])
            if not current_user:
                return jsonify({'error': 'User not found'}), 401
        except jwt.ExpiredSignatureError:
            return jsonify({'error': 'Token expired'}), 401
        except Exception:
            return jsonify({'error': 'Token invalid'}), 401
        return f(current_user, *args, **kwargs)
    return decorated


def role_required(*roles):
    def decorator(f):
        @wraps(f)
        def decorated(current_user, *args, **kwargs):
            if current_user.role not in roles:
                return jsonify({'error': 'Access denied'}), 403
            return f(current_user, *args, **kwargs)
        return decorated
    return decorator


def generate_token(user):
    payload = {
        'user_id': user.id,
        'role': user.role,
        'exp': datetime.datetime.utcnow() + datetime.timedelta(days=7)
    }
    return jwt.encode(payload, SECRET_KEY, algorithm='HS256')


@auth_bp.route('/api/auth/register-face', methods=['POST'])
def register_face():
    """Register a new user with face embedding."""
    data = request.get_json()
    required = ['name', 'email', 'role', 'face_embedding']
    for field in required:
        if not data.get(field):
            return jsonify({'error': f'{field} is required'}), 400

    existing = User.query.filter_by(email=data['email']).first()
    if existing:
        return jsonify({'error': 'Email already registered'}), 409

    user = User(
        name=data['name'],
        email=data['email'],
        role=data['role'],
        department=data.get('department', ''),
        face_embedding=json.dumps(data['face_embedding']),
        avatar=data.get('avatar', 'avatar1'),
        joining_date=datetime.datetime.utcnow()
    )
    db.session.add(user)
    db.session.commit()

    # Auto-assign tasks
    from routes.tasks import create_default_tasks
    create_default_tasks(user.id, user.role)

    token = generate_token(user)
    return jsonify({
        'message': 'Registration successful',
        'token': token,
        'user': user.to_dict()
    }), 201


@auth_bp.route('/api/auth/login-face', methods=['POST'])
def login_face():
    """Login using face recognition - match against stored embeddings."""
    data = request.get_json()
    face_embedding = data.get('face_embedding')
    if not face_embedding:
        return jsonify({'error': 'Face embedding required'}), 400

    users = User.query.filter(User.face_embedding.isnot(None)).all()
    if not users:
        return jsonify({'error': 'No registered users found'}), 404

    best_match = None
    best_distance = float('inf')
    THRESHOLD = 0.38  # Strict face match threshold roughly equating to >90% confidence

    import numpy as np
    query_vec = np.array(face_embedding)

    for user in users:
        try:
            stored_vec = np.array(json.loads(user.face_embedding))
            # Euclidean distance
            distance = float(np.linalg.norm(query_vec - stored_vec))
            if distance < best_distance:
                best_distance = distance
                best_match = user
        except Exception as e:
            continue

    if best_match and best_distance <= THRESHOLD:
        token = generate_token(best_match)
        # Log activity
        from models import ActivityLog
        log = ActivityLog(user_id=best_match.id, action='login', details=f'Strict Face login - distance: {best_distance:.3f}')
        db.session.add(log)
        db.session.commit()
        return jsonify({
            'message': 'Login successful',
            'token': token,
            'user': best_match.to_dict(),
            'match_distance': best_distance
        })
    else:
        return jsonify({'error': 'Face not recognized with sufficient accuracy (>90%). Please try again or register.'}), 401


@auth_bp.route('/api/auth/me', methods=['GET'])
@token_required
def get_me(current_user):
    return jsonify({'user': current_user.to_dict()})


@auth_bp.route('/api/auth/update-face', methods=['POST'])
@token_required
def update_face(current_user):
    data = request.get_json()
    embedding = data.get('face_embedding')
    if not embedding:
        return jsonify({'error': 'No embedding provided'}), 400
    current_user.face_embedding = json.dumps(embedding)
    db.session.commit()
    return jsonify({'message': 'Face updated successfully'})
