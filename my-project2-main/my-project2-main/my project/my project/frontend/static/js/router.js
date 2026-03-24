/* ─── ROUTER ─── */
const router = {
  routes: {},
  current: null,

  register(path, handler) {
    this.routes[path] = handler;
  },

  async navigate(path, pushState = true) {
    this.current = path;
    if (pushState) history.pushState({}, '', path);
    const root = document.getElementById('page-root');
    if (!root) return;

    // Check auth for protected routes
    const publicRoutes = ['/login', '/register'];
    const token = localStorage.getItem('token');
    if (!publicRoutes.includes(path) && !token) {
      this.navigate('/login');
      return;
    }

    const handler = this.routes[path];
    if (handler) {
      root.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:60vh;"><div class="spinner spinner-primary" style="width:36px;height:36px;border-width:3px;"></div></div>';
      try {
        await handler(root);
      } catch (e) {
        console.error('Route error:', e);
        if (e.message?.includes('401') || e.message?.includes('Token')) {
          localStorage.removeItem('token');
          this.navigate('/login');
        } else {
          root.innerHTML = `<div class="page-content"><div class="alert alert-error">⚠️ Error loading page: ${e.message}</div><button class="btn btn-primary" onclick="router.navigate('${path}')">Retry</button></div>`;
        }
      }
    } else {
      // Try to match dynamic route
      const matched = this._matchDynamic(path);
      if (matched) {
        root.innerHTML = '';
        await matched.handler(root, matched.params);
      } else {
        root.innerHTML = `<div class="page-content"><div class="empty-state"><div class="empty-state-icon">🔍</div><div class="empty-state-title">Page not found</div><button class="btn btn-primary mt-4" onclick="router.navigate('/dashboard')">Go Home</button></div></div>`;
      }
    }
  },

  _matchDynamic(path) {
    for (const [pattern, handler] of Object.entries(this.routes)) {
      if (pattern.includes(':')) {
        const parts = pattern.split('/');
        const pathParts = path.split('/');
        if (parts.length !== pathParts.length) continue;
        const params = {};
        let match = true;
        for (let i = 0; i < parts.length; i++) {
          if (parts[i].startsWith(':')) {
            params[parts[i].slice(1)] = pathParts[i];
          } else if (parts[i] !== pathParts[i]) {
            match = false; break;
          }
        }
        if (match) return { handler, params };
      }
    }
    return null;
  },

  init() {
    window.addEventListener('popstate', () => this.navigate(location.pathname, false));
  }
};
