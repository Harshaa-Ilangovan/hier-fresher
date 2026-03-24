/* ─── SHARED COMPONENT RENDERERS ─── */

/* Toast */
function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { info: 'ℹ️', success: '✅', error: '❌', warning: '⚠️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || '📢'}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(100px)'; toast.style.transition = '0.3s'; setTimeout(() => toast.remove(), 300); }, 3500);
}

/* Modal */
function openModal(title, bodyHTML, footerHTML = '') {
  let overlay = document.getElementById('global-modal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'global-modal';
    overlay.innerHTML = `<div class="modal"><div class="modal-header"><h2 class="modal-title"></h2><button class="modal-close" onclick="closeModal()">✕</button></div><div class="modal-body"></div><div class="modal-footer"></div></div>`;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
  }
  overlay.querySelector('.modal-title').textContent = title;
  overlay.querySelector('.modal-body').innerHTML = bodyHTML;
  overlay.querySelector('.modal-footer').innerHTML = footerHTML;
  requestAnimationFrame(() => overlay.classList.add('open'));
}
function closeModal() {
  const overlay = document.getElementById('global-modal');
  if (overlay) { overlay.classList.remove('open'); }
}

/* Render sidebar navigation per role */
function renderSidebar(user, activeRoute) {
  const avatarEmojis = { avatar1: '👨‍💼', avatar2: '👩‍💼', avatar3: '🧑‍💻', avatar4: '👩‍🔬', avatar5: '🧑‍🔬' };
  const avatar = avatarEmojis[user.avatar] || '👤';

  const navByRole = {
    fresher: [
      { label: 'Main', items: [
        { icon: '🏠', label: 'Dashboard', route: '/dashboard' },
        { icon: '🗺️', label: '100-Day Roadmap', route: '/roadmap' },
        { icon: '✅', label: 'My Tasks', route: '/tasks' },
        { icon: '🧠', label: 'Learning Path', route: '/learning' },
      ]},
      { label: 'Growth', items: [
        { icon: '🎥', label: 'Video Journal', route: '/videos' },
        { icon: '📝', label: 'Assessments', route: '/assessments' },
        { icon: '🌱', label: 'Skill DNA', route: '/skill-dna' },
        { icon: '🤖', label: 'Digital Twin', route: '/digital-twin' },
      ]},
      { label: 'Engage', items: [
        { icon: '💬', label: 'Mood Check-In', route: '/sentiment' },
        { icon: '📡', label: 'My Webinars', route: '/webinars' },
        { icon: '📂', label: 'Projects', route: '/projects' },
        { icon: '🎫', label: 'Support Tickets', route: '/tickets' },
        { icon: '📚', label: 'Life Science Hub', route: '/blogs' },
      ]},
    ],
    admin: [
      { label: 'Admin', items: [
        { icon: '📊', label: 'Dashboard', route: '/dashboard' },
        { icon: '👥', label: 'All Employees', route: '/employees' },
        { icon: '⚡', label: 'AI Insights', route: '/insights' },
        { icon: '🚨', label: 'Risk Alerts', route: '/alerts' },
      ]},
      { label: 'Content', items: [
        { icon: '✅', label: 'Approvals', route: '/approvals' },
        { icon: '🎫', label: 'All Tickets', route: '/tickets' },
        { icon: '📚', label: 'Life Science Hub', route: '/blogs' },
        { icon: '🏆', label: 'Leaderboard', route: '/leaderboard' },
      ]},
    ],
    mentor: [
      { label: 'Mentor', items: [
        { icon: '🏠', label: 'Dashboard', route: '/dashboard' },
        { icon: '👥', label: 'My Mentees', route: '/mentees' },
        { icon: '💬', label: 'Give Feedback', route: '/feedback' },
        { icon: '📚', label: 'Life Science Hub', route: '/blogs' },
      ]},
    ],
    buddy: [
      { label: 'Buddy', items: [
        { icon: '🏠', label: 'Dashboard', route: '/dashboard' },
        { icon: '👤', label: 'My Fresher', route: '/mentees' },
        { icon: '💬', label: 'Give Feedback', route: '/feedback' },
        { icon: '📚', label: 'Life Science Hub', route: '/blogs' },
      ]},
    ],
  };

  const navSections = navByRole[user.role] || navByRole.fresher;
  const navHTML = navSections.map(section => `
    <div class="nav-section-label">${section.label}</div>
    ${section.items.map(item => `
      <div class="nav-item ${activeRoute === item.route ? 'active' : ''}" onclick="router.navigate('${item.route}')">
        <span class="nav-item-icon">${item.icon}</span>
        <span>${item.label}</span>
      </div>
    `).join('')}
  `).join('');

  return `
    <div class="sidebar" id="sidebar">
      <div class="sidebar-logo">
        <div class="sidebar-logo-icon">
          <svg width="34" height="34" viewBox="0 0 60 60" fill="none">
            <polygon points="30,4 56,18 56,42 30,56 4,42 4,18" fill="#1565C0" opacity="0.15"/>
            <polygon points="30,10 50,21 50,39 30,50 10,39 10,21" fill="#1565C0" opacity="0.3"/>
            <polygon points="30,18 44,26 44,34 30,42 16,34 16,26" fill="#1565C0"/>
          </svg>
        </div>
        <div class="sidebar-logo-text">Agilisium<span>New Hire Onboarding</span></div>
      </div>
      <div class="sidebar-user">
        <div class="sidebar-avatar">${avatar}</div>
        <div class="sidebar-user-info">
          <div class="sidebar-user-name">${user.name}</div>
          <div class="sidebar-user-role">${user.role}</div>
        </div>
      </div>
      <nav class="sidebar-nav">${navHTML}</nav>
      <div class="sidebar-footer">
        <button class="logout-btn" onclick="logout()">🚪 Sign Out</button>
      </div>
    </div>`;
}

function renderTopbar(title, actions = '') {
  return `
    <div class="topbar">
      <button class="hamburger btn btn-outline btn-sm" onclick="toggleSidebar()" style="display:none;padding:8px;">☰</button>
      <h1 class="topbar-title">${title}</h1>
      <div class="topbar-actions">${actions}</div>
    </div>`;
}

function renderLayout(user, activeRoute, pageTitle, content, topbarActions = '') {
  return `
    ${renderSidebar(user, activeRoute)}
    <div class="main-content">
      ${renderTopbar(pageTitle, topbarActions)}
      <div class="page-content animate-fade-in">${content}</div>
    </div>`;
}

/* Progress ring SVG */
function progressRing(pct, size = 80, stroke = 7, color = '#1565C0') {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="#E3F2FD" stroke-width="${stroke}"/>
    <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
      stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
      stroke-linecap="round" transform="rotate(-90 ${size/2} ${size/2})" style="transition:stroke-dashoffset 0.8s ease"/>
    <text x="${size/2}" y="${size/2+5}" text-anchor="middle" fill="${color}" font-size="${size*0.18}px" font-weight="800" font-family="Inter">${pct}%</text>
  </svg>`;
}

/* Render task status badge */
function taskBadge(status) {
  const map = { completed: 'badge-green', in_progress: 'badge-blue', pending: 'badge-grey', delayed: 'badge-red' };
  return `<span class="badge ${map[status] || 'badge-grey'}">${status?.replace('_',' ')}</span>`;
}

/* Render risk badge */
function riskBadge(level) {
  const map = { low: 'badge-green', medium: 'badge-orange', high: 'badge-red' };
  return `<span class="badge ${map[level] || 'badge-grey'}">${level || 'unknown'}</span>`;
}

/* Render avatar selector */
function renderAvatarSelector(current = 'avatar1') {
  const avatars = [
    { id: 'avatar1', emoji: '👨‍💼' }, { id: 'avatar2', emoji: '👩‍💼' },
    { id: 'avatar3', emoji: '🧑‍💻' }, { id: 'avatar4', emoji: '👩‍🔬' },
    { id: 'avatar5', emoji: '🧑‍🔬' },
  ];
  return `<div style="display:flex;gap:12px;flex-wrap:wrap;">
    ${avatars.map(a => `
      <div onclick="selectAvatar('${a.id}')" style="width:56px;height:56px;border-radius:50%;border:3px solid ${a.id===current?'var(--primary)':'var(--grey-200)'};display:flex;align-items:center;justify-content:center;font-size:26px;cursor:pointer;transition:all 0.2s;background:${a.id===current?'var(--primary-50)':'white'}" id="avatar-option-${a.id}" title="${a.id}">
        ${a.emoji}
      </div>`).join('')}
  </div>`;
}

/* Toggle sidebar on mobile */
function toggleSidebar() {
  document.getElementById('sidebar')?.classList.toggle('open');
}

/* Logout */
function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  router.navigate('/login');
  showToast('Signed out successfully', 'info');
}

/* Format date */
function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

/* Get days since joining */
function daysSince(joiningDate) {
  if (!joiningDate) return 1;
  const diff = Date.now() - new Date(joiningDate).getTime();
  return Math.max(1, Math.floor(diff / (1000 * 60 * 60 * 24)));
}
