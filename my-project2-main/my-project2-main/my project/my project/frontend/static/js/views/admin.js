/* ─── ADMIN DASHBOARD ─── */
async function renderAdminDashboard(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [insightsData, alertsData, usersData] = await Promise.all([
    api.getAdminInsights(), api.getActivityAlerts(), api.getUsers('fresher')
  ]);
  const ins = insightsData.summary || {};
  const alerts = alertsData.alerts || [];
  const users = usersData.users || [];
  const riskDist = insightsData.risk_distribution || {};
  const sentDist = insightsData.sentiment_distribution || {};

  const alertsHTML = alerts.slice(0,5).map(a => `
    <div style="display:flex;align-items:flex-start;gap:10px;padding:12px;border-radius:var(--r-sm);background:var(--error-bg);margin-bottom:8px;">
      <span>⚠️</span>
      <div>
        <div style="font-size:13px;font-weight:600;">${a.user?.name}</div>
        <div style="font-size:11px;color:var(--error);">${a.alerts.map(al=>al.message).join(' · ')}</div>
      </div>
    </div>`).join('') || '<div class="empty-state"><div class="empty-state-icon">✅</div><div>No alerts</div></div>';

  const usersHTML = users.slice(0,8).map(u => `
    <tr>
      <td><strong>${u.name}</strong></td>
      <td>${u.department||'—'}</td>
      <td>${riskBadge(u.risk_score)}</td>
      <td>${u.rank_badge||'newcomer'}</td>
      <td><button class="btn btn-secondary btn-sm" onclick="viewEmployee(${u.id})">View</button></td>
    </tr>`).join('');

  const content = `
    <div class="page-header"><h1>📊 Admin Dashboard</h1><p>Complete visibility over your onboarding cohort</p></div>
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-icon" style="background:var(--primary-50);">👥</div><div class="stat-info"><div class="stat-value">${ins.total_freshers||0}</div><div class="stat-label">Total Freshers</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--success-bg);">✅</div><div class="stat-info"><div class="stat-value">${ins.completion_rate||0}%</div><div class="stat-label">Task Completion</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--error-bg);">🚨</div><div class="stat-info"><div class="stat-value">${riskDist.high||0}</div><div class="stat-label">High Risk</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--warning-bg);">🎥</div><div class="stat-info"><div class="stat-value">${ins.total_videos||0}</div><div class="stat-label">Video Journals</div></div></div>
    </div>
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><div class="card-title">⚠️ Alerts (${alerts.length})</div><button class="btn btn-secondary btn-sm" onclick="router.navigate('/alerts')">All Alerts</button></div>
        <div class="card-body">${alertsHTML}</div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">📊 Risk Distribution</div></div>
        <div class="card-body">
          ${['low','medium','high'].map(r => {
            const pct = ins.total_freshers ? Math.round(((riskDist[r]||0)/ins.total_freshers)*100) : 0;
            return `<div style="margin-bottom:12px;"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;"><span style="text-transform:capitalize;font-weight:600;">${r} risk</span><span>${riskDist[r]||0} (${pct}%)</span></div>
            <div class="progress-bar"><div class="progress-fill ${r==='high'?'error':r==='medium'?'warning':'success'}" style="width:${pct}%"></div></div></div>`;
          }).join('')}
          <div style="margin-top:16px;"><div style="font-size:12px;font-weight:700;margin-bottom:8px;">SENTIMENT</div>
          ${['positive','neutral','negative'].map(s => {
            const total = Object.values(sentDist).reduce((a,b)=>a+b,0);
            const pct = total ? Math.round(((sentDist[s]||0)/total)*100) : 0;
            const emoji = s==='positive'?'😊':s==='negative'?'😔':'😐';
            return `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:13px;">${emoji} <span style="flex:1;">${s}</span><strong>${sentDist[s]||0}</strong></div>`;
          }).join('')}
          </div>
        </div>
      </div>
    </div>
    <div class="card mt-4">
      <div class="card-header"><div class="card-title">👥 Fresher Cohort</div><button class="btn btn-secondary btn-sm" onclick="router.navigate('/employees')">View All</button></div>
      <div class="table-wrap">
        <table><thead><tr><th>Name</th><th>Department</th><th>Risk</th><th>Badge</th><th></th></tr></thead>
        <tbody>${usersHTML}</tbody>
        </table>
      </div>
    </div>`;

  root.innerHTML = renderLayout(user, '/dashboard', 'Admin Dashboard', content, `
    <button class="btn btn-primary btn-sm" onclick="router.navigate('/approvals')">📋 Approvals</button>
    <button class="btn btn-outline btn-sm" onclick="router.navigate('/employees')">👥 Employees</button>`);
}

function viewEmployee(id) {
  router.navigate(`/employees/${id}`);
}

/* ─── EMPLOYEES VIEW ─── */
async function renderEmployeesView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getUsers();
  const users = data.users || [];
  const freshers = users.filter(u => u.role === 'fresher');

  const content = `
    <div class="page-header"><h1>👥 All Employees</h1><p>${freshers.length} freshers in current cohort</p></div>
    <div class="card">
      <div class="card-header">
        <div class="card-title">Fresher Cohort</div>
        <input type="text" class="form-input" id="emp-search" placeholder="Search by name..." style="width:220px;" oninput="filterEmps(this.value)"/>
      </div>
      <div class="table-wrap">
        <table id="emp-table">
          <thead><tr><th>Name</th><th>Email</th><th>Department</th><th>Risk</th><th>Badge</th><th>Actions</th></tr></thead>
          <tbody>
            ${freshers.map(u => `
              <tr class="emp-row" data-name="${u.name?.toLowerCase()}">
                <td><strong>${u.name}</strong></td>
                <td style="font-size:12px;color:var(--grey-500);">${u.email}</td>
                <td>${u.department||'—'}</td>
                <td>${riskBadge(u.risk_score)}</td>
                <td><span class="badge badge-blue">${u.rank_badge||'newcomer'}</span></td>
                <td>
                  <button class="btn btn-secondary btn-sm" onclick="router.navigate('/employees/${u.id}')">View</button>
                  <button class="btn btn-outline btn-sm" onclick="checkRisk(${u.id})">Risk Check</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;

  root.innerHTML = renderLayout(user, '/employees', 'Employees', content);
}

function filterEmps(q) {
  document.querySelectorAll('.emp-row').forEach(r => {
    r.style.display = r.dataset.name?.includes(q.toLowerCase()) ? '' : 'none';
  });
}

async function checkRisk(userId) {
  try {
    const data = await api.getRisk(userId);
    const r = data.risk || {};
    openModal(`Risk Analysis`, `
      <div class="ai-insight-card"><div class="ai-badge">🤖 AI</div>
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;">
          ${riskBadge(r.risk_level)} <span style="font-size:28px;font-weight:800;">${r.risk_score}/100</span>
        </div>
        <div style="font-size:13px;font-weight:600;margin-bottom:8px;">Risk Factors:</div>
        ${(r.risk_factors||[]).map(f => `<div style="font-size:13px;padding:4px 0;">⚠️ ${f}</div>`).join('')}
        <div style="font-size:13px;font-weight:600;margin-top:12px;margin-bottom:8px;">Recommendations:</div>
        ${(r.recommendations||[]).map(rec => `<div style="font-size:13px;padding:4px 0;">✅ ${rec}</div>`).join('')}
        <div style="margin-top:12px;border-top:1px solid var(--grey-100);padding-top:12px;font-size:13px;color:var(--grey-600);">${r.predicted_outcome||''}</div>
      </div>`, `<button class="btn btn-primary" onclick="closeModal()">Close</button>`);
  } catch(e) { showToast(e.message, 'error'); }
}

/* ─── APPROVALS VIEW ─── */
async function renderApprovalsView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [webinarsData, ticketsData] = await Promise.all([api.getWebinars(), api.getTickets()]);
  const webinars = (webinarsData.webinars || []).filter(w => w.status === 'pending');
  const tickets = (ticketsData.tickets || []).filter(t => t.status === 'open');

  const webinarHTML = webinars.map(w => `
    <div style="padding:16px;border:1px solid var(--grey-200);border-radius:var(--r-md);margin-bottom:10px;">
      <div style="font-size:14px;font-weight:700;">${w.title}</div>
      <div style="font-size:12px;color:var(--grey-500);margin:4px 0 8px;">${w.description?.slice(0,120)}...</div>
      <div style="display:flex;gap:8px;align-items:center;">
        <span class="badge badge-orange">Plagiarism: ${Math.round((w.plagiarism_score||0)*100)}%</span>
        <button class="btn btn-success btn-sm" onclick="approveWebinar(${w.id},'approved')">✅ Approve</button>
        <button class="btn btn-danger btn-sm" onclick="approveWebinar(${w.id},'rejected')">❌ Reject</button>
      </div>
    </div>`).join('') || '<div class="empty-state"><div class="empty-state-icon">📡</div><div>No pending webinars</div></div>';

  const ticketHTML = tickets.slice(0,5).map(t => `
    <div style="padding:14px;border:1px solid var(--grey-200);border-radius:var(--r-md);margin-bottom:8px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span style="font-size:14px;font-weight:700;">${t.title}</span>
        <span style="font-size:11px;color:var(--grey-400);">${t.user_name||''}</span>
      </div>
      <div style="font-size:12px;color:var(--grey-600);margin-bottom:8px;">${t.description}</div>
      <button class="btn btn-primary btn-sm" onclick="respondToTicket(${t.id})">💬 Respond</button>
    </div>`).join('') || '<div class="empty-state"><div class="empty-state-icon">🎫</div><div>No open tickets</div></div>';

  const content = `
    <div class="page-header"><h1>✅ Approvals</h1><p>${webinars.length} pending webinars, ${tickets.length} open tickets</p></div>
    <div class="grid-2">
      <div class="card"><div class="card-header"><div class="card-title">📡 Pending Webinars (${webinars.length})</div></div><div class="card-body">${webinarHTML}</div></div>
      <div class="card"><div class="card-header"><div class="card-title">🎫 Open Tickets (${tickets.length})</div></div><div class="card-body">${ticketHTML}</div></div>
    </div>`;

  root.innerHTML = renderLayout(user, '/approvals', 'Approvals', content);
}

async function approveWebinar(id, status) {
  openModal('Add Note', `<div class="form-group"><label class="form-label">Admin Note (optional)</label><textarea id="admin-note" class="form-textarea" rows="3" placeholder="Feedback to the employee..."></textarea></div>`,
    `<button class="btn btn-primary" onclick="confirmApprove(${id},'${status}')">Confirm ${status}</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button>`);
}
async function confirmApprove(id, status) {
  const note = document.getElementById('admin-note')?.value || '';
  await api.approveWebinar(id, { status, note });
  closeModal(); showToast(`Webinar ${status}`, 'success'); router.navigate('/approvals');
}

function respondToTicket(id) {
  openModal('Respond to Ticket', `
    <div class="form-group"><label class="form-label">Response</label><textarea id="ticket-response" class="form-textarea" rows="4" placeholder="Your response..."></textarea></div>
    <div class="form-group"><label class="form-label">Status</label>
      <select id="ticket-status" class="form-select"><option value="in_progress">In Progress</option><option value="resolved">Resolved</option></select>
    </div>`,
    `<button class="btn btn-primary" onclick="submitTicketResponse(${id})">Send Response</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button>`);
}
async function submitTicketResponse(id) {
  const response = document.getElementById('ticket-response')?.value;
  const status = document.getElementById('ticket-status')?.value;
  if (!response) { showToast('Response is required', 'warning'); return; }
  await api.respondTicket(id, { response, status });
  closeModal(); showToast('Response sent', 'success'); router.navigate('/approvals');
}

/* ─── Admin Insights ─── */
async function renderInsightsView(root) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [insData, alertsData] = await Promise.all([api.getAdminInsights(), api.getActivityAlerts()]);
  const ins = insData.summary || {};
  const atRisk = insData.at_risk_users || [];
  const alerts = alertsData.alerts || [];

  const content = `
    <div class="page-header"><h1>⚡ AI Intelligence Center</h1><p>Predictive analytics, risk scoring, and behavioral insights</p></div>
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-icon" style="background:var(--primary-50);">📊</div><div class="stat-info"><div class="stat-value">${ins.completion_rate||0}%</div><div class="stat-label">Avg Completion Rate</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--error-bg);">🚨</div><div class="stat-info"><div class="stat-value">${(insData.risk_distribution?.high||0)+(insData.risk_distribution?.medium||0)}</div><div class="stat-label">Users Needing Attention</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--warning-bg);">⚠️</div><div class="stat-info"><div class="stat-value">${alerts.length}</div><div class="stat-label">Active Alerts</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:var(--success-bg);">🎥</div><div class="stat-info"><div class="stat-value">${ins.total_videos||0}</div><div class="stat-label">Video Journals</div></div></div>
    </div>
    <div class="card mt-4">
      <div class="card-header"><div class="card-title">🚨 At-Risk Employees</div></div>
      <div class="table-wrap">
        <table><thead><tr><th>Name</th><th>Risk Level</th><th>Department</th><th>Action</th></tr></thead>
        <tbody>${atRisk.map(u => `<tr><td><strong>${u.name}</strong></td><td>${riskBadge(u.risk_score)}</td><td>${u.department||'—'}</td><td><button class="btn btn-secondary btn-sm" onclick="checkRisk(${u.id})">Analyze</button></td></tr>`).join('') || '<tr><td colspan="4" style="text-align:center;padding:24px;">No at-risk employees 🎉</td></tr>'}</tbody>
        </table>
      </div>
    </div>
    <div class="card mt-4">
      <div class="card-header"><div class="card-title">📋 Activity Alerts</div></div>
      <div class="card-body">${alerts.map(a => `
        <div style="padding:12px;border:1px solid var(--error-bg);border-radius:var(--r-sm);background:var(--error-bg);margin-bottom:8px;">
          <div style="font-size:13px;font-weight:700;">${a.user?.name}</div>
          ${a.alerts.map(al => `<div style="font-size:12px;color:var(--error);margin-top:2px;">• ${al.message}</div>`).join('')}
        </div>`).join('') || '<div class="empty-state"><div class="empty-state-icon">🎉</div><div>All clear — no alerts!</div></div>'}
      </div>
    </div>`;

  root.innerHTML = renderLayout(user, '/insights', 'AI Intelligence Center', content);
}

/* Register Admin Routes */
router.register('/employees', (root) => renderEmployeesView(root));
router.register('/approvals', (root) => renderApprovalsView(root));
router.register('/insights', (root) => renderInsightsView(root));
router.register('/alerts', (root) => renderInsightsView(root));
router.register('/leaderboard', async (root) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const data = await api.getLeaderboard();
  const board = data.leaderboard || [];
  const content = `
    <div class="page-header"><h1>🏆 Leaderboard</h1></div>
    <div class="table-wrap">
      <table><thead><tr><th>#</th><th>Name</th><th>Tasks</th><th>Avg Score</th><th>Badge</th></tr></thead>
      <tbody>${board.map(e => `<tr><td><strong>#${e.rank}</strong></td><td>${e.user?.name}</td><td>${e.tasks_completed}</td><td>${e.avg_assessment_score}%</td><td><span class="badge badge-blue">${e.rank_badge}</span></td></tr>`).join('')}</tbody>
      </table>
    </div>`;
  root.innerHTML = renderLayout(user, '/leaderboard', 'Leaderboard', content);
});
