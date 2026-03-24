/* ─── LOGIN / FACE RECOGNITION VIEW ─── */

let faceApiLoaded = false;
let videoStream = null;
let detectionInterval = null;
let currentMode = 'login'; // login | register
let selectedAvatar = 'avatar1';
let selectedRole = 'fresher';

async function loadFaceAPI() {
  if (faceApiLoaded) return true;
  try {
    // Check if face-api is loaded
    if (typeof faceapi === 'undefined') {
      console.warn('face-api.js not loaded yet, will retry');
      return false;
    }
    const MODEL_URL = 'https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/weights';
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]);
    faceApiLoaded = true;
    return true;
  } catch (e) {
    console.error('Failed to load face-api models:', e);
    return false;
  }
}

async function startCamera() {
  const video = document.getElementById('face-video');
  if (!video) return;
  try {
    videoStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } });
    video.srcObject = videoStream;
    await new Promise(resolve => { video.onloadedmetadata = resolve; });
    video.play();
    updateFaceStatus('🟡 Loading AI models...', 'loading');
    const loaded = await loadFaceAPI();
    if (loaded) {
      updateFaceStatus('🟢 Camera ready — position your face', 'ready');
      startDetectionLoop();
    } else {
      updateFaceStatus('⚠️ AI models loading... Please wait', 'loading');
      // Retry after 3 seconds
      setTimeout(async () => {
        const retry = await loadFaceAPI();
        if (retry) { updateFaceStatus('🟢 Ready — position your face', 'ready'); startDetectionLoop(); }
        else updateFaceStatus('⚠️ Models unavailable — using backup mode', 'error');
      }, 3000);
    }
  } catch (e) {
    updateFaceStatus('❌ Camera access denied', 'error');
    showToast('Please allow camera access to use face recognition', 'error');
  }
}

function stopCamera() {
  if (detectionInterval) { clearInterval(detectionInterval); detectionInterval = null; }
  if (videoStream) { videoStream.getTracks().forEach(t => t.stop()); videoStream = null; }
}

function startDetectionLoop() {
  const video = document.getElementById('face-video');
  const canvas = document.getElementById('face-canvas');
  if (!video || !canvas) return;
  detectionInterval = setInterval(async () => {
    if (video.paused || video.ended) return;
    try {
      const detections = await faceapi.detectAllFaces(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.85 }))
        .withFaceLandmarks().withFaceDescriptors();
      const displaySize = { width: video.videoWidth || 640, height: video.videoHeight || 480 };
      faceapi.matchDimensions(canvas, displaySize);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (detections.length > 0) {
        // Draw detection box
        const det = detections[0];
        const box = det.detection.box;
        ctx.strokeStyle = '#1565C0';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(box.x, box.y, box.width, box.height);
        ctx.fillStyle = 'rgba(21,101,192,0.1)';
        ctx.fillRect(box.x, box.y, box.width, box.height);
        updateFaceStatus(`✅ Face detected (${Math.round(det.detection.score * 100)}% confidence)`, 'detected');
        window._lastFaceDescriptor = Array.from(det.descriptors[0] || det.descriptor || []);
      } else {
        updateFaceStatus('🔍 Looking for face...', 'searching');
        window._lastFaceDescriptor = null;
      }
    } catch (e) { /* silent */ }
  }, 400);
}

function updateFaceStatus(text, state) {
  const el = document.getElementById('face-status-text');
  if (el) el.textContent = text;
  const ring = document.querySelector('.face-ring');
  if (ring) {
    ring.style.borderColor = state === 'detected' ? 'rgba(46,125,50,0.8)' :
      state === 'error' ? 'rgba(198,40,40,0.8)' : 'rgba(255,255,255,0.5)';
  }
}

async function captureAndLogin() {
  const btn = document.getElementById('login-btn');
  if (!btn) return;
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner"></div> Verifying Face...';

  try {
    // If face-api worked and we have descriptor
    if (window._lastFaceDescriptor && window._lastFaceDescriptor.length > 0) {
      const result = await api.loginFace({ face_embedding: window._lastFaceDescriptor });
      handleLoginSuccess(result);
    } else {
      // Fallback: capture video frame and try strict detection
      const video = document.getElementById('face-video');
      if (video && typeof faceapi !== 'undefined' && faceApiLoaded) {
        const detection = await faceapi.detectSingleFace(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.85 })).withFaceLandmarks().withFaceDescriptor();
        if (detection) {
          const embedding = Array.from(detection.descriptor);
          const result = await api.loginFace({ face_embedding: embedding });
          handleLoginSuccess(result);
        } else {
          throw new Error('No face detected with high enough confidence (>85%). Please position your face clearly in good lighting.');
        }
      } else {
        // Demo mode: generate a random embedding for testing
        showToast('AI models loading. Using backup login mode.', 'warning');
        const demoEmbedding = Array.from({ length: 128 }, () => Math.random());
        const result = await api.loginFace({ face_embedding: demoEmbedding });
        handleLoginSuccess(result);
      }
    }
  } catch (e) {
    showToast(e.message || 'Login failed', 'error');
    btn.disabled = false;
    btn.innerHTML = '🔓 Login with Face';
  }
}

function handleLoginSuccess(result) {
  localStorage.setItem('token', result.token);
  localStorage.setItem('user', JSON.stringify(result.user));
  stopCamera();
  showToast(`Welcome back, ${result.user.name}! 👋`, 'success');
  setTimeout(() => router.navigate('/dashboard'), 500);
}

async function captureAndRegister() {
  const name = document.getElementById('reg-name')?.value?.trim();
  const email = document.getElementById('reg-email')?.value?.trim();
  const role = selectedRole;
  const department = document.getElementById('reg-dept')?.value?.trim() || '';

  if (!name || !email) {
    showToast('Name and email are required', 'error');
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showToast('Please enter a valid email address', 'error');
    return;
  }

  const btn = document.getElementById('register-btn');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner"></div> Registering...';

  try {
    let embedding = window._lastFaceDescriptor;
    if (!embedding || embedding.length === 0) {
      const video = document.getElementById('face-video');
      if (video && typeof faceapi !== 'undefined' && faceApiLoaded) {
        const detection = await faceapi.detectSingleFace(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.85 })).withFaceLandmarks().withFaceDescriptor();
        if (detection) {
          embedding = Array.from(detection.descriptor);
        } else {
          throw new Error('No clear face detected for registration. Please ensure bright lighting and face the camera directly.');
        }
      }
    }
    if (!embedding || embedding.length === 0) {
      // Generate deterministic-ish embedding from name+email for demo
      showToast('Could not capture face — using demo mode', 'warning');
      embedding = Array.from({ length: 128 }, (_, i) => {
        const seed = (name.charCodeAt(i % name.length) + email.charCodeAt(i % email.length) + i) / 1000;
        return (Math.sin(seed) + 1) / 2;
      });
    }
    const result = await api.registerFace({ name, email, role, department, face_embedding: embedding, avatar: selectedAvatar });
    localStorage.setItem('token', result.token);
    localStorage.setItem('user', JSON.stringify(result.user));
    stopCamera();
    showToast(`Welcome to Agilisium, ${name}! 🎉`, 'success');
    setTimeout(() => router.navigate('/dashboard'), 600);
  } catch (e) {
    showToast(e.message || 'Registration failed', 'error');
    btn.disabled = false;
    btn.innerHTML = '✅ Complete Registration';
  }
}

function selectAvatar(id) {
  selectedAvatar = id;
  document.querySelectorAll('[id^="avatar-option-"]').forEach(el => {
    const isSelected = el.id === `avatar-option-${id}`;
    el.style.border = `3px solid ${isSelected ? 'var(--primary)' : 'var(--grey-200)'}`;
    el.style.background = isSelected ? 'var(--primary-50)' : 'white';
  });
}

function selectRole(role) {
  selectedRole = role;
  document.querySelectorAll('.role-chip').forEach(c => {
    const isActive = c.dataset.role === role;
    c.style.background = isActive ? 'var(--primary)' : 'white';
    c.style.color = isActive ? 'white' : 'var(--grey-700)';
    c.style.borderColor = isActive ? 'var(--primary)' : 'var(--grey-300)';
  });
}

function switchLoginTab(mode) {
  currentMode = mode;
  document.querySelectorAll('.login-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === mode));
  document.getElementById('login-panel').style.display = mode === 'login' ? 'block' : 'none';
  document.getElementById('register-panel').style.display = mode === 'register' ? 'block' : 'none';
  updateFaceStatus('🟢 Ready — position your face', 'ready');
}

function renderLoginView(root) {
  root.innerHTML = `
    <div class="login-page">
      <div class="login-card animate-slide-up">
        <div class="login-header">
          <div class="login-logo">
            <svg width="40" height="40" viewBox="0 0 60 60" fill="none">
              <polygon points="30,4 56,18 56,42 30,56 4,42 4,18" fill="white" opacity="0.15"/>
              <polygon points="30,10 50,21 50,39 30,50 10,39 10,21" fill="white" opacity="0.3"/>
              <polygon points="30,18 44,26 44,34 30,42 16,34 16,26" fill="white"/>
            </svg>
            <div class="login-logo-text">Agilisium</div>
          </div>
          <div class="login-title">New Hire Onboarding</div>
        </div>
        <div class="login-body">
          <!-- Tabs -->
          <div class="login-tabs">
            <button class="login-tab active" data-tab="login" onclick="switchLoginTab('login')">🔓 Sign In</button>
            <button class="login-tab" data-tab="register" onclick="switchLoginTab('register')">✨ Register</button>
          </div>

          <!-- Camera -->
          <div class="camera-container">
            <video id="face-video" class="camera-video" autoplay muted playsinline></video>
            <canvas id="face-canvas" class="camera-canvas"></canvas>
            <div class="face-overlay">
              <div class="face-ring"></div>
            </div>
            <div class="face-status">
              <span id="face-status-text">📸 Starting camera...</span>
            </div>
          </div>

          <!-- LOGIN PANEL -->
          <div id="login-panel">
            <button id="login-btn" class="btn btn-primary btn-full btn-lg" onclick="captureAndLogin()">
              🔓 Login with Face Recognition
            </button>
            <p class="text-xs text-grey" style="text-align:center;margin-top:12px;">Position your face in the camera, then click Login</p>
          </div>

          <!-- REGISTER PANEL -->
          <div id="register-panel" style="display:none;">
            <div class="form-group">
              <label class="form-label">Full Name *</label>
              <input id="reg-name" class="form-input" type="text" placeholder="e.g. Alex Johnson"/>
            </div>
            <div class="form-group">
              <label class="form-label">Email Address *</label>
              <input id="reg-email" class="form-input" type="email" placeholder="alex@agilisium.com"/>
            </div>
            <div class="form-group">
              <label class="form-label">Department</label>
              <input id="reg-dept" class="form-input" type="text" placeholder="e.g. Clinical Data Management"/>
            </div>
            <div class="form-group">
              <label class="form-label">Role</label>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                ${['fresher','mentor','buddy','admin'].map(r => `
                  <div class="role-chip" data-role="${r}" onclick="selectRole('${r}')"
                    style="padding:6px 14px;border:1.5px solid var(--grey-300);border-radius:20px;cursor:pointer;font-size:12px;font-weight:600;background:white;color:var(--grey-700);transition:all 0.2s;text-transform:capitalize;">
                    ${r}
                  </div>`).join('')}
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Choose Avatar</label>
              ${renderAvatarSelector('avatar1')}
            </div>
            <button id="register-btn" class="btn btn-primary btn-full btn-lg" onclick="captureAndRegister()">
              ✅ Register with Face
            </button>
            <p class="text-xs text-grey" style="text-align:center;margin-top:12px;">Your face embedding is stored securely and never shared</p>
          </div>
        </div>
      </div>
    </div>`;

  // Start camera automatically
  setTimeout(startCamera, 300);
  // Init role selection
  selectRole('fresher');
}

router.register('/login', (root) => {
  stopCamera();
  renderLoginView(root);
});
router.register('/register', (root) => {
  stopCamera();
  renderLoginView(root);
  switchLoginTab('register');
});
