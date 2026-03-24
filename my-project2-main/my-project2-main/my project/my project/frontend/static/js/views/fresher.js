/* ─── FRESHER DASHBOARD VIEW ─── */
async function renderFresherDashboard(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const days = daysSince(user.joining_date);
  const pct = Math.min(100, Math.round((days / 100) * 100));

  const [statsData, milestonesData, learningData, rankData] = await Promise.all([
    api.getTaskStats(),
    api.getMilestones(),
    api.getLearningPath(),
    api.getLeaderboard()
  ]);

  const stats = statsData.stats || {};
  const milestones = milestonesData.milestones || [];
  
  const rank = rankData.rank || 0;
  const getOrdinal = (n) => {
    if (n === 0) return 'Unranked';
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };
  const rankStr = getOrdinal(rank);
  const lp = learningData.learning_path;

  const avatarEmojis = { avatar1:'👨‍💼', avatar2:'👩‍💼', avatar3:'🧑‍💻', avatar4:'👩‍🔬', avatar5:'🧑‍🔬' };
  const avatar = avatarEmojis[user.avatar] || '👤';

  const msHTML = milestones.map(m => `
    <div style="display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--grey-100);">
      <div style="width:40px;height:40px;border-radius:50%;background:${m.status==='achieved'?'var(--success-bg)':'var(--primary-50)'};display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;">
        ${m.status==='achieved'?'✅':'🎯'}
      </div>
      <div style="flex:1;">
        <div style="font-size:13px;font-weight:600;">${m.title}</div>
        <div style="font-size:11px;color:var(--grey-500);">Day ${m.day} ${m.status==='achieved'?'· Achieved':'· Upcoming'}</div>
      </div>
      ${m.status==='achieved'?'<span class="badge badge-green">Done</span>':'<span class="badge badge-grey">Pending</span>'}
    </div>`).join('');

  const lpWeeks = lp ? (lp.path_data?.weeks || []).slice(0,3) : [];
  const lpHTML = lpWeeks.length ? lpWeeks.map(w => `
    <div style="padding:12px;background:var(--grey-50);border-radius:var(--r-sm);margin-bottom:8px;">
      <div style="font-size:12px;font-weight:700;color:var(--primary);">Week ${w.week}</div>
      <div style="font-size:13px;font-weight:600;margin:2px 0;">${w.theme || ''}</div>
      <div style="font-size:11px;color:var(--grey-500);">${(w.objectives||[]).slice(0,2).join(' · ')}</div>
    </div>`).join('') : `<div class="empty-state"><div class="empty-state-icon">🧠</div><div class="empty-state-title">Generate your path</div><button class="btn btn-primary btn-sm mt-3" onclick="router.navigate('/learning')">Generate Path</button></div>`;

  const content = `
    <div class="page-header">
      <h1 style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        Welcome back, ${user.name?.split(' ')[0]} ${avatar}
        ${rank > 0 ? `<span style="display:inline-flex;align-items:center;justify-content:center;background:var(--primary);color:white;font-size:12px;font-weight:700;padding:4px 10px;border-radius:12px;box-shadow:var(--shadow-sm);vertical-align:middle;line-height:1.2;margin-left:4px;">
          <svg style="width:14px;height:14px;margin-right:4px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
          ${rankStr} Rank
        </span>` : ''}
      </h1>
      <p>Day <strong>${days}</strong> of your 100-day onboarding journey</p>
    </div>

    <!-- Journey Progress -->
    <div class="card mb-4" style="background:linear-gradient(135deg,#0D47A1,#1565C0,#0288D1);color:white;border:none;">
      <div class="card-body">
        <div style="display:flex;align-items:center;gap:24px;flex-wrap:wrap;">
          <div>${progressRing(pct, 100, 8, 'white')}</div>
          <div style="flex:1;">
            <div style="font-size:22px;font-weight:800;margin-bottom:4px;">Day ${days} of 100</div>
            <div style="font-size:14px;opacity:0.85;margin-bottom:12px;">Your onboarding journey is ${pct}% complete</div>
            <div style="background:rgba(255,255,255,0.2);height:8px;border-radius:4px;overflow:hidden;">
              <div style="background:white;height:100%;width:${pct}%;border-radius:4px;transition:width 1s ease;"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Stats -->
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-icon" style="background:var(--primary-50);">✅</div><div class="stat-info"><div class="stat-value">${stats.completed||0}</div><div class="stat-label">Tasks Completed</div><div class="stat-delta up">+${stats.completion_rate||0}% rate</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--warning-bg);">⏳</div><div class="stat-info"><div class="stat-value">${stats.in_progress||0}</div><div class="stat-label">In Progress</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--error-bg);">⚠️</div><div class="stat-info"><div class="stat-value">${stats.delayed||0}</div><div class="stat-label">Overdue Tasks</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--success-bg);">📅</div><div class="stat-info"><div class="stat-value">${100-days}</div><div class="stat-label">Days Remaining</div></div></div>
    </div>

    <div class="grid-2">
      <!-- Milestones -->
      <div class="card">
        <div class="card-header"><div class="card-title">🎯 Milestones</div><button class="btn btn-secondary btn-sm" onclick="router.navigate('/roadmap')">View Roadmap</button></div>
        <div class="card-body">${msHTML || '<div class="empty-state"><div class="empty-state-icon">🎯</div><div>No milestones yet</div></div>'}</div>
      </div>
      <!-- AI Learning Path Preview -->
      <div class="card">
        <div class="card-header"><div class="card-title">🧠 Learning Path</div><button class="btn btn-secondary btn-sm" onclick="router.navigate('/learning')">Full Path</button></div>
        <div class="card-body">${lpHTML}</div>
      </div>
    </div>

    <!-- Quick Actions -->
    <div class="card mt-4">
      <div class="card-header"><div class="card-title">⚡ Quick Actions</div></div>
      <div class="card-body">
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px;">
          ${[
            {icon:'✅',label:'My Tasks',route:'/tasks'},
            {icon:'🎥',label:'Record Journal',route:'/videos'},
            {icon:'📝',label:'Take Assessment',route:'/assessments'},
            {icon:'💬',label:'Mood Check-In',route:'/sentiment'},
            {icon:'🎫',label:'Raise Ticket',route:'/tickets'},
            {icon:'📚',label:'Read Articles',route:'/blogs'},
          ].map(a => `<button class="btn btn-outline" onclick="router.navigate('${a.route}')" style="flex-direction:column;gap:6px;padding:16px 8px;height:auto;">
            <span style="font-size:24px;">${a.icon}</span><span style="font-size:12px;">${a.label}</span>
          </button>`).join('')}
        </div>
      </div>
    </div>`;

  setTimeout(() => {
    let milestone = null;
    if (days >= 30 && !localStorage.getItem('avatar_30_shown')) milestone = 30;
    else if (days >= 60 && !localStorage.getItem('avatar_60_shown')) milestone = 60;
    else if (days >= 90 && !localStorage.getItem('avatar_90_shown')) milestone = 90;
    if (milestone) {
      showAvatarSummary(user, stats, milestone);
      localStorage.setItem(`avatar_${milestone}_shown`, 'true');
    }
  }, 1000);

  root.innerHTML = renderLayout(user, '/dashboard', 'Dashboard', content);
}

/* ─── ROADMAP VIEW ─── */
async function renderRoadmapView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [tasksData, milestonesData, lpData, asmData] = await Promise.all([
    api.getTasks(), api.getMilestones(), api.getLearningPath(), api.getAssessments()
  ]);
  const tasks = tasksData.tasks || [];
  const milestones = milestonesData.milestones || [];
  const learningPath = lpData.learning_path || {};
  const lpWeeks = learningPath.path_data?.weeks || [];
  const assessments = asmData.assessments || [];

  const phases = [
    { num: 1, label: 'Discovery', days: 'Day 0–7', range: [0,7], color: '#1565C0', bg: 'linear-gradient(135deg, #E3F2FD, #BBDEFB)' },
    { num: 2, label: 'Foundations', days: 'Day 8–20', range: [8,20], color: '#2E7D32', bg: 'linear-gradient(135deg, #E8F5E9, #C8E6C9)' },
    { num: 3, label: 'Deep Dive', days: 'Day 21–34', range: [21,34], color: '#E65100', bg: 'linear-gradient(135deg, #FFF3E0, #FFE0B2)' },
    { num: 4, label: 'Core Skills', days: 'Day 35–60', range: [35,60], color: '#7B1FA2', bg: 'linear-gradient(135deg, #F3E5F5, #E1BEE7)' },
    { num: 5, label: 'Practice', days: 'Day 61–90', range: [61,90], color: '#0288D1', bg: 'linear-gradient(135deg, #E1F5FE, #81D4FA)' },
    { num: 6, label: 'Integration', days: 'Day 91–100', range: [91,100], color: '#C62828', bg: 'linear-gradient(135deg, #FFEBEE, #EF9A9A)' },
  ];

  const phaseCards = phases.map(p => {
    const pt = tasks.filter(t => t.day_number >= p.range[0] && t.day_number <= p.range[1]);
    const done = pt.filter(t => t.status === 'completed').length;
    const pct = pt.length ? Math.round((done/pt.length)*100) : 0;
    return `
      <div class="phase-card" style="background:${p.bg}; border: 1px solid ${p.color};" onclick="showPhase(${p.num})">
        <div class="phase-num" style="color:${p.color}">Phase ${p.num}</div>
        <div class="phase-day-range">${p.days}</div>
        <div class="phase-label">${p.label}</div>
        <div class="phase-progress mt-3">
          <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;color:${p.color}"><span>${done}/${pt.length} tasks</span><span>${pct}%</span></div>
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${p.color};"></div></div>
        </div>
      </div>`;
  }).join('');

  const tasksByPhase = (p) => {
    const pt = tasks.filter(t => t.day_number >= p.range[0] && t.day_number <= p.range[1]);
    const pWeeks = lpWeeks.filter(w => (w.week * 7) >= p.range[0] && (w.week * 7 - 6) <= p.range[1]);
    const pa = assessments.filter(a => a.day_number >= p.range[0] && a.day_number <= p.range[1]);
    
    let html = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">`;
    
    // Left: Tasks
    html += `<div><h3 style="font-size:14px;color:var(--grey-800);margin-bottom:12px;">✅ Assigned Tasks</h3>`;
    html += pt.length ? pt.map(t => `
      <div class="task-item" onclick="toggleTask(${t.id}, this, '${t.status}')">
        <div class="task-check ${t.status==='completed'?'done':t.status==='in_progress'?'inprogress':t.status==='delayed'?'delayed':''}">
          ${t.status==='completed'?'✓':t.status==='in_progress'?'⟳':''}
        </div>
        <div class="task-info">
          <div class="task-title">${t.title}</div>
          <div class="task-meta">${t.description || ''}</div>
        </div>
        ${taskBadge(t.status)}
        <div class="task-day">Day ${t.day_number}</div>
      </div>`).join('') : '<div class="text-xs text-grey">No tasks</div>';
    html += `</div>`;
    
    // Right: Learning & Assessments
    html += `<div>`;
    html += `<h3 style="font-size:14px;color:var(--grey-800);margin-bottom:12px;">🧠 AI Learning Modules</h3>`;
    html += pWeeks.length ? pWeeks.map(w => `
      <div style="padding:12px;background:white;border:1px solid var(--grey-200);border-radius:var(--r-md);margin-bottom:8px;">
        <div style="font-size:12px;font-weight:700;color:var(--primary);">Week ${w.week}: ${w.theme}</div>
        <div style="font-size:11px;color:var(--grey-600);margin-top:4px;">${w.objectives.join(' · ')}</div>
      </div>`).join('') : '<div class="text-xs text-grey mb-4">No specific learning modules</div>';
      
    html += `<h3 style="font-size:14px;color:var(--grey-800);margin-bottom:12px;margin-top:20px;">📝 Assessments</h3>`;
    html += pa.length ? pa.map(a => `
      <div style="padding:12px;background:var(--warning-bg);border:1px solid #FFE0B2;border-radius:var(--r-md);margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-size:13px;font-weight:700;color:var(--warning);">${a.title}</div>
          <div style="font-size:11px;color:var(--grey-700);">${a.type.toUpperCase()} Format</div>
        </div>
        <button class="btn btn-sm btn-outline" onclick="router.navigate('/assessments')">Take</button>
      </div>`).join('') : '<div class="text-xs text-grey">No assessments</div>';
    
    html += `</div></div>`;
    return html;
  };

  const phaseTaskPanels = phases.map(p => `
    <div id="phase-panel-${p.num}" class="tab-panel ${p.num===1?'active':''}">
      ${tasksByPhase(p)}
    </div>`).join('');

  const content = `
    <div class="page-header"><h1>🗺️ AI 100-Day Roadmap</h1><p>Your integrated journey across tasks, learning modules, and assessments</p></div>
    <div class="roadmap-phases" style="grid-template-columns: repeat(3, 1fr);">${phaseCards}</div>
    <div class="card">
      <div class="card-header"><div class="card-title">Phase Details</div></div>
      <div class="card-body">
        <div class="tabs" style="display:flex;flex-wrap:wrap;">
          ${phases.map(p => `<button class="tab-btn ${p.num===1?'active':''}" onclick="showPhase(${p.num})">${p.label}</button>`).join('')}
        </div>
        ${phaseTaskPanels}
      </div>
    </div>`;

  root.innerHTML = renderLayout(user, '/roadmap', '100-Day Roadmap', content);
}

async function toggleTask(taskId, el, currentStatus) {
  if (currentStatus === 'completed') return;
  try {
    await api.completeTask(taskId);
    showToast('Task completed! 🎉', 'success');
    router.navigate('/roadmap');
  } catch(e) { showToast(e.message, 'error'); }
}

function showPhase(num) {
  document.querySelectorAll('.tab-btn').forEach((b,i) => b.classList.toggle('active', i===num-1));
  document.querySelectorAll('.tab-panel').forEach((p,i) => p.classList.toggle('active', i===num-1));
}

/* ─── SKILL DNA VIEW ─── */
async function renderSkillDNAView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getSkillDNA(user.id);
  const dna = data.skill_dna || {};
  const skills = dna.skills || [];

  const skillsHTML = skills.map(s => `
    <div class="skill-node animate-slide-up">
      <div class="skill-node-header">
        <div>
          <div class="skill-node-name">${s.name}</div>
          <div style="font-size:11px;color:var(--grey-500);text-transform:capitalize;">${s.category} • ${s.growth_rate||'steady'} growth</div>
        </div>
        <div style="text-align:right;">
          <div class="skill-node-level">${s.level}%</div>
          <div style="margin-top:4px;">${progressRing(s.level, 48, 5)}</div>
        </div>
      </div>
      <div class="progress-bar" style="margin-bottom:8px;"><div class="progress-fill" style="width:${s.level}%"></div></div>
      <div class="skill-sub">${(s.sub_skills||[]).map(ss => `<span class="skill-sub-item">${ss.name} ${ss.level}%</span>`).join('')}</div>
    </div>`).join('');

  const content = `
    <div class="page-header"><h1>🌱 Skill DNA</h1><p>Your growing skill tree based on tasks, assessments, and learning</p></div>
    <div class="grid-2">
      <div>
        <div class="ai-insight-card mb-4"><div class="ai-badge">🤖 AI</div>
          <div style="font-size:13px;font-weight:600;margin-bottom:6px;">Dominant Skill: ${dna.dominant_skill||'Developing'}</div>
          <div class="ai-insight-text">${dna.growth_trajectory||'Your skills are developing steadily across all domains.'}</div>
        </div>
        <div class="skill-tree">${skillsHTML || '<div class="empty-state"><div class="empty-state-icon">🌱</div><div class="empty-state-title">Complete tasks to grow your skills</div></div>'}</div>
      </div>
      <div>
        <div class="card">
          <div class="card-header"><div class="card-title">🎯 Skill Gaps</div></div>
          <div class="card-body">
            ${(dna.skill_gaps||[]).map(g => `<div style="display:flex;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid var(--grey-100);"><span>🔴</span><span style="font-size:13px;">${g}</span></div>`).join('') || '<div class="empty-state"><div>No gaps identified yet</div></div>'}
          </div>
        </div>
      </div>
    </div>`;

  root.innerHTML = renderLayout(user, '/skill-dna', 'Skill DNA', content);
}

/* ─── DIGITAL TWIN VIEW ─── */
async function renderDigitalTwinView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getDigitalTwin(user.id);
  const twin = data.digital_twin || {};
  const avatarEmojis = { avatar1:'👨‍💼', avatar2:'👩‍💼', avatar3:'🧑‍💻', avatar4:'👩‍🔬', avatar5:'🧑‍🔬' };

  const content = `
    <div class="page-header"><h1>🤖 Digital Twin</h1><p>Your AI-generated behavioral and performance profile</p></div>
    <div class="grid-2">
      <div class="twin-card">
        <div class="twin-avatar">${avatarEmojis[user.avatar]||'👤'}</div>
        <div style="font-size:20px;font-weight:800;">${user.name}</div>
        <div style="font-size:13px;color:var(--grey-600);margin:4px 0 16px;">${user.department||''}</div>
        <div class="twin-speech">
          <div style="font-size:13px;color:var(--grey-700);line-height:1.6;">${twin.ai_insights||'Your digital twin is analyzing your journey...'}</div>
        </div>
        <div style="margin-top:16px;">
          <div class="stat-value" style="font-size:36px;">${twin.growth_score||0}</div>
          <div class="stat-label">Growth Score</div>
          <div class="progress-bar mt-2"><div class="progress-fill" style="width:${twin.growth_score||0}%"></div></div>
        </div>
      </div>
      <div>
        <div class="card mb-4">
          <div class="card-header"><div class="card-title">🧠 Personality Profile</div></div>
          <div class="card-body">
            <div style="margin-bottom:12px;"><span class="badge badge-blue">${twin.engagement_level||'medium'} engagement</span></div>
            <div style="font-size:13px;color:var(--grey-700);margin-bottom:12px;">${twin.work_style||'—'}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${(twin.personality_traits||[]).map(t => `<span class="badge badge-grey">${t}</span>`).join('')}
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">⚡ Strengths vs Challenges</div></div>
          <div class="card-body">
            <div style="font-size:12px;font-weight:700;color:var(--success);margin-bottom:8px;">STRENGTHS</div>
            ${(twin.predicted_strengths||[]).map(s => `<div style="font-size:13px;padding:4px 0;">✅ ${s}</div>`).join('')}
            <div style="font-size:12px;font-weight:700;color:var(--warning);margin-top:12px;margin-bottom:8px;">CHALLENGES</div>
            ${(twin.predicted_challenges||[]).map(c => `<div style="font-size:13px;padding:4px 0;">⚠️ ${c}</div>`).join('')}
          </div>
        </div>
      </div>
    </div>`;

  root.innerHTML = renderLayout(user, '/digital-twin', 'Digital Twin', content);
}

/* ─── SENTIMENT VIEW ─── */
async function renderSentimentView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const histData = await api.getSentimentHistory();
  const history = histData.sentiment_history || [];

  const histHTML = history.map(h => {
    const fa = h.full_analysis || {};
    const sColor = h.sentiment==='positive'?'var(--success)':h.sentiment==='negative'?'var(--error)':'var(--grey-500)';
    return `<div style="padding:14px;border-radius:var(--r-md);border:1px solid var(--grey-200);margin-bottom:8px;background:white;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span style="font-size:12px;font-weight:700;color:${sColor};text-transform:capitalize;">
          ${h.sentiment==='positive'?'😊':h.sentiment==='negative'?'😔':'😐'} ${h.sentiment}
        </span>
        <span style="font-size:11px;color:var(--grey-400);">Week ${h.week_number} · ${fmtDate(h.logged_at)}</span>
      </div>
      <div style="font-size:13px;color:var(--grey-700);">"${h.mood_text}"</div>
      ${fa.analysis ? `<div style="font-size:11px;color:var(--grey-500);margin-top:6px;font-style:italic;">${fa.analysis}</div>` : ''}
    </div>`;
  }).join('');

  const content = `
    <div class="page-header"><h1>💬 Weekly Mood Check-In</h1><p>Share how you're feeling — AI analyzes stress and confusion patterns</p></div>
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><div class="card-title">How are you feeling this week?</div></div>
        <div class="card-body">
          <div style="display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap;">
            ${['😊 Great','😐 Okay','😕 Struggling','😤 Frustrated','😰 Overwhelmed'].map(m => `
              <button class="mood-chip" onclick="selectMood(this,'${m}')" style="padding:8px 16px;border:1.5px solid var(--grey-300);border-radius:20px;background:white;cursor:pointer;font-size:13px;transition:all 0.2s;">${m}</button>`).join('')}
          </div>
          <div class="form-group">
            <label class="form-label">Tell us more about your week</label>
            <textarea id="mood-text" class="form-textarea" rows="4" placeholder="Share your thoughts, challenges, wins, or anything on your mind..."></textarea>
          </div>
          <button class="btn btn-primary btn-full" onclick="submitMood()">🔍 Analyze My Mood</button>
          <div id="mood-result" class="mt-4"></div>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">Mood History</div></div>
        <div class="card-body" style="max-height:500px;overflow-y:auto;">
          ${histHTML || '<div class="empty-state"><div class="empty-state-icon">💬</div><div class="empty-state-title">No entries yet</div><p>Your first check-in will appear here</p></div>'}
        </div>
      </div>
    </div>`;

  root.innerHTML = renderLayout(user, '/sentiment', 'Mood Check-In', content);
}

let selectedMoodText = '';
function selectMood(btn, mood) {
  document.querySelectorAll('.mood-chip').forEach(b => { b.style.background='white'; b.style.borderColor='var(--grey-300)'; b.style.color='var(--grey-700)'; });
  btn.style.background = 'var(--primary)'; btn.style.borderColor = 'var(--primary)'; btn.style.color = 'white';
  selectedMoodText = mood;
}
async function submitMood() {
  const text = document.getElementById('mood-text')?.value?.trim();
  if (!text && !selectedMoodText) { showToast('Please share how you feel', 'warning'); return; }
  const fullText = [selectedMoodText, text].filter(Boolean).join(' - ');
  try {
    const result = await api.logSentiment({ mood_text: fullText });
    const a = result.analysis || {};
    const sColor = a.sentiment==='positive'?'var(--success)':a.sentiment==='negative'?'var(--error)':'var(--grey-600)';
    document.getElementById('mood-result').innerHTML = `
      <div class="alert alert-${a.sentiment==='positive'?'success':a.sentiment==='negative'?'error':'info'}">
        <div style="font-weight:700;margin-bottom:6px;">${a.sentiment==='positive'?'😊 Great vibes!':a.sentiment==='negative'?'🤗 We hear you':'😐 Noted'}</div>
        <div style="font-size:13px;">${a.analysis||''}</div>
        ${(a.recommendations||[]).length ? `<div style="margin-top:8px;font-size:12px;"><strong>Suggestions:</strong> ${a.recommendations.join(' · ')}</div>` : ''}
      </div>`;
    showToast('Mood logged successfully', 'success');
  } catch(e) { showToast(e.message, 'error'); }
}

/* Register routes */
router.register('/dashboard', async (root) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  if (user.role === 'admin') { renderAdminDashboard(root); }
  else if (user.role === 'mentor' || user.role === 'buddy') { renderMentorDashboard(root); }
  else { renderFresherDashboard(root); }
});
router.register('/roadmap', (root) => renderRoadmapView(root));
router.register('/skill-dna', (root) => renderSkillDNAView(root));
router.register('/digital-twin', (root) => renderDigitalTwinView(root));
router.register('/sentiment', (root) => renderSentimentView(root));
router.register('/tasks', async (root) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [td, sd] = await Promise.all([api.getTasks(), api.getTaskStats()]);
  const tasks = td.tasks || []; const stats = sd.stats || {};
  const content = `
    <div class="page-header"><h1>✅ My Tasks</h1><p>${stats.completed||0}/${stats.total||0} completed (${stats.completion_rate||0}%)</p></div>
    <div class="stats-grid" style="grid-template-columns:repeat(4,1fr);">
      <div class="stat-card"><div class="stat-icon" style="background:var(--success-bg);">✅</div><div class="stat-info"><div class="stat-value">${stats.completed||0}</div><div class="stat-label">Completed</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--primary-50);">🔄</div><div class="stat-info"><div class="stat-value">${stats.in_progress||0}</div><div class="stat-label">In Progress</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--grey-100);">📋</div><div class="stat-info"><div class="stat-value">${stats.pending||0}</div><div class="stat-label">Pending</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--error-bg);">⚠️</div><div class="stat-info"><div class="stat-value">${stats.delayed||0}</div><div class="stat-label">Overdue</div></div></div>
    </div>
    <div class="card">
      <div class="card-body">
        <div class="task-list">${tasks.map(t => `
          <div class="task-item">
            <div class="task-check ${t.status==='completed'?'done':t.status==='in_progress'?'inprogress':''}" onclick="toggleTask(${t.id},this,'${t.status}')">
              ${t.status==='completed'?'✓':''}
            </div>
            <div class="task-info"><div class="task-title">${t.title}</div><div class="task-meta">${t.description||''}</div></div>
            ${taskBadge(t.status)}
            <div class="task-day">Day ${t.day_number}</div>
          </div>`).join('') || '<div class="empty-state"><div class="empty-state-icon">✅</div><div class="empty-state-title">All clear!</div></div>'}
        </div>
      </div>
    </div>`;
  root.innerHTML = renderLayout(user, '/tasks', 'My Tasks', content);
});

/* ─── AI SPEAKING AVATAR ─── */
function showAvatarSummary(user, stats, day) {
  const avatarEmojis = { avatar1:'👨‍💼', avatar2:'👩‍💼', avatar3:'🧑‍💻', avatar4:'👩‍🔬', avatar5:'🧑‍🔬' };
  const av = avatarEmojis[user.avatar] || '👤';
  const text = `Hello ${user.name.split(' ')[0]}! Congratulations on reaching Day ${day} of your onboarding journey. You have completed ${stats.completed||0} tasks so far. Keep up the great work as you continue to grow your skills!`;
  
  const body = `
    <div style="text-align:center;padding:20px 10px;">
      <style>@keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }</style>
      <div style="font-size:72px;margin-bottom:16px;animation:float 3s ease-in-out infinite;">${av}</div>
      <div style="font-size:20px;font-weight:800;margin-bottom:12px;color:var(--primary);">Your ${day}-Day Summary</div>
      <div style="font-size:15px;color:var(--grey-800);line-height:1.6;background:var(--primary-50);padding:16px;border-radius:var(--r-md);position:relative;border:1px solid var(--primary);">
        <div style="position:absolute;top:-8px;left:50%;transform:translateX(-50%);width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-bottom:8px solid var(--primary);"></div>
        ${text}
      </div>
      <button class="btn btn-primary btn-lg mt-4" style="width:100%;" onclick="playAvatarAudio('${text.replace(/'/g, "\\'")}')">🔊 Play Audio Message</button>
    </div>
  `;
  openModal('🤖 AI Avatar Check-In', body);
  playAvatarAudio(text);
}

function playAvatarAudio(text) {
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.pitch = 1.1;
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  } catch(e) { console.error("TTS not supported", e); }
}
