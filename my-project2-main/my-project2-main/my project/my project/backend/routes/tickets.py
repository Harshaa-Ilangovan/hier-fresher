from flask import Blueprint, request, jsonify
from models import db, Ticket, ActivityLog
from routes.auth import token_required, role_required
from datetime import datetime

tickets_bp = Blueprint('tickets', __name__)


@tickets_bp.route('/api/tickets', methods=['GET'])
@token_required
def get_tickets(current_user):
    if current_user.role == 'fresher':
        tickets = Ticket.query.filter_by(user_id=current_user.id).order_by(Ticket.created_at.desc()).all()
    else:
        tickets = Ticket.query.order_by(Ticket.created_at.desc()).all()
    result = []
    for t in tickets:
        td = t.to_dict()
        from models import User
        user = User.query.get(t.user_id)
        td['user_name'] = user.name if user else 'Unknown'
        result.append(td)
    return jsonify({'tickets': result})


@tickets_bp.route('/api/tickets', methods=['POST'])
@token_required
def create_ticket(current_user):
    data = request.get_json()
    if not data.get('title') or not data.get('description'):
        return jsonify({'error': 'Title and description required'}), 400
    ticket = Ticket(
        user_id=current_user.id,
        title=data['title'],
        description=data['description'],
        category=data.get('category', 'general')
    )
    db.session.add(ticket)
    log = ActivityLog(user_id=current_user.id, action='ticket_created', details=f'Ticket: {data["title"]}')
    db.session.add(log)
    db.session.commit()
    return jsonify({'ticket': ticket.to_dict()}), 201


@tickets_bp.route('/api/tickets/<int:ticket_id>/respond', methods=['POST'])
@token_required
@role_required('admin')
def respond_ticket(current_user, ticket_id):
    ticket = Ticket.query.get_or_404(ticket_id)
    data = request.get_json()
    ticket.admin_response = data.get('response', '')
    ticket.status = data.get('status', 'in_progress')
    if ticket.status == 'resolved':
        ticket.resolved_at = datetime.utcnow()
    db.session.commit()
    return jsonify({'ticket': ticket.to_dict()})


@tickets_bp.route('/api/tickets/<int:ticket_id>', methods=['GET'])
@token_required
def get_ticket(current_user, ticket_id):
    ticket = Ticket.query.get_or_404(ticket_id)
    if current_user.role == 'fresher' and ticket.user_id != current_user.id:
        return jsonify({'error': 'Access denied'}), 403
    return jsonify({'ticket': ticket.to_dict()})
