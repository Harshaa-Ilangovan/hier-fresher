/* ─── MENTOR / BUDDY DASHBOARD ─── */
async function renderMentorDashboard(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getMentees();
  const mentees = data.mentees || [];

  const rows = mentees.map(m => `
    <div style="padding:16px;border:1px solid var(--grey-200);border-radius:var(--r-md);margin-bottom:10px;background:white;transition:all 0.2s;" onmouseenter="this.style.boxShadow='var(--shadow-md)'" onmouseleave="this.style.boxShadow='none'">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div>
          <div style="font-size:15px;font-weight:700;">${m.name}</div>
          <div style="font-size:12px;color:var(--grey-500);">${m.department||''} · ${m.email}</div>
        </div>
        ${riskBadge(m.risk_score)}
      </div>
      <div style="margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;"><span>Task Completion</span><span>${m.task_completion}%</span></div>
        <div class="progress-bar"><div class="progress-fill" style="width:${m.task_completion}%"></div></div>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-primary btn-sm" onclick="openFeedbackModal(${m.id},'${m.name}')">💬 Give Feedback</button>
        <button class="btn btn-secondary btn-sm" onclick="checkRisk(${m.id})">📊 Risk Analysis</button>
      </div>
    </div>`).join('') || `<div class="empty-state"><div class="empty-state-icon">👥</div><div class="empty-state-title">No ${user.role==='buddy'?'fresher':'mentees'} assigned yet</div><p>Contact HR to be assigned</p></div>`;

  const content = `
    <div class="page-header"><h1>${user.role==='buddy'?'👤 My Fresher':'👥 My Mentees'}</h1><p>${mentees.length} ${user.role==='buddy'?'fresher':'mentee'}${mentees.length!==1?'s':''} assigned to you</p></div>
    ${rows}
    <div id="feedback-result"></div>`;

  root.innerHTML = renderLayout(user, '/mentees', user.role==='buddy'?'My Fresher':'My Mentees', content);
}

function openFeedbackModal(userId, name) {
  openModal(`Give Feedback to ${name}`, `
    <div class="form-group">
      <label class="form-label">Feedback</label>
      <textarea id="fb-text" class="form-textarea" rows="4" placeholder="Share detailed feedback about their progress, strengths, and areas for improvement..."></textarea>
    </div>
    <div class="form-group">
      <label class="form-label">Score (1-10)</label>
      <input id="fb-score" type="number" min="1" max="10" step="0.5" class="form-input" placeholder="e.g. 8.5"/>
      <div class="form-hint">Only admin can see scores — employees see text feedback only</div>
    </div>`,
    `<button class="btn btn-primary" onclick="submitFeedbackForm(${userId})">Submit Feedback</button>
     <button class="btn btn-outline" onclick="closeModal()">Cancel</button>`);
}

async function submitFeedbackForm(userId) {
  const text = document.getElementById('fb-text')?.value?.trim();
  const score = parseFloat(document.getElementById('fb-score')?.value);
  if (!text) { showToast('Feedback text is required', 'warning'); return; }
  try {
    await api.submitFeedback({ to_user_id: userId, feedback_text: text, score: score || null });
    closeModal(); showToast('Feedback submitted successfully ✅', 'success');
  } catch(e) { showToast(e.message, 'error'); }
}

/* ─── FEEDBACK ROUTE (standalone page) ─── */
async function renderFeedbackView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getMentees();
  const mentees = data.mentees || [];

  const content = `
    <div class="page-header"><h1>💬 Give Feedback</h1><p>Submit scores and feedback for assigned employees</p></div>
    ${mentees.map(m => `
      <div class="card mb-4">
        <div class="card-header"><div class="card-title">${m.name}</div><span class="text-sm text-grey">${m.email}</span></div>
        <div class="card-body">
          <div class="form-group">
            <label class="form-label">Feedback</label>
            <textarea id="fb-${m.id}" class="form-textarea" rows="3" placeholder="Detailed feedback..."></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Score (1–10)</label>
            <input id="score-${m.id}" type="number" min="1" max="10" step="0.5" class="form-input" style="max-width:120px;"/>
          </div>
          <button class="btn btn-primary" onclick="quickFeedback(${m.id})">Submit</button>
        </div>
      </div>`).join('') || '<div class="empty-state"><div class="empty-state-icon">👥</div><div class="empty-state-title">No one assigned yet</div></div>'}`;

  root.innerHTML = renderLayout(user, '/feedback', 'Give Feedback', content);
}

async function quickFeedback(uid) {
  const text = document.getElementById(`fb-${uid}`)?.value?.trim();
  const score = parseFloat(document.getElementById(`score-${uid}`)?.value || '');
  if (!text) { showToast('Please write feedback', 'warning'); return; }
  await api.submitFeedback({ to_user_id: uid, feedback_text: text, score: score || null });
  showToast('Feedback submitted!', 'success');
  document.getElementById(`fb-${uid}`).value = '';
  document.getElementById(`score-${uid}`).value = '';
}

/* ─── VIDEOS VIEW ─── */
async function renderVideosView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getVideos();
  const videos = data.videos || [];

  const videoGrid = videos.map(v => {
    const isLocked = !v.is_unlocked;
    const fb = v.ai_feedback || {};
    return `<div class="video-card">
      <div class="video-thumbnail ${isLocked?'locked':''}">
        <div class="play-btn">${isLocked?'🔒':'▶'}</div>
        ${v.is_time_capsule?'<div style="position:absolute;top:8px;right:8px;background:rgba(0,0,0,0.6);color:white;padding:2px 8px;border-radius:10px;font-size:10px;">⏳ Time Capsule</div>':''}
      </div>
      <div class="video-card-body">
        <div class="video-day">Day ${v.day_number}</div>
        <div class="video-title">${v.title}</div>
        ${fb.score !== undefined ? `<div class="video-score">
          <span class="score-pill">🏆 Score: ${fb.score}/100</span>
        </div>` : ''}
        ${isLocked ? '<div style="font-size:10px;color:var(--grey-400);margin-top:6px;">Unlocks on Day 100</div>' : ''}
      </div>
    </div>`;
  }).join('') || `<div class="empty-state col-span-2"><div class="empty-state-icon">🎥</div><div class="empty-state-title">No videos yet</div><p>Upload your first journal entry below</p></div>`;

  const content = `
    <div class="page-header"><h1>🎥 Video Journal</h1><p>100-day video journey — ${videos.length}/100 entries uploaded</p></div>
    <div class="card mb-4">
      <div class="card-header"><div class="card-title">📤 Upload New Entry</div></div>
      <div class="card-body">
        <div class="grid-2">
          <div>
            <div class="form-group"><label class="form-label">Title</label><input id="v-title" class="form-input" placeholder="e.g. Week 1 Reflection"/></div>
            <div class="form-group"><label class="form-label">Day Number (1-100)</label><input id="v-day" type="number" min="1" max="100" class="form-input" placeholder="1"/></div>
            <div class="form-group"><label class="form-label">Brief Description (for AI analysis)</label><textarea id="v-desc" class="form-textarea" rows="2" placeholder="What did you learn today? How do you feel?"></textarea></div>
          </div>
          <div>
            <div class="form-group"><label class="form-label">Video File</label><input id="v-file" type="file" accept="video/*" class="form-input" style="padding:6px;"/></div>
            <div style="margin-top:8px;" class="alert alert-info">🤖 AI will analyze communication, confidence, and clarity from your video description</div>
            <button class="btn btn-primary btn-full" onclick="uploadVideo()" style="margin-top:12px;">📤 Upload & Get AI Feedback</button>
            <div id="v-result" class="mt-3"></div>
          </div>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><div class="card-title">📅 Video Timeline (${videos.length} entries)</div></div>
      <div class="card-body"><div class="video-grid">${videoGrid}</div></div>
    </div>
    ${videos.length >= 2 && videos.some(v=>v.day_number===1) && videos.some(v=>v.day_number===100) ? `
    <div class="card mt-4" style="background:linear-gradient(135deg,#E8F5E9,white);border-color:var(--success);">
      <div class="card-header"><div class="card-title">⏳ Time Capsule Comparison</div></div>
      <div class="card-body">
        <p style="font-size:14px;margin-bottom:16px;">Compare your Day 1 vs Day 100 growth!</p>
        <button class="btn btn-primary" onclick="compareTimeCapsule()">🔍 Reveal My Growth</button>
        <div id="capsule-result" class="mt-4"></div>
      </div>
    </div>` : ''}`;

  root.innerHTML = renderLayout(user, '/videos', 'Video Journal', content);
}

async function uploadVideo() {
  const title = document.getElementById('v-title')?.value?.trim();
  const day = document.getElementById('v-day')?.value;
  const desc = document.getElementById('v-desc')?.value?.trim();
  const file = document.getElementById('v-file')?.files?.[0];
  if (!day) { showToast('Day number is required', 'warning'); return; }
  const btn = document.querySelector('#v-result').previousElementSibling;
  btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Uploading...';
  try {
    const fd = new FormData();
    if (file) fd.append('video', file);
    fd.append('day_number', day);
    fd.append('title', title || `Day ${day} Journal`);
    fd.append('description', desc || title || '');
    if (parseInt(day) === 1) fd.append('is_time_capsule', 'true');
    const result = await api.uploadVideo(fd, (pct) => {
      btn.innerHTML = `<div class="spinner"></div> Uploading: ${pct}%`;
    });
    const fb = result.ai_feedback || {};
    document.getElementById('v-result').innerHTML = `
      <div class="alert alert-success">✅ Uploaded! AI Feedback:
        <div style="margin-top:8px;font-size:12px;font-weight:700;">Overall Score: ${fb.score}/100</div>
        <div style="margin-top:6px;font-size:12px;line-height:1.5;">
          <strong>Communication:</strong> ${fb.communication || ''}<br>
          <strong>Confidence:</strong> ${fb.confidence || ''}<br>
          <strong>Clarity:</strong> ${fb.clarity || ''}<br>
          <strong>Improvements:</strong> ${(fb.improvements || []).join(', ')}
        </div>
      </div>`;
    showToast('Video uploaded with AI feedback!', 'success');
  } catch(e) {
    document.getElementById('v-result').innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    showToast(e.message, 'error');
  } finally { btn.disabled = false; btn.innerHTML = '📤 Upload & Get AI Feedback'; }
}

async function compareTimeCapsule() {
  try {
    const data = await api.compareTimeCapsule();
    const c = data.comparison || {};
    document.getElementById('capsule-result').innerHTML = `
      <div style="background:white;border-radius:var(--r-lg);padding:24px;border:1px solid var(--grey-200);">
        <div style="font-size:24px;font-weight:800;margin-bottom:8px;">🎉 ${c.growth_score}% Overall Growth</div>
        <div style="font-size:14px;color:var(--grey-700);margin-bottom:16px;">${c.growth_narrative||''}</div>
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-info"><div class="stat-value">+${c.communication_improvement}%</div><div class="stat-label">Communication</div></div></div>
          <div class="stat-card"><div class="stat-info"><div class="stat-value">+${c.confidence_improvement}%</div><div class="stat-label">Confidence</div></div></div>
          <div class="stat-card"><div class="stat-info"><div class="stat-value">+${c.clarity_improvement}%</div><div class="stat-label">Clarity</div></div></div>
        </div>
        <div class="alert alert-success mt-4">${c.celebration_message||'Congratulations on completing 100 days!'}</div>
      </div>`;
  } catch(e) { showToast(e.message, 'error'); }
}

/* ─── ASSESSMENTS VIEW ─── */
async function renderAssessmentsView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [assessData, subsData] = await Promise.all([api.getAssessments(), api.getSubmissions()]);
  const assessments = assessData.assessments || [];
  const submissions = subsData.submissions || [];
  const submittedIds = new Set(submissions.map(s => s.assessment_id));

  const cards = assessments.map(a => {
    const sub = submissions.find(s => s.assessment_id === a.id);
    return `<div class="card">
      <div class="card-body">
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <span class="badge ${a.type==='mcq'?'badge-blue':'badge-orange'}">${a.type.toUpperCase()}</span>
          <span class="badge badge-grey">Phase ${a.phase}</span>
        </div>
        <div style="font-size:15px;font-weight:700;margin-bottom:6px;">${a.title}</div>
        <div style="font-size:12px;color:var(--grey-500);margin-bottom:12px;">${(a.questions||[]).length} questions · Day ${a.day_number}</div>
        ${sub ? `<div class="alert alert-success" style="margin-bottom:8px;">✅ Completed — Score: ${sub.score}%${sub.ai_detected?'<span class="badge badge-red" style="margin-left:8px;">AI Detected</span>':''}</div>` : ''}
        <button class="btn btn-primary btn-sm" onclick="startAssessment(${a.id})" ${submittedIds.has(a.id)?'disabled':''}>
          ${submittedIds.has(a.id)?'✅ Completed':'▶ Start Assessment'}
        </button>
      </div>
    </div>`;
  }).join('') || '<div class="empty-state"><div class="empty-state-icon">📝</div><div class="empty-state-title">No assessments available</div></div>';

  const content = `
    <div class="page-header"><h1>📝 Assessments</h1><p>${submissions.length} completed of ${assessments.length} total</p></div>
    <div class="grid-auto">${cards}</div>
    <div id="assessment-area"></div>`;
  root.innerHTML = renderLayout(user, '/assessments', 'Assessments', content);
}

async function startAssessment(id) {
  const data = await api.getAssessment(id);
  const a = data.assessment;
  const questions = a.questions || [];
  const area = document.getElementById('assessment-area');
  if (!area) return;

  if (a.type === 'mcq') {
    const qs = questions.map((q, i) => `
      <div style="padding:18px;border:1px solid var(--grey-200);border-radius:var(--r-md);margin-bottom:12px;" id="q-${q.id}">
        <div style="font-size:14px;font-weight:600;margin-bottom:10px;"><span style="color:var(--primary);">Q${i+1}.</span> ${q.question}</div>
        ${(q.options||[]).map(opt => `
          <label style="display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:var(--r-sm);cursor:pointer;margin-bottom:4px;transition:background 0.15s;" onmouseenter="this.style.background='var(--grey-50)'" onmouseleave="this.style.background='transparent'">
            <input type="radio" name="q-${q.id}" value="${opt[0]}" style="accent-color:var(--primary);"/>
            <span style="font-size:13px;">${opt}</span>
          </label>`).join('')}
      </div>`).join('');

    area.innerHTML = `
      <div class="card mt-4">
        <div class="card-header"><div class="card-title">${a.title}</div><span class="badge badge-blue">${questions.length} Questions</span></div>
        <div class="card-body">
          <div class="alert alert-info mb-4">📌 Select the best answer for each question. Time yourself for best practice.</div>
          ${qs}
          <button class="btn btn-primary btn-lg btn-full" onclick="submitMCQ(${id},${JSON.stringify(questions.map(q=>q.id))})">Submit Assessment</button>
        </div>
      </div>`;
    area.scrollIntoView({ behavior: 'smooth' });
  } else if (a.type === 'coding') {
    const q = questions[0] || {};
    area.innerHTML = `
      <div class="card mt-4">
        <div class="card-header"><div class="card-title">${a.title}</div><span class="badge badge-orange">CODING</span></div>
        <div class="card-body">
          <div class="alert alert-info mb-4">🖥️ Write your solution in Python. Click Run to test, then Submit.</div>
          <div style="font-size:14px;font-weight:600;margin-bottom:8px;">${q.title||'Challenge'}</div>
          <div style="font-size:13px;color:var(--grey-700);margin-bottom:16px;">${q.description||''}</div>
          <div id="monaco-container" style="height:280px;"></div>
          <div style="display:flex;gap:8px;margin-top:12px;">
            <button class="btn btn-secondary" onclick="runCode()">▶ Run Code</button>
            <button class="btn btn-primary" onclick="submitCoding(${id})">Submit Solution</button>
          </div>
          <div id="code-output" style="margin-top:12px;padding:12px;background:#1E1E1E;color:#D4D4D4;border-radius:var(--r-sm);font-family:monospace;font-size:12px;min-height:60px;display:none;"></div>
          <div id="coding-result" class="mt-3"></div>
        </div>
      </div>`;
    area.scrollIntoView({ behavior: 'smooth' });
    initMonaco(q.starter_code || '# Write your solution here\n');
  }
}

let monacoEditor = null;
function initMonaco(defaultCode) {
  require.config({ paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.44.0/min/vs' } });
  require(['vs/editor/editor.main'], () => {
    monacoEditor = monaco.editor.create(document.getElementById('monaco-container'), {
      value: defaultCode, language: 'python',
      theme: 'vs', fontSize: 13, minimap: { enabled: false },
      automaticLayout: true, lineNumbers: 'on', scrollBeyondLastLine: false
    });
  });
}

async function runCode() {
  const code = monacoEditor?.getValue() || '';
  const outputEl = document.getElementById('code-output');
  outputEl.style.display = 'block';
  outputEl.textContent = '⟳ Running...';
  try {
    const r = await api.runCode(code, 'python');
    outputEl.innerHTML = r.error
      ? `<span style="color:#f48771;">Error:\n${r.error}</span>`
      : `<span style="color:#89d185;">${r.output || '(no output)'}</span>`;
  } catch(e) { outputEl.textContent = 'Execution failed: ' + e.message; }
}

async function submitMCQ(assessId, questionIds) {
  const answers = {};
  questionIds.forEach(id => {
    const selected = document.querySelector(`input[name="q-${id}"]:checked`);
    if (selected) answers[id] = selected.value;
  });
  if (Object.keys(answers).length < questionIds.length * 0.5) {
    showToast('Please answer at least half the questions', 'warning'); return;
  }
  try {
    const r = await api.submitAssessment(assessId, { answers });
    showToast(`Score: ${r.score}% 🎉`, 'success');
    document.getElementById('assessment-area').innerHTML = `
      <div class="alert alert-success mt-4">
        <div style="font-size:18px;font-weight:800;">✅ Submitted! Score: ${r.score}%</div>
        <div style="margin-top:8px;">${r.feedback||''}</div>
        ${r.ai_detected?'<div class="badge badge-red mt-2">⚠️ AI usage detected</div>':''}
      </div>`;
  } catch(e) { showToast(e.message, 'error'); }
}

async function submitCoding(assessId) {
  const code = monacoEditor?.getValue() || '';
  if (!code.trim()) { showToast('Please write some code first', 'warning'); return; }
  try {
    const r = await api.submitAssessment(assessId, { answers: {}, code });
    const res = document.getElementById('coding-result');
    res.innerHTML = `<div class="alert alert-${r.score>=60?'success':'warning'}">
      <div style="font-size:16px;font-weight:700;">Score: ${r.score}/100</div>
      <div>${r.feedback||''}</div>
      ${r.ai_detected?'<div class="badge badge-red mt-2">⚠️ Possible AI usage detected</div>':''}
    </div>`;
    showToast(`Submitted! Score: ${r.score}`, 'success');
  } catch(e) { showToast(e.message, 'error'); }
}

/* ─── TICKETS VIEW ─── */
async function renderTicketsView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getTickets();
  const tickets = data.tickets || [];
  const statusColor = { open:'badge-red', in_progress:'badge-orange', resolved:'badge-green' };

  const content = `
    <div class="page-header"><h1>🎫 Support Tickets</h1></div>
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><div class="card-title">Raise a Ticket</div></div>
        <div class="card-body">
          <div class="form-group"><label class="form-label">Subject *</label><input id="t-title" class="form-input" placeholder="Brief description of your issue"/></div>
          <div class="form-group"><label class="form-label">Category</label>
            <select id="t-cat" class="form-select">
              <option value="it">IT / Technical</option><option value="hr">HR / Payroll</option>
              <option value="access">Access / Permissions</option><option value="general">General</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Description *</label><textarea id="t-desc" class="form-textarea" rows="4" placeholder="Describe your issue in detail..."></textarea></div>
          <button class="btn btn-primary btn-full" onclick="createTicket()">🎫 Submit Ticket</button>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">My Tickets (${tickets.length})</div></div>
        <div class="card-body" style="max-height:500px;overflow-y:auto;">
          ${tickets.map(t => `
            <div style="padding:14px;border:1px solid var(--grey-200);border-radius:var(--r-md);margin-bottom:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <span style="font-size:14px;font-weight:700;">${t.title}</span>
                <span class="badge ${statusColor[t.status]||'badge-grey'}">${t.status?.replace('_',' ')}</span>
              </div>
              <div style="font-size:12px;color:var(--grey-600);margin-bottom:8px;">${t.description}</div>
              ${t.admin_response ? `<div style="padding:8px 12px;background:var(--primary-50);border-radius:var(--r-sm);border-left:3px solid var(--primary);font-size:12px;"><strong>HR Response:</strong> ${t.admin_response}</div>` : ''}
              <div style="font-size:10px;color:var(--grey-400);margin-top:6px;">${fmtDate(t.created_at)}</div>
            </div>`).join('') || '<div class="empty-state"><div class="empty-state-icon">🎫</div><div>No tickets yet</div></div>'}
        </div>
      </div>
    </div>`;

  root.innerHTML = renderLayout(user, '/tickets', 'Support Tickets', content);
}

async function createTicket() {
  const title = document.getElementById('t-title')?.value?.trim();
  const description = document.getElementById('t-desc')?.value?.trim();
  const category = document.getElementById('t-cat')?.value;
  if (!title || !description) { showToast('Subject and description required', 'warning'); return; }
  try {
    await api.createTicket({ title, description, category });
    showToast('Ticket submitted!', 'success'); router.navigate('/tickets');
  } catch(e) { showToast(e.message, 'error'); }
}

/* ─── BLOGS VIEW ─── */
async function renderBlogsView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getBlogs();
  const blogs = data.blogs || [];

  const cards = blogs.map(b => `
    <div class="card" style="cursor:pointer;" onclick="readBlog(${b.id})">
      <div class="card-body">
        <div style="display:flex;gap:8px;margin-bottom:10px;">
          <span class="badge badge-blue">${b.category}</span>
          <span class="badge badge-grey">${b.read_time} min read</span>
        </div>
        <div style="font-size:15px;font-weight:700;margin-bottom:8px;line-height:1.4;">${b.title}</div>
        <div style="font-size:12px;color:var(--grey-500);margin-bottom:10px;">${b.content?.slice(0,120)}...</div>
        <div style="font-size:11px;color:var(--grey-400);">${fmtDate(b.created_at)}</div>
      </div>
    </div>`).join('') || '<div class="empty-state"><div class="empty-state-icon">📚</div><div class="empty-state-title">No articles yet</div></div>';

  const adminActions = user.role === 'admin' ? `
    <div class="card mb-4">
      <div class="card-header"><div class="card-title">✍️ Generate AI Article</div></div>
      <div class="card-body">
        <div style="display:flex;gap:10px;">
          <input id="blog-topic" class="form-input" placeholder="e.g. Machine Learning in Clinical Trials" style="flex:1;"/>
          <select id="blog-cat" class="form-select" style="width:160px;"><option>Life Sciences</option><option>Technology</option><option>Regulatory</option><option>Clinical Data</option></select>
          <button class="btn btn-primary" onclick="generateBlog()">🤖 Generate</button>
        </div>
      </div>
    </div>` : '';

  const content = `
    <div class="page-header"><h1>📚 Life Science Hub</h1><p>In-depth articles on clinical data, regulatory standards, and life sciences technology</p></div>
    ${adminActions}
    <div class="grid-auto">${cards}</div>
    <div id="blog-reader" style="display:none;" class="mt-4"></div>`;

  root.innerHTML = renderLayout(user, '/blogs', 'Life Science Hub', content);
}

async function readBlog(id) {
  const data = await api.getBlog(id);
  const b = data.blog;
  const reader = document.getElementById('blog-reader');
  if (!reader) return;
  reader.style.display = 'block';
  reader.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <div style="display:flex;gap:8px;margin-bottom:8px;"><span class="badge badge-blue">${b.category}</span><span class="badge badge-grey">${b.read_time} min read</span></div>
          <div class="card-title" style="font-size:20px;">${b.title}</div>
        </div>
        <button class="btn btn-outline btn-sm" onclick="this.closest('#blog-reader').style.display='none'">✕ Close</button>
      </div>
      <div class="card-body" style="line-height:1.8;font-size:14px;color:var(--grey-800);max-height:70vh;overflow-y:auto;">
        ${b.content?.replace(/\n/g,'<br>').replace(/## (.*)/g,'<h2 style="font-size:18px;font-weight:700;margin:20px 0 10px;color:var(--grey-900);">$1</h2>').replace(/### (.*)/g,'<h3 style="font-size:16px;font-weight:600;margin:14px 0 8px;">$1</h3>').replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>').replace(/- (.*)/g,'<li style="margin-left:16px;margin-bottom:4px;">$1</li>')||b.content}
      </div>
    </div>`;
  reader.scrollIntoView({ behavior: 'smooth' });
}

async function generateBlog() {
  const topic = document.getElementById('blog-topic')?.value?.trim();
  const category = document.getElementById('blog-cat')?.value;
  if (!topic) { showToast('Enter a topic', 'warning'); return; }
  showToast('Generating article with AI...', 'info');
  const btn = document.querySelector('button[onclick="generateBlog()"]');
  btn.disabled = true; btn.innerHTML = '<div class="spinner"></div>';
  try {
    await api.generateBlog({ topic, category });
    showToast('Article generated!', 'success'); router.navigate('/blogs');
  } catch(e) { showToast(e.message, 'error'); }
  finally { btn.disabled = false; btn.innerHTML = '🤖 Generate'; }
}

/* ─── LEARNING PATH VIEW ─── */
async function renderLearningView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getLearningPath();
  const lp = data.learning_path;
  const weeks = lp ? (lp.path_data?.weeks || []) : [];

  const weeksHTML = weeks.map(w => `
    <div style="padding:18px;border:1px solid var(--grey-200);border-radius:var(--r-md);background:white;margin-bottom:10px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div style="font-size:13px;font-weight:800;color:var(--primary);">WEEK ${w.week}</div>
        ${w.milestone?`<span style="font-size:11px;color:var(--warning);font-weight:600;">🎯 ${w.milestone}</span>`:''}
      </div>
      <div style="font-size:15px;font-weight:700;margin-bottom:6px;">${w.theme||''}</div>
      <div style="font-size:12px;color:var(--grey-600);margin-bottom:8px;"><strong>Objectives:</strong> ${(w.objectives||[]).join(' · ')}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        ${(w.tasks||[]).map(t=>`<span class="badge badge-grey">${t}</span>`).join('')}
      </div>
    </div>`).join('');

  const content = `
    <div class="page-header"><h1>🧠 AI Learning Path</h1><p>Personalized 14-week plan aligned to your 100-day roadmap</p></div>
    ${!lp ? `
    <div class="card mb-4">
      <div class="card-header"><div class="card-title">Generate Your Path</div></div>
      <div class="card-body">
        <div class="grid-2">
          <div class="form-group"><label class="form-label">Role</label><input id="lp-role" class="form-input" value="${user.role||'Data Analyst'}" placeholder="Your role"/></div>
          <div class="form-group"><label class="form-label">Skill Level</label><select id="lp-level" class="form-select"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></div>
        </div>
        <button class="btn btn-primary" onclick="generatePath()">🤖 Generate My Path</button>
      </div>
    </div>` : `
    <div class="ai-insight-card mb-4"><div class="ai-badge">🤖 AI</div>
      <div style="font-size:14px;font-weight:600;">Your personalized path for ${lp.role} (${lp.skill_level} level) • ${weeks.length} weeks</div>
      <button class="btn btn-secondary btn-sm" style="margin-top:10px;" onclick="router.navigate('/learning')">↻ Regenerate</button>
    </div>`}
    <div>${weeksHTML || '<div class="empty-state"><div class="empty-state-icon">🧠</div><div class="empty-state-title">Generate your learning path above</div></div>'}</div>`;

  root.innerHTML = renderLayout(user, '/learning', 'Learning Path', content);
}

async function generatePath() {
  const role = document.getElementById('lp-role')?.value || 'Data Analyst';
  const skill_level = document.getElementById('lp-level')?.value || 'beginner';
  showToast('Generating personalized path...', 'info');
  await api.generateLearningPath({ role, skill_level });
  showToast('Learning path ready!', 'success');
  router.navigate('/learning');
}

/* ─── WEBINARS VIEW ─── */
async function renderWebinarsView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getWebinars();
  const webinars = data.webinars || [];
  const statusMap = { pending:'badge-orange', approved:'badge-green', rejected:'badge-red' };

  const content = `
    <div class="page-header"><h1>📡 Knowledge Sessions</h1><p>Submit webinar proposals for admin review</p></div>
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><div class="card-title">Submit a Webinar Proposal</div></div>
        <div class="card-body">
          <div class="form-group"><label class="form-label">Title *</label><input id="wb-title" class="form-input" placeholder="e.g. Advanced CDISC Mapping Techniques"/></div>
          <div class="form-group"><label class="form-label">Description *</label><textarea id="wb-desc" class="form-textarea" rows="5" placeholder="Detailed description of your webinar topic, objectives, and agenda..."></textarea></div>
          <div class="alert alert-info mb-3">🔍 AI will check for plagiarism before submission to admin</div>
          <button class="btn btn-primary btn-full" onclick="submitWebinar()">📤 Submit for Review</button>
          <div id="wb-result" class="mt-3"></div>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">My Submissions (${webinars.length})</div></div>
        <div class="card-body">
          ${webinars.map(w => `
            <div style="padding:14px;border:1px solid var(--grey-200);border-radius:var(--r-md);margin-bottom:8px;">
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                <span style="font-size:13px;font-weight:700;">${w.title}</span>
                <span class="badge ${statusMap[w.status]||'badge-grey'}">${w.status}</span>
              </div>
              ${w.admin_note ? `<div class="alert alert-info" style="margin-top:6px;padding:8px;font-size:12px;">HR: ${w.admin_note}</div>` : ''}
              <div style="font-size:10px;color:var(--grey-400);margin-top:6px;">${fmtDate(w.submitted_at)}</div>
            </div>`).join('') || '<div class="empty-state"><div>No proposals yet</div></div>'}
        </div>
      </div>
    </div>`;

  root.innerHTML = renderLayout(user, '/webinars', 'Webinars', content);
}

async function submitWebinar() {
  const title = document.getElementById('wb-title')?.value?.trim();
  const description = document.getElementById('wb-desc')?.value?.trim();
  if (!title || !description) { showToast('Title and description required', 'warning'); return; }
  const btn = document.querySelector('[onclick="submitWebinar()"]');
  btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Checking plagiarism...';
  try {
    const result = await api.submitWebinar({ title, description });
    const p = result.plagiarism || {};
    const score = Math.round((p.plagiarism_score||0)*100);
    document.getElementById('wb-result').innerHTML = `
      <div class="alert alert-${score>50?'warning':'success'}">
        ${score>50?'⚠️':'✅'} Plagiarism: ${score}% · Originality: ${Math.round((p.originality_score||1)*100)}%
        <div style="font-size:12px;margin-top:4px;">${p.report||''}</div>
      </div>`;
    showToast('Webinar proposal submitted!', 'success');
  } catch(e) { showToast(e.message, 'error'); }
  finally { btn.disabled = false; btn.innerHTML = '📤 Submit for Review'; }
}

/* ─── PROJECTS VIEW ─── */
async function renderProjectsView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getProjects();
  const projects = data.projects || [];

  const content = `
    <div class="page-header"><h1>📂 Projects</h1></div>
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><div class="card-title">Add New Project</div></div>
        <div class="card-body">
          <div class="form-group"><label class="form-label">Title *</label><input id="p-title" class="form-input" placeholder="Project title"/></div>
          <div class="form-group"><label class="form-label">Abstract</label><textarea id="p-abstract" class="form-textarea" rows="2" placeholder="Short abstract..."></textarea></div>
          <div class="form-group"><label class="form-label">Description</label><textarea id="p-desc" class="form-textarea" rows="3" placeholder="Full description..."></textarea></div>
          <div class="form-group"><label class="form-label">Output / Result</label><textarea id="p-output" class="form-textarea" rows="2" placeholder="Key outputs..."></textarea></div>
          <div class="form-group"><label class="form-label">Project Link (GitHub/Drive)</label><input id="p-link" class="form-input" type="url" placeholder="https://github.com/..."/></div>
          <button class="btn btn-primary btn-full" onclick="addProject()">➕ Add Project</button>
        </div>
      </div>
      <div>
        ${projects.map(p => `
          <div class="card mb-3">
            <div class="card-body">
              <div style="font-size:16px;font-weight:700;margin-bottom:6px;">${p.title}</div>
              <div style="font-size:13px;color:var(--grey-600);margin-bottom:8px;">${p.abstract||''}</div>
              ${p.project_link?`<a href="${p.project_link}" target="_blank" class="btn btn-secondary btn-sm">🔗 View Project</a>`:''}
            </div>
          </div>`).join('') || '<div class="empty-state"><div class="empty-state-icon">📂</div><div>No projects yet</div></div>'}
      </div>
    </div>`;

  root.innerHTML = renderLayout(user, '/projects', 'Projects', content);
}

async function addProject() {
  const title = document.getElementById('p-title')?.value?.trim();
  if (!title) { showToast('Title required', 'warning'); return; }
  await api.createProject({
    title,
    abstract: document.getElementById('p-abstract')?.value || '',
    description: document.getElementById('p-desc')?.value || '',
    output: document.getElementById('p-output')?.value || '',
    project_link: document.getElementById('p-link')?.value || ''
  });
  showToast('Project added!', 'success'); router.navigate('/projects');
}

/* ─── Register Remaining Routes ─── */
router.register('/mentees', (root) => renderMentorDashboard(root));
router.register('/feedback', (root) => renderFeedbackView(root));
router.register('/videos', (root) => renderVideosView(root));
router.register('/assessments', (root) => renderAssessmentsView(root));
router.register('/tickets', (root) => renderTicketsView(root));
router.register('/blogs', (root) => renderBlogsView(root));
router.register('/learning', (root) => renderLearningView(root));
router.register('/webinars', (root) => renderWebinarsView(root));
router.register('/projects', (root) => renderProjectsView(root));
