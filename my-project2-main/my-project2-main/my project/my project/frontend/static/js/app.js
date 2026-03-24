/* ─── MAIN APP ENTRY POINT ─── */

async function initApp() {
  router.init();

  // Animate loading screen
  const loadingScreen = document.getElementById('loading-screen');
  const pageRoot = document.getElementById('page-root');

  await new Promise(resolve => setTimeout(resolve, 1800));

  loadingScreen.classList.add('hidden');
  pageRoot.style.display = 'block';

  // Route to initial page
  const token = localStorage.getItem('token');
  const path = location.pathname;
  const publicPaths = ['/login', '/register'];

  if (!token && !publicPaths.includes(path)) {
    router.navigate('/login', false);
  } else if (token && publicPaths.includes(path)) {
    // Verify token still valid
    try {
      const me = await api.getMe();
      localStorage.setItem('user', JSON.stringify(me.user));
      router.navigate('/dashboard', false);
    } catch {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      router.navigate('/login', false);
    }
  } else {
    // Navigate to current path
    if (token) {
      try {
        const me = await api.getMe();
        localStorage.setItem('user', JSON.stringify(me.user));
      } catch {
        localStorage.removeItem('token');
        router.navigate('/login', false);
        return;
      }
    }
    const currentPath = path === '/' ? (token ? '/dashboard' : '/login') : path;
    router.navigate(currentPath, false);
  }
}

// Avatar selector helper (called from login view)
function selectAvatar(id) {
  selectedAvatar = id;
  document.querySelectorAll('[id^="avatar-option-"]').forEach(el => {
    const isSelected = el.id === `avatar-option-${id}`;
    el.style.border = `3px solid ${isSelected ? 'var(--primary)' : 'var(--grey-200)'}`;
    el.style.background = isSelected ? 'var(--primary-50)' : 'white';
  });
}

// Mobile sidebar
window.addEventListener('resize', () => {
  if (window.innerWidth > 768) {
    document.getElementById('sidebar')?.classList.remove('open');
  }
  const hamburger = document.querySelector('.hamburger');
  if (hamburger) hamburger.style.display = window.innerWidth <= 768 ? 'flex' : 'none';
});

// Keyboard shortcut: Escape closes modal
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

// Start app
initApp();
