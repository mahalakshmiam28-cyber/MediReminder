const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 8080;
const ROOT_DIR = __dirname;
const DATA_DIR = process.env.VERCEL ? path.join('/tmp', 'carepulse-data') : path.join(ROOT_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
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

function createInitialDB() {
  const today = getTodayISO();
  const yesterday = getRelativeDateISO(-1);
  const twoDaysAgo = getRelativeDateISO(-2);
  const tomorrow = getRelativeDateISO(1);

  return {
    users: [
      {
        id: 'user-patient-1',
        role: 'patient',
        name: 'Alex Morgan',
        email: 'alex.morgan@example.com',
        password: 'carepulse123',
        meta: 'Daily Care Plan',
        avatar: 'AM',
      },
      {
        id: 'user-doctor-1',
        role: 'doctor',
        name: 'Dr. Priya Nair',
        email: 'dr.priya@carepulse.health',
        password: 'carepulse123',
        meta: 'Cardiology · Care Team',
        avatar: 'PN',
      },
    ],
    sessions: {},
    medicines: [
      {
        id: 'med-1',
        name: 'Metformin',
        dosage: '500 mg',
        form: 'Tablet',
        time: '08:00',
        frequency: 'Once daily',
        instruction: 'After meal',
        notes: 'Take with breakfast and a full glass of water.',
      },
      {
        id: 'med-2',
        name: 'Lisinopril',
        dosage: '10 mg',
        form: 'Tablet',
        time: '09:30',
        frequency: 'Every morning',
        instruction: 'With water',
        notes: 'Monitor blood pressure weekly.',
      },
      {
        id: 'med-3',
        name: 'Vitamin D3',
        dosage: '2000 IU',
        form: 'Capsule',
        time: '13:00',
        frequency: 'Once daily',
        instruction: 'After meal',
        notes: 'Supports bone and immune health.',
      },
      {
        id: 'med-4',
        name: 'Albuterol',
        dosage: '2 puffs',
        form: 'Inhaler',
        time: '18:00',
        frequency: 'As needed',
        instruction: 'Any time',
        notes: 'Rinse mouth after use if needed.',
      },
      {
        id: 'med-5',
        name: 'Atorvastatin',
        dosage: '20 mg',
        form: 'Tablet',
        time: '21:30',
        frequency: 'Every night',
        instruction: 'Before sleep',
        notes: 'Avoid grapefruit juice.',
      },
    ],
    logs: [
      { id: 'log-1', medId: 'med-1', date: today, time: '08:00', name: 'Metformin', dosage: '500 mg', instruction: 'After meal', status: 'Taken', notes: 'Taken after breakfast' },
      { id: 'log-2', medId: 'med-2', date: today, time: '09:30', name: 'Lisinopril', dosage: '10 mg', instruction: 'With water', status: 'Missed', notes: 'Morning reminder snoozed' },
      { id: 'log-3', medId: 'med-3', date: today, time: '13:00', name: 'Vitamin D3', dosage: '2000 IU', instruction: 'After meal', status: 'Taken', notes: 'Taken with lunch' },
      { id: 'log-4', medId: 'med-4', date: today, time: '18:00', name: 'Albuterol', dosage: '2 puffs', instruction: 'Any time', status: 'Pending', notes: 'Evening check-in' },
      { id: 'log-5', medId: 'med-5', date: today, time: '21:30', name: 'Atorvastatin', dosage: '20 mg', instruction: 'Before sleep', status: 'Pending', notes: 'Bedtime dose' },

      { id: 'log-6', medId: 'med-1', date: yesterday, time: '08:00', name: 'Metformin', dosage: '500 mg', instruction: 'After meal', status: 'Taken', notes: 'On time' },
      { id: 'log-7', medId: 'med-2', date: yesterday, time: '09:30', name: 'Lisinopril', dosage: '10 mg', instruction: 'With water', status: 'Taken', notes: 'On time' },
      { id: 'log-8', medId: 'med-5', date: yesterday, time: '21:30', name: 'Atorvastatin', dosage: '20 mg', instruction: 'Before sleep', status: 'Missed', notes: 'Fell asleep early' },
      { id: 'log-9', medId: 'med-1', date: twoDaysAgo, time: '08:00', name: 'Metformin', dosage: '500 mg', instruction: 'After meal', status: 'Taken', notes: 'On time' },
      { id: 'log-10', medId: 'med-3', date: twoDaysAgo, time: '13:00', name: 'Vitamin D3', dosage: '2000 IU', instruction: 'After meal', status: 'Taken', notes: 'On time' },
    ],
    appointments: [
      {
        id: 'appt-1',
        doctor: 'Dr. Priya Nair',
        specialty: 'Cardiology',
        date: today,
        time: '17:00',
        mode: 'Tele-Consult',
        notes: 'Blood pressure & Lisinopril follow-up',
        status: 'Pending',
      },
      {
        id: 'appt-2',
        doctor: 'Dr. Arvind Mehta',
        specialty: 'Endocrinology',
        date: tomorrow,
        time: '11:00',
        mode: 'In-Person',
        notes: 'Quarterly HbA1c review',
        status: 'Pending',
      },
      {
        id: 'appt-3',
        doctor: 'Dr. Sarah Lin',
        specialty: 'General Medicine',
        date: twoDaysAgo,
        time: '10:00',
        mode: 'Tele-Consult',
        notes: 'Routine wellness check',
        status: 'Taken',
      },
    ],
    reminders: {
      browser: true,
      whatsapp: true,
      sms: false,
      email: true,
      phone: '+91 98765 43210',
      emailAddr: 'alex.morgan@example.com',
    },
  };
}

function ensureDB() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(createInitialDB(), null, 2), 'utf8');
  }
}

function normalizeDB(db) {
  let changed = false;
  const defaultPatientId = 'user-patient-1';
  (db.medicines || []).forEach((m) => {
    if (!m.patientId) {
      m.patientId = defaultPatientId;
      changed = true;
    }
  });
  (db.logs || []).forEach((l) => {
    if (!l.patientId) {
      l.patientId = defaultPatientId;
      changed = true;
    }
  });
  (db.appointments || []).forEach((a) => {
    if (!a.patientId) {
      a.patientId = defaultPatientId;
      changed = true;
    }
  });
  if (changed) writeDB(db);
  return db;
}

function readDB() {
  ensureDB();
  return normalizeDB(JSON.parse(fs.readFileSync(DB_PATH, 'utf8')));
}

function writeDB(db) {
  ensureDB();
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

function sendJSON(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function getSessionUser(req, db) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !db.sessions[token]) return null;
  const userId = db.sessions[token];
  return db.users.find((u) => u.id === userId) || null;
}

async function handleAPI(req, res, pathname) {
  if (req.method === 'OPTIONS') {
    return sendJSON(res, 204, {});
  }

  const db = readDB();

  // Health check
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJSON(res, 200, { ok: true, status: 'healthy', timestamp: new Date().toISOString() });
  }

  // Register
  if (pathname === '/api/auth/register' && req.method === 'POST') {
    const body = await parseBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = body.role === 'doctor' ? 'doctor' : 'patient';

    if (!name || !email || password.length < 4) {
      return sendJSON(res, 400, { error: 'Full name, valid email, and password (min 4 chars) are required.' });
    }

    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return sendJSON(res, 409, { error: 'An account with this email already exists. Please sign in.' });
    }

    const initials = name
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || (role === 'doctor' ? 'DR' : 'PT');

    const newUser = {
      id: `user-${role}-${Date.now()}`,
      role,
      name,
      email,
      password,
      meta: role === 'doctor' ? 'Healthcare Provider' : 'Daily Care Plan',
      avatar: initials,
    };

    db.users.push(newUser);
    const token = crypto.randomBytes(24).toString('hex');
    db.sessions[token] = newUser.id;
    writeDB(db);

    return sendJSON(res, 201, {
      token,
      user: {
        id: newUser.id,
        role: newUser.role,
        name: newUser.name,
        email: newUser.email,
        meta: newUser.meta,
        avatar: newUser.avatar,
      },
    });
  }

  // Login
  if (pathname === '/api/auth/login' && req.method === 'POST') {
    const body = await parseBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = body.role;

    const userByEmail = db.users.find(
      (u) => u.email.toLowerCase() === email && u.password === password
    );

    if (!userByEmail) {
      return sendJSON(res, 401, { error: 'Invalid email or password.' });
    }

    if (role && userByEmail.role !== role) {
      const actualLabel = userByEmail.role === 'doctor' ? 'Doctor' : 'Patient';
      return sendJSON(res, 401, {
        error: `This account is registered as a ${actualLabel}. Please select the ${actualLabel} tab.`,
      });
    }

    const user = userByEmail;

    const token = crypto.randomBytes(24).toString('hex');
    db.sessions[token] = user.id;
    writeDB(db);

    return sendJSON(res, 200, {
      token,
      user: { id: user.id, role: user.role, name: user.name, email: user.email, meta: user.meta, avatar: user.avatar },
    });
  }

  // Logout
  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token && db.sessions[token]) {
      delete db.sessions[token];
      writeDB(db);
    }
    return sendJSON(res, 200, { ok: true });
  }

  // Protected routes
  const sessionUser = getSessionUser(req, db);
  if (!sessionUser) {
    return sendJSON(res, 401, { error: 'Unauthorized. Please sign in.' });
  }

  if (pathname === '/api/state' && req.method === 'GET') {
    const patients = db.users
      .filter((u) => u.role === 'patient')
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        meta: u.meta,
        avatar: u.avatar,
      }));

    const patientNameMap = Object.fromEntries(patients.map((p) => [p.id, p.name]));
    const isDoctor = sessionUser.role === 'doctor';

    const medicines = db.medicines
      .filter((m) => isDoctor || m.patientId === sessionUser.id)
      .map((m) => ({ ...m, patientName: patientNameMap[m.patientId] || 'Patient' }));

    const logs = db.logs
      .filter((l) => isDoctor || l.patientId === sessionUser.id)
      .map((l) => ({ ...l, patientName: patientNameMap[l.patientId] || 'Patient' }));

    const appointments = db.appointments
      .filter((a) => isDoctor || a.patientId === sessionUser.id)
      .map((a) => ({ ...a, patientName: patientNameMap[a.patientId] || 'Patient' }));

    return sendJSON(res, 200, {
      user: {
        id: sessionUser.id,
        role: sessionUser.role,
        name: sessionUser.name,
        email: sessionUser.email,
        meta: sessionUser.meta,
        avatar: sessionUser.avatar,
      },
      patients: isDoctor ? patients : [],
      medicines,
      logs,
      appointments,
      reminders: db.reminders,
    });
  }

  // Add Medicine
  if (pathname === '/api/medicines' && req.method === 'POST') {
    const body = await parseBody(req);
    const name = String(body.name || '').trim();
    const dosage = String(body.dosage || '').trim();
    const time = String(body.time || '').trim();
    if (!name || !dosage || !time) {
      return sendJSON(res, 400, { error: 'Name, dosage, and time are required.' });
    }

    let targetPatientId = sessionUser.id;
    if (sessionUser.role === 'doctor') {
      const requestedId = String(body.patientId || '').trim();
      const targetUser = db.users.find((u) => u.id === requestedId && u.role === 'patient');
      if (!targetUser) {
        return sendJSON(res, 400, { error: 'Please select a valid patient to prescribe for.' });
      }
      targetPatientId = targetUser.id;
    }

    const patientUser = db.users.find((u) => u.id === targetPatientId);
    const patientName = patientUser ? patientUser.name : 'Patient';

    const newMed = {
      id: 'med-' + Date.now(),
      patientId: targetPatientId,
      name,
      dosage,
      form: body.form || 'Tablet',
      time,
      frequency: body.frequency || 'Once daily',
      instruction: body.instruction || 'After meal',
      notes: String(body.notes || '').trim(),
    };
    const newLog = {
      id: 'log-' + Date.now(),
      medId: newMed.id,
      patientId: targetPatientId,
      date: getTodayISO(),
      time,
      name,
      dosage,
      instruction: newMed.instruction,
      status: 'Pending',
      notes: newMed.notes || 'Newly scheduled',
    };

    db.medicines.unshift(newMed);
    db.logs.unshift(newLog);
    writeDB(db);
    return sendJSON(res, 201, {
      medicine: { ...newMed, patientName },
      log: { ...newLog, patientName },
    });
  }

  // Delete Medicine
  if (pathname.startsWith('/api/medicines/') && req.method === 'DELETE') {
    const medId = pathname.replace('/api/medicines/', '');
    const med = db.medicines.find((m) => m.id === medId);
    if (!med) return sendJSON(res, 404, { error: 'Medicine not found.' });
    if (sessionUser.role !== 'doctor' && med.patientId !== sessionUser.id) {
      return sendJSON(res, 403, { error: 'Forbidden.' });
    }

    db.medicines = db.medicines.filter((m) => m.id !== medId);
    const today = getTodayISO();
    db.logs = db.logs.filter((l) => !(l.medId === medId && l.date === today && l.status === 'Pending'));
    writeDB(db);
    return sendJSON(res, 200, { ok: true });
  }

  // Quick log dose
  if (pathname === '/api/logs/quick' && req.method === 'POST') {
    const body = await parseBody(req);
    const med = db.medicines.find((m) => m.id === body.medId);
    if (!med) return sendJSON(res, 404, { error: 'Medicine not found.' });
    if (sessionUser.role !== 'doctor' && med.patientId !== sessionUser.id) {
      return sendJSON(res, 403, { error: 'Forbidden.' });
    }

    const today = getTodayISO();
    let log = db.logs.find((l) => l.medId === med.id && l.date === today);
    if (log) {
      log.status = 'Taken';
    } else {
      log = {
        id: 'log-' + Date.now(),
        medId: med.id,
        patientId: med.patientId,
        date: today,
        time: med.time,
        name: med.name,
        dosage: med.dosage,
        instruction: med.instruction,
        status: 'Taken',
        notes: 'Logged from Medicines',
      };
      db.logs.unshift(log);
    }
    writeDB(db);
    return sendJSON(res, 200, { log });
  }

  // Update dose status
  if (pathname.startsWith('/api/logs/') && req.method === 'PATCH') {
    const logId = pathname.replace('/api/logs/', '');
    const body = await parseBody(req);
    const log = db.logs.find((l) => l.id === logId);
    if (!log) return sendJSON(res, 404, { error: 'Log not found.' });
    if (sessionUser.role !== 'doctor' && log.patientId !== sessionUser.id) {
      return sendJSON(res, 403, { error: 'Forbidden.' });
    }

    if (!['Taken', 'Missed', 'Pending'].includes(body.status)) {
      return sendJSON(res, 400, { error: 'Invalid status.' });
    }
    log.status = body.status;
    writeDB(db);
    return sendJSON(res, 200, { log });
  }

  // Book Appointment
  if (pathname === '/api/appointments' && req.method === 'POST') {
    const body = await parseBody(req);
    const doctor = String(body.doctor || '').trim();
    const specialty = String(body.specialty || '').trim();
    const date = String(body.date || '').trim();
    const time = String(body.time || '').trim();
    if (!doctor || !specialty || !date || !time) {
      return sendJSON(res, 400, { error: 'Doctor, specialty, date, and time are required.' });
    }

    const targetPatientId =
      sessionUser.role === 'doctor'
        ? String(body.patientId || 'user-patient-1').trim()
        : sessionUser.id;
    const patientUser = db.users.find((u) => u.id === targetPatientId);
    const patientName = patientUser ? patientUser.name : 'Patient';

    const appt = {
      id: 'appt-' + Date.now(),
      patientId: targetPatientId,
      doctor,
      specialty,
      date,
      time,
      mode: body.mode || 'Tele-Consult',
      notes: String(body.notes || '').trim(),
      status: 'Pending',
    };
    db.appointments.unshift(appt);
    writeDB(db);
    return sendJSON(res, 201, { appointment: { ...appt, patientName } });
  }

  // Update Appointment status
  if (pathname.startsWith('/api/appointments/') && req.method === 'PATCH') {
    const apptId = pathname.replace('/api/appointments/', '');
    const body = await parseBody(req);
    const appt = db.appointments.find((a) => a.id === apptId);
    if (!appt) return sendJSON(res, 404, { error: 'Appointment not found.' });
    if (sessionUser.role !== 'doctor' && appt.patientId !== sessionUser.id) {
      return sendJSON(res, 403, { error: 'Forbidden.' });
    }

    if (!['Taken', 'Missed', 'Pending'].includes(body.status)) {
      return sendJSON(res, 400, { error: 'Invalid status.' });
    }
    appt.status = body.status;
    writeDB(db);
    return sendJSON(res, 200, { appointment: appt });
  }

  // Save reminders
  if (pathname === '/api/reminders' && req.method === 'PUT') {
    const body = await parseBody(req);
    db.reminders = {
      browser: Boolean(body.browser),
      whatsapp: Boolean(body.whatsapp),
      sms: Boolean(body.sms),
      email: Boolean(body.email),
      phone: String(body.phone || '').trim(),
      emailAddr: String(body.emailAddr || '').trim(),
    };
    writeDB(db);
    return sendJSON(res, 200, { reminders: db.reminders });
  }

  // Test reminder dispatch
  if (pathname === '/api/reminders/test' && req.method === 'POST') {
    return sendJSON(res, 200, {
      ok: true,
      dispatchedTo: {
        whatsapp: db.reminders.whatsapp ? db.reminders.phone : null,
        sms: db.reminders.sms ? db.reminders.phone : null,
        email: db.reminders.email ? db.reminders.emailAddr : null,
      },
    });
  }

  return sendJSON(res, 404, { error: 'API endpoint not found.' });
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const fullPath = path.normalize(path.join(ROOT_DIR, safePath));
  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

async function handler(req, res) {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) {
      await handleAPI(req, res, url.pathname);
    } else {
      serveStatic(req, res, url.pathname);
    }
  } catch (err) {
    sendJSON(res, 500, { error: err.message || 'Internal Server Error' });
  }
}

module.exports = handler;

if (require.main === module) {
  ensureDB();
  const server = http.createServer(handler);
  server.listen(PORT, () => {
    console.log(`CarePulse server running at http://localhost:${PORT}`);
  });
}
