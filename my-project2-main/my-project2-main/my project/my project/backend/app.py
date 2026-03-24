from flask import Flask, send_from_directory, jsonify
from flask_cors import CORS
from models import db
import os

def create_app():
    app = Flask(__name__, static_folder='../frontend/static', static_url_path='/static')
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    # Config
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    app.config['SQLALCHEMY_DATABASE_URI'] = f"sqlite:///{os.path.join(BASE_DIR, 'onboarding.db')}"
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'agilisium-secret-2024')
    app.config['MAX_CONTENT_LENGTH'] = 500 * 1024 * 1024  # 500MB for videos

    db.init_app(app)

    # Register blueprints
    from routes.auth import auth_bp
    from routes.tasks import tasks_bp
    from routes.users import users_bp
    from routes.assessments import assessments_bp
    from routes.videos import videos_bp
    from routes.tickets import tickets_bp
    from routes.ai_routes import ai_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(tasks_bp)
    app.register_blueprint(users_bp)
    app.register_blueprint(assessments_bp)
    app.register_blueprint(videos_bp)
    app.register_blueprint(tickets_bp)
    app.register_blueprint(ai_bp)

    with app.app_context():
        db.create_all()
        seed_data()

    # Serve frontend
    @app.route('/', defaults={'path': ''})
    @app.route('/<path:path>')
    def serve_frontend(path):
        frontend_dir = os.path.join(os.path.dirname(BASE_DIR), 'frontend')
        if path and os.path.exists(os.path.join(frontend_dir, path)):
            return send_from_directory(frontend_dir, path)
        return send_from_directory(frontend_dir, 'index.html')

    return app


def seed_data():
    """Seed initial data if empty."""
    from models import User, Assessment, Blog
    import json
    from datetime import datetime, timedelta

    # Seed admin user with demo embedding
    if not User.query.filter_by(email='admin@agilisium.com').first():
        import numpy as np
        # Generate a deterministic demo face embedding for admin
        np.random.seed(42)
        admin_embedding = np.random.rand(128).tolist()
        admin = User(
            name='HR Admin',
            email='admin@agilisium.com',
            role='admin',
            department='Human Resources',
            face_embedding=json.dumps(admin_embedding),
            joining_date=datetime.utcnow() - timedelta(days=365)
        )
        db.session.add(admin)

    # Seed mentor
    if not User.query.filter_by(email='mentor@agilisium.com').first():
        import numpy as np
        np.random.seed(100)
        mentor_embedding = np.random.rand(128).tolist()
        mentor = User(
            name='Senior Mentor',
            email='mentor@agilisium.com',
            role='mentor',
            department='Data Engineering',
            face_embedding=json.dumps(mentor_embedding),
            joining_date=datetime.utcnow() - timedelta(days=730)
        )
        db.session.add(mentor)
        db.session.flush()

    # Seed buddy
    if not User.query.filter_by(email='buddy@agilisium.com').first():
        import numpy as np
        np.random.seed(200)
        buddy_embedding = np.random.rand(128).tolist()
        buddy = User(
            name='Team Buddy',
            email='buddy@agilisium.com',
            role='buddy',
            department='Clinical Data Management',
            face_embedding=json.dumps(buddy_embedding),
            joining_date=datetime.utcnow() - timedelta(days=365)
        )
        db.session.add(buddy)
        db.session.flush()

    # Seed a demo fresher
    if not User.query.filter_by(email='fresher@agilisium.com').first():
        import numpy as np
        np.random.seed(300)
        fresher_embedding = np.random.rand(128).tolist()
        mentor = User.query.filter_by(role='mentor').first()
        buddy = User.query.filter_by(role='buddy').first()
        fresher = User(
            name='Alex Johnson',
            email='fresher@agilisium.com',
            role='fresher',
            department='Clinical Data Management',
            face_embedding=json.dumps(fresher_embedding),
            joining_date=datetime.utcnow() - timedelta(days=15),
            mentor_id=mentor.id if mentor else None,
            buddy_id=buddy.id if buddy else None
        )
        db.session.add(fresher)
        db.session.flush()
        # Create tasks for fresher
        from routes.tasks import create_default_tasks
        create_default_tasks(fresher.id, 'fresher')

    # Seed assessments
    if Assessment.query.count() == 0:
        from ai_engine import generate_mcq_questions
        questions = generate_mcq_questions('Clinical Data Management and Life Sciences Basics', 25)
        a = Assessment(
            title='Phase 1: Life Sciences Fundamentals MCQ',
            type='mcq',
            questions=json.dumps(questions.get('questions', [])),
            phase=1,
            day_number=21
        )
        db.session.add(a)
        coding_q = [
            {
                "id": 1,
                "title": "Data Deduplication",
                "description": "Write a Python function that removes duplicate patient records based on patient_id. Keep the record with most complete data (fewest None values).",
                "starter_code": "def deduplicate_patients(records):\n    \"\"\"\n    records: list of dicts, each with 'patient_id' key\n    Returns: list with unique records prioritizing completeness\n    \"\"\"\n    # Your solution here\n    pass\n\n# Example:\n# records = [{'patient_id': 'P001', 'age': 30, 'gender': 'M'}, {'patient_id': 'P001', 'age': None, 'gender': 'M'}]\n# Expected: [{'patient_id': 'P001', 'age': 30, 'gender': 'M'}]\nprint(deduplicate_patients([{'patient_id': 'P001', 'age': 30}, {'patient_id': 'P001', 'age': None}]))",
                "test_cases": [],
                "language": "python"
            }
        ]
        ca = Assessment(
            title='Phase 1: Python Data Processing',
            type='coding',
            questions=json.dumps(coding_q),
            phase=1,
            day_number=30
        )
        db.session.add(ca)

    # Seed life science blogs
    if Blog.query.count() == 0:
        admin = User.query.filter_by(role='admin').first()
        blogs_data = [
            {
                'title': 'Introduction to CDISC Standards in Clinical Data Management',
                'category': 'Clinical Data',
                'read_time': 8,
                'tags': 'CDISC,SDTM,ADaM,clinical trials',
                'content': '''## Introduction to CDISC Standards

The Clinical Data Interchange Standards Consortium (CDISC) develops global, platform-independent data standards that enable information systems to speak the same language to accelerate the development of medical treatments.

### Why CDISC Matters at Agilisium

At Agilisium, every project involving clinical trial data requires strict adherence to CDISC standards. These standards ensure that data submitted to regulatory agencies like the FDA and EMA is consistent, traceable, and interpretable.

### SDTM: Study Data Tabulation Model

SDTM provides a standard way to organize and format data collected during clinical research. Key domains include:

- **DM (Demographics)**: Subject demographic information
- **AE (Adverse Events)**: Safety events during the trial  
- **LB (Laboratory)**: Lab test results
- **VS (Vital Signs)**: Blood pressure, temperature, etc.
- **EX (Exposure)**: Drug exposure records

### ADaM: Analysis Data Model

Building on SDTM, ADaM creates analysis-ready datasets that directly support pre-specified statistical analyses. The ADSL (Subject-Level Analysis Dataset) is the foundation for most analyses.

### Implementation at Agilisium

Our CDM teams follow a rigorous process:

1. **Mapping Specifications**: Document every SDTM variable and its source
2. **Conversion Programs**: SAS or Python code to transform raw data
3. **Validation**: PINNACLE 21 checks against FDA requirements
4. **Reviewer's Guide**: Documentation explaining all choices

### Career Impact

Mastering CDISC standards opens doors to regulatory submission projects, which are among the most prestigious and well-compensated roles in the life sciences industry.
'''
            },
            {
                'title': 'Good Clinical Practice (GCP) - A Comprehensive Guide for Data Professionals',
                'category': 'Regulatory',
                'read_time': 10,
                'tags': 'GCP,ICH,regulatory,compliance',
                'content': '''## Good Clinical Practice: Foundation of Clinical Research

Good Clinical Practice (GCP) is an international ethical and scientific quality standard for designing, conducting, recording, and reporting clinical trials. It was developed by the International Council for Harmonisation (ICH) and is codified in ICH E6(R2).

### Core Principles of GCP

**Patient Safety First**: Every aspect of GCP is built around protecting clinical trial participants. Data integrity is critical because inaccurate data can lead to wrong conclusions about drug safety and efficacy.

**Data Integrity Requirements**:
- All data must be attributable (who created it)
- Legible and permanent
- Contemporaneous (recorded at time of observation)
- Original (first recorded value)
- Accurate (no errors)

The acronym ALCOA (and often ALCOA+) captures these principles.

### GCP in Practice at Agilisium

Our teams work with sponsors who must comply with GCP across multiple geographies. Key responsibilities include:

**Data Review**: Reviewing Case Report Form (CRF) data for completeness, consistency, and accuracy. This involves running edit checks and resolving queries with sites.

**Audit Trail Maintenance**: Every change to clinical data must be logged with who made the change, when, and why. Our systems are configured to capture this automatically.

**Training Requirements**: All personnel involved in clinical trials must be trained in GCP. At Agilisium, this training is refreshed every 2 years.

### Regulatory Implications

ICH E6(R2) added enhanced risk-based monitoring provisions, moving away from 100% Source Data Verification (SDV) to quality by design approaches. As data professionals, we must understand these changes to design appropriate data management systems.

### Building Your GCP Knowledge

Beyond the theoretical framework, practical GCP knowledge comes from working with real trial data. Focus on:
- Understanding CRF design principles
- Learning database validation and edit check programming
- Studying regulatory submission packages
'''
            },
            {
                'title': 'Python in Life Sciences: Data Analysis Techniques for Clinical Trials',
                'category': 'Technology',
                'read_time': 12,
                'tags': 'Python,data analysis,pandas,clinical,life sciences',
                'content': '''## Python in Life Sciences Data Analysis

Python has become the dominant language for data analysis in life sciences, complementing traditional tools like SAS and R. At Agilisium, Python is extensively used for exploratory data analysis, automation, and building data pipelines.

### Essential Libraries

**Pandas**: The workhorse of clinical data manipulation
```python
import pandas as pd

# Reading clinical data
df = pd.read_csv('adverse_events.csv')

# Filtering serious adverse events  
sae = df[df['AESER'] == 'Y']

# Aggregating by treatment
ae_by_trt = sae.groupby('ARM').size().reset_index(name='SAE_Count')
```

**NumPy**: Numerical computations and statistical calculations
**Matplotlib/Seaborn**: Visualization of clinical outcomes
**SciPy/Statsmodels**: Statistical testing

### Clinical Data Workflows

A typical Python workflow for adverse event analysis:

1. **Data Ingestion**: Read SAS datasets or CSV exports
2. **Data Cleaning**: Handle missing values, outliers, date formatting
3. **CDISC Mapping**: Transform raw CRF data to SDTM format
4. **Analysis**: Generate summary statistics and patient listings
5. **Visualization**: Create figures for clinical study reports

### Automation Opportunities

Python excels at automating repetitive tasks:
- Generating patient listings programmatically
- Batch processing multiple studies
- Automated data quality checks
- PDF report generation

### Best Practices at Agilisium

- Use virtual environments for dependency management
- Document all data transformations with comments
- Write unit tests for critical transformation functions
- Use version control (Git) for all code
- Follow PEP 8 coding standards

Mastering Python for clinical data analysis is a career differentiator that sets Agilisium professionals apart in the industry.
'''
            }
        ]
        for bd in blogs_data:
            blog = Blog(
                title=bd['title'],
                content=bd['content'],
                category=bd['category'],
                author_id=admin.id if admin else None,
                read_time=bd['read_time'],
                tags=bd['tags']
            )
            db.session.add(blog)

    db.session.commit()


if __name__ == '__main__':
    app = create_app()
    port = int(os.environ.get('PORT', 5000))
    print(f"\n🔷 Agilisium New Hire Onboarding System running on http://localhost:{port}")
    print(f"📧 Demo accounts (use face registration to login):")
    print(f"   Admin: admin@agilisium.com")
    print(f"   Mentor: mentor@agilisium.com")
    print(f"   Buddy: buddy@agilisium.com") 
    print(f"   Fresher: fresher@agilisium.com\n")
    app.run(debug=True, host='0.0.0.0', port=port)
