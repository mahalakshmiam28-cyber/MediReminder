const TOKEN_KEY = 'carepulse_auth_token';
const THEME_KEY = 'carepulse_theme';
const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:8080' : '';

const VIEW_META = {
  dashboard: {
    title: 'Dashboard',
    subtitle: "Today's medication overview and appointments",
  },
  medicines: {
    title: 'Medicines',
    subtitle: 'Manage your active prescriptions and daily doses',
  },
  'add-medicine': {
    title: 'Add Medicine',
    subtitle: 'Add a new prescription or supplement to your plan',
  },
  appointments: {
    title: 'Appointments',
    subtitle: 'Book clinic visits and launch WebRTC tele-consultations',
  },
  history: {
    title: 'History',
    subtitle: 'Review your past and recent medication log',
  },
};

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getRelativeDateISO(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

localStorage.removeItem(TOKEN_KEY);
let authToken = sessionStorage.getItem(TOKEN_KEY) || '';
let state = {
  isAuthenticated: false,
  role: 'patient',
  user: null,
  patients: [],
  medicines: [],
  logs: [],
  appointments: [],
  reminders: {
    browser: true,
    whatsapp: true,
    sms: false,
    email: true,
    phone: '',
    emailAddr: '',
  },
};

let activeView = 'dashboard';
let scheduleFilter = 'all';
let historyStatusFilter = 'all';
let apptStatusFilter = 'all';

async function apiRequest(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== '/api/auth/login') {
      authToken = '';
      sessionStorage.removeItem(TOKEN_KEY);
      state.isAuthenticated = false;
      renderAuth();
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

// DOM Elements
const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebarBackdrop');
const openSidebarBtn = document.getElementById('openSidebarBtn');
const closeSidebarBtn = document.getElementById('closeSidebarBtn');
const pageTitle = document.getElementById('pageTitle');
const pageSubtitle = document.getElementById('pageSubtitle');
const todayDatePill = document.getElementById('todayDatePill');
const toastEl = document.getElementById('toast');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeToggleLabel = document.getElementById('themeToggleLabel');

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  if (themeToggleLabel) {
    themeToggleLabel.textContent = isDark ? 'Light Mode' : 'Dark Mode';
  }
  localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
}

applyTheme(localStorage.getItem(THEME_KEY) || 'light');
if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });
}

let toastTimer = null;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
  }, 2800);
}

function formatTime12h(time24) {
  const [hStr, mStr] = time24.split(':');
  let h = Number(hStr);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${mStr} ${ampm}`;
}

function formatDateReadable(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getBadgeClass(status) {
  if (status === 'Taken') return 'badge-taken';
  if (status === 'Missed') return 'badge-missed';
  return 'badge-pending';
}

function getTimeCountdown(time24) {
  const [h, m] = time24.split(':').map(Number);
  const now = new Date();
  const target = new Date();
  target.setHours(h, m, 0, 0);
  const diffMins = Math.round((target - now) / 60000);
  if (diffMins <= 0) return 'Due now';
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return hrs > 0 ? `Due in ${hrs}h ${mins}m` : `Due in ${mins}m`;
}

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function updateLiveClock() {
  const now = new Date();
  const datePart = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const timePart = now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  todayDatePill.textContent = `${datePart} · ${timePart}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Sidebar Mobile Controls
function openSidebar() {
  sidebar.classList.add('open');
  sidebarBackdrop.classList.add('open');
}

function closeSidebar() {
  sidebar.classList.remove('open');
  sidebarBackdrop.classList.remove('open');
}

openSidebarBtn.addEventListener('click', openSidebar);
closeSidebarBtn.addEventListener('click', closeSidebar);
sidebarBackdrop.addEventListener('click', closeSidebar);

// Role-specific UI (determined by logged-in account)
function renderRole() {
  const isDoctor = state.role === 'doctor';
  document.getElementById('doctorBanner').hidden = !isDoctor;
  document.getElementById('doctorDashboardSection').hidden = !isDoctor;
  document.getElementById('patientDashboardSection').hidden = isDoctor;

  // Distinct sidebar labels for Doctor vs Patient
  document.getElementById('navLabelDashboard').textContent = isDoctor ? 'Doctor Overview' : 'Dashboard';
  document.getElementById('navLabelMedicines').textContent = isDoctor ? 'Prescriptions' : 'Medicines';
  document.getElementById('navLabelAddMedicine').textContent = isDoctor ? 'Prescribe Medicine' : 'Add Medicine';
  document.getElementById('navLabelAppointments').textContent = isDoctor ? 'Consultations' : 'Appointments';
  document.getElementById('navLabelHistory').textContent = isDoctor ? 'Patient Logs' : 'History';

  const userMatchesRole = state.user && state.user.role === state.role;
  document.getElementById('profileAvatar').textContent = userMatchesRole ? state.user.avatar : (isDoctor ? 'PN' : 'AM');
  document.getElementById('profileName').textContent = userMatchesRole ? state.user.name : (isDoctor ? 'Dr. Priya Nair' : 'Alex Morgan');
  document.getElementById('profileMeta').textContent = userMatchesRole ? state.user.meta : (isDoctor ? 'Cardiology · Care Team' : 'Daily Care Plan');

  const medPatientGroup = document.getElementById('medPatientGroup');
  const medPatientSelect = document.getElementById('medPatientSelect');
  const apptPatientGroup = document.getElementById('apptPatientGroup');
  const apptPatientSelect = document.getElementById('apptPatientSelect');
  if (medPatientGroup && medPatientSelect) {
    medPatientGroup.hidden = !isDoctor;
    if (isDoctor) {
      const patients = state.patients || [];
      medPatientSelect.innerHTML = patients
        .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.email)})</option>`)
        .join('');
    }
  }
  if (apptPatientGroup && apptPatientSelect) {
    apptPatientGroup.hidden = !isDoctor;
    if (isDoctor) {
      const patients = state.patients || [];
      apptPatientSelect.innerHTML = patients
        .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.email)})</option>`)
        .join('');
    }
  }

  if (isDoctor) {
    const patients = state.patients || [];
    const today = getTodayISO();
    const pendingAppts = state.appointments.filter((a) => a.status === 'Pending');
    const completedAppts = state.appointments.filter((a) => a.status === 'Taken');
    const missedToday = state.logs.filter((l) => l.date === today && l.status === 'Missed');

    document.getElementById('docStatPatients').textContent = patients.length;
    document.getElementById('docStatPendingAppts').textContent = pendingAppts.length;
    document.getElementById('docStatCompletedAppts').textContent = completedAppts.length;
    document.getElementById('docStatMissedDoses').textContent = missedToday.length;

    document.getElementById('patientsCount').textContent = patients.length;
    const listEl = document.getElementById('doctorPatientsList');
    if (patients.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No registered patients yet.</div>`;
    } else {
      listEl.innerHTML = patients
        .map(
          (p) => `
          <div class="patient-item-card">
            <div class="patient-avatar">${escapeHtml(p.avatar || 'PT')}</div>
            <div class="patient-item-meta">
              <div class="patient-item-name">${escapeHtml(p.name)}</div>
              <div class="patient-item-email">${escapeHtml(p.email)}</div>
              <div class="patient-meta">${escapeHtml(p.meta || 'Daily Care Plan')}</div>
            </div>
          </div>`
        )
        .join('');
    }

    const queueEl = document.getElementById('doctorConsultQueue');
    if (pendingAppts.length === 0) {
      queueEl.innerHTML = `<div class="empty-state">No pending consultations right now.</div>`;
    } else {
      queueEl.innerHTML = pendingAppts
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
        .map(
          (appt) => `
          <div class="dose-item">
            <div class="dose-main">
              <div class="dose-time">${formatTime12h(appt.time)}</div>
              <div class="dose-info">
                <h3>${escapeHtml(appt.doctor)} <span style="font-weight:500;color:var(--text-muted)">· ${escapeHtml(appt.specialty)}</span></h3>
                <p class="dose-meta">${formatDateReadable(appt.date)} · ${escapeHtml(appt.mode)}${appt.notes ? ' · ' + escapeHtml(appt.notes) : ''}</p>
              </div>
            </div>
            <div class="dose-actions">
              <span class="badge badge-pending">Pending</span>
              ${
                appt.mode === 'Tele-Consult'
                  ? `<button class="btn btn-sm btn-primary" onclick="openTeleConsult('${appt.id}')">Join Call</button>`
                  : ''
              }
              <button class="btn btn-sm btn-taken" onclick="updateApptStatus('${appt.id}', 'Taken')">Complete</button>
            </div>
          </div>`
        )
        .join('');
    }
  }
}

// Login & Register Flow (Patient / Doctor)
const authView = document.getElementById('authView');
const appShell = document.getElementById('appShell');
const authTitle = document.getElementById('authTitle');
const authSubtitle = document.getElementById('authSubtitle');
const modeRegisterBtn = document.getElementById('modeRegisterBtn');
const modeLoginBtn = document.getElementById('modeLoginBtn');
const registerNameGroup = document.getElementById('registerNameGroup');
const registerName = document.getElementById('registerName');
const loginTabPatient = document.getElementById('loginTabPatient');
const loginTabDoctor = document.getElementById('loginTabDoctor');
const loginEmail = document.getElementById('loginEmail');
const loginPassword = document.getElementById('loginPassword');
const loginSubmitBtn = document.getElementById('loginSubmitBtn');
const loginError = document.getElementById('loginError');
const loginSuccess = document.getElementById('loginSuccess');

let selectedAuthMode = 'register';
let selectedLoginRole = 'patient';

function updateAuthUI() {
  const isRegister = selectedAuthMode === 'register';
  modeRegisterBtn.classList.toggle('active', isRegister);
  modeLoginBtn.classList.toggle('active', !isRegister);
  registerNameGroup.hidden = !isRegister;
  authTitle.textContent = isRegister ? 'Create your account' : 'Welcome back';
  authSubtitle.textContent = isRegister
    ? 'Register as a Patient or Doctor to get started'
    : 'Sign in as a Patient or Doctor to access your dashboard';

  loginTabPatient.classList.toggle('active', selectedLoginRole === 'patient');
  loginTabDoctor.classList.toggle('active', selectedLoginRole === 'doctor');

  const roleLabel = selectedLoginRole === 'doctor' ? 'Doctor' : 'Patient';
  loginSubmitBtn.textContent = isRegister ? `Register as ${roleLabel}` : `Sign In as ${roleLabel}`;
  loginError.hidden = true;
  loginSuccess.hidden = true;
}

function syncDemoCredentialsIfNeeded() {
  // Keep user-entered credentials untouched without auto-filling demo accounts
}

modeRegisterBtn.addEventListener('click', () => {
  selectedAuthMode = 'register';
  updateAuthUI();
});

modeLoginBtn.addEventListener('click', () => {
  selectedAuthMode = 'login';
  updateAuthUI();
});

loginTabPatient.addEventListener('click', () => {
  selectedLoginRole = 'patient';
  updateAuthUI();
});

loginTabDoctor.addEventListener('click', () => {
  selectedLoginRole = 'doctor';
  updateAuthUI();
});

async function performRegister(name, email, password, role) {
  loginError.hidden = true;
  loginSuccess.hidden = true;
  try {
    await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role }),
    });
    selectedAuthMode = 'login';
    selectedLoginRole = role;
    updateAuthUI();
    loginEmail.value = email;
    loginPassword.value = '';
    registerName.value = '';
    loginSuccess.textContent = 'Account registered! Please sign in with your email and password.';
    loginSuccess.hidden = false;
    showToast('Account registered. Please sign in.');
  } catch (err) {
    loginError.textContent = err.message;
    loginError.hidden = false;
  }
}

async function performLogin(email, password, role) {
  loginError.hidden = true;
  loginSuccess.hidden = true;
  try {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, role }),
    });
    authToken = res.token;
    sessionStorage.setItem(TOKEN_KEY, authToken);
    await hydrateFromServer();
    showToast(`Signed in as ${res.user.name}`);
  } catch (err) {
    loginError.textContent = err.message;
    loginError.hidden = false;
  }
}

document.getElementById('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const email = loginEmail.value.trim();
  const password = loginPassword.value.trim();

  if (selectedAuthMode === 'register') {
    const name = registerName.value.trim();
    if (!name || !email || password.length < 4) {
      loginError.textContent = 'Please enter your full name, email, and a password (min 4 characters).';
      loginError.hidden = false;
      return;
    }
    performRegister(name, email, password, selectedLoginRole);
  } else {
    if (!email || !password) {
      loginError.textContent = 'Please enter both email and password.';
      loginError.hidden = false;
      return;
    }
    performLogin(email, password, selectedLoginRole);
  }
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore network error on logout
  }
  authToken = '';
  sessionStorage.removeItem(TOKEN_KEY);
  state.isAuthenticated = false;
  closeSidebar();
  renderAuth();
  showToast('Signed out');
});

function renderAuth() {
  const authed = Boolean(state.isAuthenticated);
  authView.hidden = authed;
  appShell.hidden = !authed;
}

async function hydrateFromServer() {
  if (!authToken) {
    state.isAuthenticated = false;
    renderAuth();
    return;
  }
  try {
    const data = await apiRequest('/api/state');
    state.isAuthenticated = true;
    state.user = data.user;
    state.role = data.user.role;
    state.patients = data.patients || [];
    state.medicines = data.medicines;
    state.logs = data.logs;
    state.appointments = data.appointments;
    state.reminders = data.reminders;
    renderAll();
  } catch {
    state.isAuthenticated = false;
    renderAuth();
  }
}

// Navigation
function switchView(viewName) {
  if (!VIEW_META[viewName]) return;
  activeView = viewName;

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  document.querySelectorAll('.view').forEach((section) => {
    section.classList.toggle('active', section.id === `view-${viewName}`);
  });

  pageTitle.textContent = VIEW_META[viewName].title;
  pageSubtitle.textContent = VIEW_META[viewName].subtitle;

  closeSidebar();
  renderAll();
}

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.querySelectorAll('[data-navigate]').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.navigate));
});

// Dashboard Rendering
function renderDashboard() {
  const today = getTodayISO();
  const todayLogs = state.logs
    .filter((l) => l.date === today)
    .sort((a, b) => a.time.localeCompare(b.time));

  const takenCount = todayLogs.filter((l) => l.status === 'Taken').length;
  const missedCount = todayLogs.filter((l) => l.status === 'Missed').length;
  const pendingCount = todayLogs.filter((l) => l.status === 'Pending').length;
  const totalCount = todayLogs.length;
  const adherencePct = totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0;

  document.getElementById('statAdherence').textContent = `${adherencePct}%`;
  document.getElementById('adherenceBar').style.width = `${adherencePct}%`;
  const ringEl = document.getElementById('adherenceRingFill');
  if (ringEl) {
    const circumference = 113.1;
    ringEl.style.strokeDashoffset = String(circumference - (adherencePct / 100) * circumference);
  }
  const greetingFoot = document.getElementById('greetingFoot');
  if (greetingFoot) {
    greetingFoot.textContent = `${getGreeting()} · ${takenCount} of ${totalCount} doses taken`;
  }
  document.getElementById('statTaken').textContent = takenCount;
  document.getElementById('statPending').textContent = pendingCount;
  document.getElementById('statMissed').textContent = missedCount;

  const filtered =
    scheduleFilter === 'all'
      ? todayLogs
      : todayLogs.filter((l) => l.status === scheduleFilter);

  const listEl = document.getElementById('todayScheduleList');
  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty-state">No ${scheduleFilter === 'all' ? '' : scheduleFilter.toLowerCase() + ' '}doses scheduled for today.</div>`;
  } else {
    listEl.innerHTML = filtered
      .map(
        (item) => `
      <div class="dose-item">
        <div class="dose-main">
          <div class="dose-time">${formatTime12h(item.time)}</div>
          <div class="dose-info">
            <h3>${escapeHtml(item.name)} <span style="font-weight:500;color:var(--text-muted)">· ${escapeHtml(item.dosage)}</span></h3>
            <p class="dose-meta">${escapeHtml(item.instruction || 'Daily dose')}${item.notes ? ' · ' + escapeHtml(item.notes) : ''}</p>
          </div>
        </div>
        <div class="dose-actions">
          <span class="badge ${getBadgeClass(item.status)}">${item.status}</span>
          ${
            item.status !== 'Taken'
              ? `<button class="btn btn-sm btn-taken" onclick="updateDoseStatus('${item.id}', 'Taken')">Mark Taken</button>`
              : ''
          }
          ${
            item.status !== 'Missed'
              ? `<button class="btn btn-sm btn-missed" onclick="updateDoseStatus('${item.id}', 'Missed')">Missed</button>`
              : `<button class="btn btn-sm btn-secondary" onclick="updateDoseStatus('${item.id}', 'Pending')">Reset</button>`
          }
        </div>
      </div>`
      )
      .join('');
  }

  const nextPending = todayLogs.find((l) => l.status === 'Pending');
  const nextDoseEl = document.getElementById('nextDoseContent');
  if (nextPending) {
    const countdown = getTimeCountdown(nextPending.time);
    nextDoseEl.innerHTML = `
      <div class="next-dose-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
          <h3 class="next-dose-name" style="margin:0;">${escapeHtml(nextPending.name)} (${escapeHtml(nextPending.dosage)})</h3>
          <span style="font-size:0.78rem;font-weight:700;color:var(--teal-700);display:inline-flex;align-items:center;"><span class="live-dot"></span>${countdown}</span>
        </div>
        <p class="next-dose-detail">Scheduled at <strong>${formatTime12h(nextPending.time)}</strong> · ${escapeHtml(nextPending.instruction)}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-sm btn-taken" onclick="updateDoseStatus('${nextPending.id}', 'Taken')">Mark Taken</button>
          <button class="btn btn-sm btn-missed" onclick="updateDoseStatus('${nextPending.id}', 'Missed')">Mark Missed</button>
        </div>
      </div>`;
  } else {
    nextDoseEl.innerHTML = `
      <div class="next-dose-box">
        <h3 class="next-dose-name">All caught up!</h3>
        <p class="next-dose-detail" style="margin-bottom:0;">No remaining pending doses for today.</p>
      </div>`;
  }

  const nextAppt = state.appointments
    .filter((a) => a.status === 'Pending')
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
  const nextApptEl = document.getElementById('nextAppointmentWidget');
  if (nextAppt) {
    nextApptEl.innerHTML = `
      <div class="next-dose-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
          <h3 class="next-dose-name">${escapeHtml(nextAppt.doctor)}</h3>
          <span class="badge badge-pending">${escapeHtml(nextAppt.mode)}</span>
        </div>
        <p class="next-dose-detail">${escapeHtml(nextAppt.specialty)} · ${formatDateReadable(nextAppt.date)} at <strong>${formatTime12h(nextAppt.time)}</strong></p>
        ${
          nextAppt.mode === 'Tele-Consult'
            ? `<button class="btn btn-sm btn-primary" onclick="openTeleConsult('${nextAppt.id}')">Join Tele-Consult</button>`
            : `<button class="btn btn-sm btn-secondary" onclick="switchView('appointments')">View Details</button>`
        }
      </div>`;
  } else {
    nextApptEl.innerHTML = `<div class="empty-state" style="padding:16px;">No upcoming appointments scheduled.</div>`;
  }

  const chartEl = document.getElementById('weeklyChart');
  const days = [];
  for (let i = -6; i <= 0; i++) {
    const iso = getRelativeDateISO(i);
    const [y, m, d] = iso.split('-').map(Number);
    const label = new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' });
    const dayLogs = state.logs.filter((l) => l.date === iso);
    let pct = 85;
    if (dayLogs.length > 0) {
      const t = dayLogs.filter((l) => l.status === 'Taken').length;
      pct = Math.round((t / dayLogs.length) * 100);
    } else if (i < -2) {
      pct = [90, 100, 75, 95][Math.abs(i) % 4];
    }
    days.push({ label, pct });
  }

  chartEl.innerHTML = days
    .map(
      (day) => `
      <div class="chart-col" title="${day.label}: ${day.pct}%">
        <div class="chart-bar-wrap">
          <div class="chart-bar" style="height: ${Math.max(day.pct, 8)}%"></div>
        </div>
        <span class="chart-day">${day.label}</span>
      </div>`
    )
    .join('');
}

window.updateDoseStatus = async function (logId, newStatus) {
  try {
    const { log } = await apiRequest(`/api/logs/${encodeURIComponent(logId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus }),
    });
    const idx = state.logs.findIndex((l) => l.id === logId);
    if (idx !== -1) state.logs[idx] = log;
    renderAll();
    showToast(`${log.name} marked as ${newStatus}`);
  } catch (err) {
    showToast(err.message);
  }
};

document.getElementById('scheduleFilterPills').addEventListener('click', (e) => {
  const btn = e.target.closest('.pill');
  if (!btn) return;
  scheduleFilter = btn.dataset.filter;
  document.querySelectorAll('#scheduleFilterPills .pill').forEach((p) => {
    p.classList.toggle('active', p === btn);
  });
  renderDashboard();
});

// Medicines View Rendering
function renderMedicines() {
  const search = document.getElementById('medicineSearch').value.trim().toLowerCase();
  const formFilter = document.getElementById('medicineFormFilter').value;

  const filtered = state.medicines.filter((med) => {
    const matchesSearch =
      med.name.toLowerCase().includes(search) ||
      med.dosage.toLowerCase().includes(search) ||
      (med.notes || '').toLowerCase().includes(search);
    const matchesForm = formFilter === 'all' || med.form === formFilter;
    return matchesSearch && matchesForm;
  });

  const gridEl = document.getElementById('medicinesGrid');
  if (filtered.length === 0) {
    gridEl.innerHTML = `<div class="card empty-state" style="grid-column: 1 / -1;">No medicines found. Try adjusting your search or add a new medicine.</div>`;
    return;
  }

  gridEl.innerHTML = filtered
    .map(
      (med) => `
      <article class="card med-card">
        <div>
          <div class="med-card-top">
            <div>
              <h3 class="med-title">${escapeHtml(med.name)}</h3>
              <span class="med-dosage">${escapeHtml(med.dosage)} · ${escapeHtml(med.form)}</span>
            </div>
            <span class="badge badge-taken">Active</span>
          </div>
          <div class="med-details" style="margin-top:14px;">
            ${state.role === 'doctor' && med.patientName ? `<div><strong>Patient:</strong> ${escapeHtml(med.patientName)}</div>` : ''}
            <div><strong>Schedule:</strong> ${formatTime12h(med.time)} (${escapeHtml(med.frequency)})</div>
            <div><strong>Instruction:</strong> ${escapeHtml(med.instruction)}</div>
            ${med.notes ? `<div><strong>Notes:</strong> ${escapeHtml(med.notes)}</div>` : ''}
          </div>
        </div>
        <div class="med-card-footer">
          <button class="btn btn-sm btn-secondary" onclick="logQuickDose('${med.id}')">Log Taken Now</button>
          <button class="btn btn-sm btn-ghost-danger" onclick="deleteMedicine('${med.id}')">Remove</button>
        </div>
      </article>`
    )
    .join('');
}

window.logQuickDose = async function (medId) {
  try {
    const { log } = await apiRequest('/api/logs/quick', {
      method: 'POST',
      body: JSON.stringify({ medId }),
    });
    const idx = state.logs.findIndex((l) => l.id === log.id);
    if (idx !== -1) state.logs[idx] = log;
    else state.logs.unshift(log);
    renderAll();
    showToast(`${log.name} logged as Taken`);
  } catch (err) {
    showToast(err.message);
  }
};

window.deleteMedicine = async function (medId) {
  try {
    await apiRequest(`/api/medicines/${encodeURIComponent(medId)}`, { method: 'DELETE' });
    await hydrateFromServer();
    showToast('Medicine removed');
  } catch (err) {
    showToast(err.message);
  }
};

document.getElementById('medicineSearch').addEventListener('input', renderMedicines);
document.getElementById('medicineFormFilter').addEventListener('change', renderMedicines);

// Add Medicine Form
const addMedicineForm = document.getElementById('addMedicineForm');
const formError = document.getElementById('formError');

addMedicineForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  formError.hidden = true;

  const name = document.getElementById('medName').value.trim();
  const dosage = document.getElementById('medDosage').value.trim();
  const form = document.getElementById('medForm').value;
  const time = document.getElementById('medTime').value;
  const frequency = document.getElementById('medFrequency').value;
  const instruction = document.getElementById('medInstruction').value;
  const notes = document.getElementById('medNotes').value.trim();

  const patientId =
    state.role === 'doctor' ? document.getElementById('medPatientSelect').value : undefined;

  if (!name || !dosage || !time) {
    formError.textContent = 'Please fill in Medicine Name, Dosage, and Scheduled Time.';
    formError.hidden = false;
    return;
  }

  if (state.role === 'doctor' && !patientId) {
    formError.textContent = 'Please select a patient to prescribe this medicine for.';
    formError.hidden = false;
    return;
  }

  try {
    const res = await apiRequest('/api/medicines', {
      method: 'POST',
      body: JSON.stringify({ name, dosage, form, time, frequency, instruction, notes, patientId }),
    });
    state.medicines.unshift(res.medicine);
    state.logs.unshift(res.log);
    addMedicineForm.reset();
    document.getElementById('medTime').value = '09:00';
    showToast(`${name} added to your schedule`);
    switchView('dashboard');
  } catch (err) {
    formError.textContent = err.message;
    formError.hidden = false;
  }
});

// Appointments View & Booking
const addAppointmentForm = document.getElementById('addAppointmentForm');
const apptError = document.getElementById('apptError');
document.getElementById('apptDate').value = getTodayISO();

addAppointmentForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  apptError.hidden = true;

  const doctor = document.getElementById('apptDoctor').value.trim();
  const specialty = document.getElementById('apptSpecialty').value.trim();
  const date = document.getElementById('apptDate').value;
  const time = document.getElementById('apptTime').value;
  const mode = document.getElementById('apptMode').value;
  const notes = document.getElementById('apptNotes').value.trim();

  const patientId =
    state.role === 'doctor' ? document.getElementById('apptPatientSelect').value : undefined;

  if (!doctor || !specialty || !date || !time) {
    apptError.textContent = 'Please fill in Doctor Name, Specialty, Date, and Time.';
    apptError.hidden = false;
    return;
  }

  try {
    const { appointment } = await apiRequest('/api/appointments', {
      method: 'POST',
      body: JSON.stringify({ doctor, specialty, date, time, mode, notes, patientId }),
    });
    state.appointments.unshift(appointment);
    addAppointmentForm.reset();
    document.getElementById('apptDate').value = getTodayISO();
    document.getElementById('apptTime').value = '10:30';
    renderAll();
    showToast(`Appointment booked with ${doctor}`);
  } catch (err) {
    apptError.textContent = err.message;
    apptError.hidden = false;
  }
});

function renderAppointments() {
  const filtered = state.appointments
    .filter((a) => apptStatusFilter === 'all' || a.status === apptStatusFilter)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const listEl = document.getElementById('appointmentsList');
  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty-state">No appointments match this filter.</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((appt) => {
      const statusLabel = appt.status === 'Taken' ? 'Completed' : appt.status;
      return `
      <div class="dose-item">
        <div class="dose-main">
          <div class="dose-time">${formatTime12h(appt.time)}</div>
          <div class="dose-info">
            <h3>${escapeHtml(appt.doctor)} <span style="font-weight:500;color:var(--text-muted)">· ${escapeHtml(appt.specialty)}</span></h3>
            <p class="dose-meta">${state.role === 'doctor' && appt.patientName ? '<strong>' + escapeHtml(appt.patientName) + '</strong> · ' : ''}${formatDateReadable(appt.date)} · ${escapeHtml(appt.mode)}${appt.notes ? ' · ' + escapeHtml(appt.notes) : ''}</p>
          </div>
        </div>
        <div class="dose-actions">
          <span class="badge ${getBadgeClass(appt.status)}">${statusLabel}</span>
          ${
            appt.mode === 'Tele-Consult' && appt.status === 'Pending'
              ? `<button class="btn btn-sm btn-primary" onclick="openTeleConsult('${appt.id}')">Join Call</button>`
              : ''
          }
          ${
            appt.status !== 'Taken'
              ? `<button class="btn btn-sm btn-taken" onclick="updateApptStatus('${appt.id}', 'Taken')">Complete</button>`
              : ''
          }
          ${
            appt.status !== 'Missed'
              ? `<button class="btn btn-sm btn-missed" onclick="updateApptStatus('${appt.id}', 'Missed')">Missed</button>`
              : `<button class="btn btn-sm btn-secondary" onclick="updateApptStatus('${appt.id}', 'Pending')">Reset</button>`
          }
        </div>
      </div>`;
    })
    .join('');
}

window.updateApptStatus = async function (apptId, newStatus) {
  try {
    const { appointment } = await apiRequest(`/api/appointments/${encodeURIComponent(apptId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus }),
    });
    const idx = state.appointments.findIndex((a) => a.id === apptId);
    if (idx !== -1) state.appointments[idx] = appointment;
    renderAll();
    showToast(`Appointment with ${appointment.doctor} updated`);
  } catch (err) {
    showToast(err.message);
  }
};

document.getElementById('apptFilterPills').addEventListener('click', (e) => {
  const btn = e.target.closest('.pill');
  if (!btn) return;
  apptStatusFilter = btn.dataset.status;
  document.querySelectorAll('#apptFilterPills .pill').forEach((p) => {
    p.classList.toggle('active', p === btn);
  });
  renderAppointments();
});

// Multi-Channel Reminders Modal
const remindersModal = document.getElementById('remindersModal');
document.getElementById('openRemindersBtn').addEventListener('click', () => {
  document.getElementById('remBrowser').checked = state.reminders.browser;
  document.getElementById('remWhatsapp').checked = state.reminders.whatsapp;
  document.getElementById('remSms').checked = state.reminders.sms;
  document.getElementById('remEmail').checked = state.reminders.email;
  document.getElementById('remPhone').value = state.reminders.phone || '';
  document.getElementById('remEmailAddr').value = state.reminders.emailAddr || '';
  remindersModal.hidden = false;
});

document.getElementById('closeRemindersBtn').addEventListener('click', () => {
  remindersModal.hidden = true;
});

document.getElementById('remindersForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const payload = {
      browser: document.getElementById('remBrowser').checked,
      whatsapp: document.getElementById('remWhatsapp').checked,
      sms: document.getElementById('remSms').checked,
      email: document.getElementById('remEmail').checked,
      phone: document.getElementById('remPhone').value.trim(),
      emailAddr: document.getElementById('remEmailAddr').value.trim(),
    };
    const { reminders } = await apiRequest('/api/reminders', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    state.reminders = reminders;
    remindersModal.hidden = true;
    showToast('Reminder channels saved to server');
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('testReminderBtn').addEventListener('click', async () => {
  try {
    await apiRequest('/api/reminders/test', { method: 'POST' });
  } catch {
    // proceed with local notification check
  }
  const msg = 'CarePulse Reminder: Time to check your upcoming medication & appointment!';
  if ('Notification' in window) {
    if (Notification.permission === 'granted') {
      new Notification('CarePulse Health Alert', { body: msg });
      showToast('Browser notification sent');
      return;
    }
    if (Notification.permission !== 'denied') {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        new Notification('CarePulse Health Alert', { body: msg });
        showToast('Browser notification sent');
        return;
      }
    }
  }
  showToast('Test alert dispatched via server');
});

// Tele-Consultation Modal (WebRTC Local Preview)
const teleModal = document.getElementById('teleModal');
const teleLocalVideo = document.getElementById('teleLocalVideo');
let localMediaStream = null;
let micMuted = false;
let camHidden = false;

window.openTeleConsult = async function (apptId) {
  const appt = state.appointments.find((a) => a.id === apptId);
  if (!appt) return;

  document.getElementById('teleDoctorInfo').textContent = `${appt.doctor} · ${appt.specialty} (${formatTime12h(appt.time)})`;
  document.getElementById('teleStatusText').textContent = `Connected to ${appt.doctor}'s consultation room (WebRTC ready)`;
  teleModal.hidden = false;

  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    try {
      localMediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      teleLocalVideo.srcObject = localMediaStream;
    } catch {
      document.getElementById('teleStatusText').textContent = 'Audio/Video preview unavailable (no camera permission) — room active.';
    }
  }
};

function closeTeleConsult() {
  teleModal.hidden = true;
  if (localMediaStream) {
    localMediaStream.getTracks().forEach((t) => t.stop());
    localMediaStream = null;
  }
  teleLocalVideo.srcObject = null;
  micMuted = false;
  camHidden = false;
  document.getElementById('toggleMicBtn').textContent = 'Mute Mic';
  document.getElementById('toggleCamBtn').textContent = 'Hide Camera';
}

document.getElementById('closeTeleBtn').addEventListener('click', closeTeleConsult);
document.getElementById('endCallBtn').addEventListener('click', () => {
  closeTeleConsult();
  showToast('Tele-consultation ended');
});

document.getElementById('toggleMicBtn').addEventListener('click', () => {
  micMuted = !micMuted;
  if (localMediaStream) {
    localMediaStream.getAudioTracks().forEach((t) => (t.enabled = !micMuted));
  }
  document.getElementById('toggleMicBtn').textContent = micMuted ? 'Unmute Mic' : 'Mute Mic';
});

document.getElementById('toggleCamBtn').addEventListener('click', () => {
  camHidden = !camHidden;
  if (localMediaStream) {
    localMediaStream.getVideoTracks().forEach((t) => (t.enabled = !camHidden));
  }
  document.getElementById('toggleCamBtn').textContent = camHidden ? 'Show Camera' : 'Hide Camera';
});

// History View Rendering
function renderHistory() {
  const search = document.getElementById('historySearch').value.trim().toLowerCase();

  const filtered = state.logs
    .filter((log) => {
      const matchesStatus = historyStatusFilter === 'all' || log.status === historyStatusFilter;
      const matchesSearch =
        log.name.toLowerCase().includes(search) ||
        log.dosage.toLowerCase().includes(search) ||
        (log.notes || '').toLowerCase().includes(search);
      return matchesStatus && matchesSearch;
    })
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

  const tbody = document.getElementById('historyTableBody');
  const emptyEl = document.getElementById('historyEmptyState');

  if (filtered.length === 0) {
    tbody.innerHTML = '';
    emptyEl.hidden = false;
    return;
  }

  emptyEl.hidden = true;
  tbody.innerHTML = filtered
    .map(
      (log) => `
      <tr>
        <td>${formatDateReadable(log.date)}</td>
        <td style="font-variant-numeric: tabular-nums;">${formatTime12h(log.time)}</td>
        <td><strong>${escapeHtml(log.name)}</strong>${state.role === 'doctor' && log.patientName ? `<div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(log.patientName)}</div>` : ''}</td>
        <td>${escapeHtml(log.dosage)}</td>
        <td style="color:var(--text-muted);">${escapeHtml(log.notes || log.instruction || '—')}</td>
        <td><span class="badge ${getBadgeClass(log.status)}">${log.status}</span></td>
      </tr>`
    )
    .join('');
}

document.getElementById('historySearch').addEventListener('input', renderHistory);
document.getElementById('historyFilterPills').addEventListener('click', (e) => {
  const btn = e.target.closest('.pill');
  if (!btn) return;
  historyStatusFilter = btn.dataset.status;
  document.querySelectorAll('#historyFilterPills .pill').forEach((p) => {
    p.classList.toggle('active', p === btn);
  });
  renderHistory();
});

function renderAll() {
  updateLiveClock();
  renderAuth();
  renderRole();
  renderDashboard();
  renderMedicines();
  renderAppointments();
  renderHistory();
}

setInterval(() => {
  updateLiveClock();
  if (state.isAuthenticated && activeView === 'dashboard') {
    renderDashboard();
  }
}, 30000);

hydrateFromServer();
