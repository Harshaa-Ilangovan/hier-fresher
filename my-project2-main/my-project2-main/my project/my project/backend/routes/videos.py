from flask import Blueprint, request, jsonify, send_from_directory
from models import db, Video, ActivityLog
from routes.auth import token_required
from ai_engine import analyze_video_feedback, compare_time_capsule
from datetime import datetime
import os, json, uuid

videos_bp = Blueprint('videos', __name__)
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads', 'videos')
os.makedirs(UPLOAD_DIR, exist_ok=True)


@videos_bp.route('/api/videos', methods=['GET'])
@token_required
def get_videos(current_user):
    user_id = request.args.get('user_id', current_user.id)
    if current_user.role == 'fresher':
        user_id = current_user.id
    videos = Video.query.filter_by(user_id=user_id).order_by(Video.day_number).all()
    return jsonify({'videos': [v.to_dict() for v in videos]})


@videos_bp.route('/api/videos/upload', methods=['POST'])
@token_required
def upload_video(current_user):
    if 'video' not in request.files:
        return jsonify({'error': 'No video file provided'}), 400
    file = request.files['video']
    if file.filename == '':
        return jsonify({'error': 'Empty filename'}), 400
        
    # Enforce 100MB maximum file size strict limit
    if request.content_length and request.content_length > 100 * 1024 * 1024:
        return jsonify({'error': 'File exceeds 100MB limit. Please compress your video.'}), 413
    
    allowed = {'.mp4', '.webm', '.mov', '.avi', '.mkv'}
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in allowed:
        return jsonify({'error': 'Invalid file type. Allowed: mp4, webm, mov, avi, mkv'}), 400

    day_number = int(request.form.get('day_number', 1))
    
    # Prevent duplicate day uploads
    existing_video = Video.query.filter_by(user_id=current_user.id, day_number=day_number).first()
    if existing_video:
        return jsonify({'error': f'You have already uploaded a journal entry for Day {day_number}.'}), 409

    title = request.form.get('title', f'Day {day_number} Journal')
    description = request.form.get('description', '')
    is_time_capsule = request.form.get('is_time_capsule', 'false').lower() == 'true'

    filename = f"{current_user.id}_{uuid.uuid4().hex}{ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)
    file.save(filepath)

    # Day 1 video is locked as time capsule
    if day_number == 1:
        is_time_capsule = True
        is_unlocked = False
    else:
        is_unlocked = True

    # Step 1 & 2: Translate Audio via Whisper -> Transcript
    from ai_engine import get_client
    c = get_client()
    transcript_text = description or title
    try:
        if c:
            with open(filepath, "rb") as audio_file:
                transcript_response = c.audio.transcriptions.create(model="whisper-1", file=audio_file)
                if transcript_response.text:
                    transcript_text = transcript_response.text
    except Exception as e:
        print(f"Whisper transcription failed (may be size limit or no audio): {e}")

    # Step 3: Send transcript to OpenAI/Claude structural analysis
    ai_data = analyze_video_feedback(transcript_text, day_number)

    video = Video(
        user_id=current_user.id,
        title=title,
        filename=filename,
        day_number=day_number,
        is_time_capsule=is_time_capsule,
        is_unlocked=is_unlocked,
        ai_feedback=json.dumps(ai_data),
        transcript=transcript_text
    )
    db.session.add(video)
    log = ActivityLog(user_id=current_user.id, action='video_uploaded', details=f'Day {day_number}: {title}')
    db.session.add(log)
    db.session.commit()
    return jsonify({'video': video.to_dict(), 'ai_feedback': ai_data}), 201


@videos_bp.route('/api/videos/<int:video_id>/file')
@token_required
def serve_video(current_user, video_id):
    video = Video.query.get_or_404(video_id)
    if current_user.role == 'fresher' and video.user_id != current_user.id:
        return jsonify({'error': 'Access denied'}), 403
    if not video.is_unlocked:
        return jsonify({'error': 'Time capsule is locked until Day 100'}), 403
    return send_from_directory(UPLOAD_DIR, video.filename)


@videos_bp.route('/api/videos/time-capsule/compare', methods=['GET'])
@token_required
def compare_capsule(current_user):
    user_id = request.args.get('user_id', current_user.id)
    if current_user.role == 'fresher':
        user_id = current_user.id
    
    day1_video = Video.query.filter_by(user_id=user_id, day_number=1).first()
    day100_video = Video.query.filter_by(user_id=user_id, day_number=100).first()
    
    if not day1_video or not day100_video:
        return jsonify({'error': 'Both Day 1 and Day 100 videos required for comparison'}), 400

    # Unlock time capsule when Day 100 video exists
    day1_video.is_unlocked = True
    db.session.commit()

    day1_fb = json.loads(day1_video.ai_feedback) if day1_video.ai_feedback else {}
    day100_fb = json.loads(day100_video.ai_feedback) if day100_video.ai_feedback else {}
    comparison = compare_time_capsule(day1_fb, day100_fb)
    return jsonify({'comparison': comparison, 'day1_video': day1_video.to_dict(), 'day100_video': day100_video.to_dict()})


@videos_bp.route('/api/videos/<int:video_id>/feedback', methods=['GET'])
@token_required
def get_video_feedback(current_user, video_id):
    video = Video.query.get_or_404(video_id)
    if current_user.role == 'fresher' and video.user_id != current_user.id:
        return jsonify({'error': 'Access denied'}), 403
    return jsonify({'ai_feedback': json.loads(video.ai_feedback) if video.ai_feedback else {}})
