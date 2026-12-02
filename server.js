require('dotenv').config();
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const SECRET = process.env.SESSION_SECRET;
if (!SECRET || SECRET.length < 32) {
  console.error('ERROR: Set SESSION_SECRET to a unique random value of at least 32 characters in .env');
  process.exit(1);
}
if (process.env.NODE_ENV === 'production' && !process.env.APP_ORIGIN) {
  console.error('ERROR: Set APP_ORIGIN to your exact public HTTPS website origin in production.');
  process.exit(1);
}
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, 'happy-steps.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('parent','tutor')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS children (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 parent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 display_name TEXT NOT NULL,
 child_class TEXT NOT NULL CHECK(child_class IN ('Nursery','LKG','UKG','Class 1','Class 2','Class 3','Class 4','Class 5')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS enquiries (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 parent_id INTEGER NOT NULL REFERENCES users(id),
 child_id INTEGER REFERENCES children(id) ON DELETE SET NULL,
 child_class TEXT NOT NULL,
 subject TEXT NOT NULL,
 format TEXT NOT NULL,
 preferred_time TEXT,
 details TEXT,
 status TEXT NOT NULL DEFAULT 'new',
 meeting_url TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS messages (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 enquiry_id INTEGER NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
 sender_id INTEGER NOT NULL REFERENCES users(id),
 body TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS support_requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 parent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 child_id INTEGER REFERENCES children(id) ON DELETE SET NULL,
 child_class TEXT NOT NULL,
 support_type TEXT NOT NULL,
 note TEXT,
 status TEXT NOT NULL DEFAULT 'received',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);
// Safe, additive migration for older versions of the project.
const enquiryColumns = db.prepare('PRAGMA table_info(enquiries)').all().map(c => c.name);
if (!enquiryColumns.includes('child_id')) db.exec('ALTER TABLE enquiries ADD COLUMN child_id INTEGER REFERENCES children(id) ON DELETE SET NULL');

const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || '';
if (adminEmail && adminPassword) {
  const exists = db.prepare('SELECT id FROM users WHERE email=?').get(adminEmail);
  if (!exists) db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'tutor')")
    .run(process.env.ADMIN_NAME || 'Happy Steps Tutor', adminEmail, bcrypt.hashSync(adminPassword, 12));
}

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use(session({
  store: new SQLiteStore({ db: 'sessions.sqlite', dir: dataDir }),
  secret: SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 1000 * 60 * 60 * 8 }
}));
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: 'draft-7', legacyHeaders: false });
const clean = (v, max = 1000) => String(v ?? '').trim().slice(0, max);
const allowedClasses = ['Nursery','LKG','UKG','Class 1','Class 2','Class 3','Class 4','Class 5'];
function requireAuth(req, res, next) { if (!req.session.user) return res.status(401).json({ error: 'Please sign in first.' }); next(); }
function requireParent(req, res, next) { if (!req.session.user || req.session.user.role !== 'parent') return res.status(403).json({ error: 'Parent/guardian account required.' }); next(); }
function requireTutor(req, res, next) { if (!req.session.user || req.session.user.role !== 'tutor') return res.status(403).json({ error: 'Tutor access only.' }); next(); }
function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }

// Notify the parent/guardian after a tutor changes a request status.
// Email contains only the request number and status, not a child's name or private notes.
async function sendParentStatusNotification(to, subject, requestId, status, requestKind) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from || !validEmail(to)) {
    console.warn(`Parent status email not sent for ${requestKind} #${requestId}: check Resend configuration and parent email.`);
    return false;
  }

  const site = (process.env.APP_ORIGIN || 'http://localhost:3000').replace(/\/$/, '');
  const text = [
    'Hello,',
    '',
    `The status of your Happy Steps Learning ${requestKind} #${requestId} has changed to: ${status}.`,
    '',
    'Please sign in to your parent/guardian account to view the latest request details.',
    site,
    '',
    'If you have questions, please use the parent portal to message the tutor.',
    '',
    'Happy Steps Learning'
  ].join('\\n');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, text })
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error(`Parent status email failed (HTTP ${response.status}): ${detail.slice(0, 400)}`);
      return false;
    }
    console.log(`Parent status email sent to ${to} for ${requestKind} #${requestId}.`);
    return true;
  } catch (error) {
    console.error('Parent status email failed:', error.message);
    return false;
  }
}

// Send private administrator alerts through Resend. Notification failures never
// cancel a parent's request; the request is saved first and the error is logged.
async function sendAdminNotification(subject, text) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const to = (process.env.ADMIN_NOTIFICATION_EMAIL || '').trim();
  if (!apiKey || !from || !validEmail(to)) {
    console.warn('Admin email notification not sent: set RESEND_API_KEY and RESEND_FROM_EMAIL in .env.');
    return false;
  }
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, text })
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error(`Admin email notification failed (HTTP ${response.status}): ${detail.slice(0, 400)}`);
      return false;
    }
    console.log(`Admin email notification sent to ${to}.`);
    return true;
  } catch (error) {
    console.error('Admin email notification failed:', error.message);
    return false;
  }
}

function sameOrigin(req, res, next) {
  const origin = req.get('origin');
  const expected = process.env.APP_ORIGIN;
  if (origin && expected && origin !== expected) return res.status(403).json({ error: 'Request origin not allowed.' });
  if (process.env.NODE_ENV === 'production' && !origin) return res.status(403).json({ error: 'Missing request origin.' });
  next();
}
app.use('/api', sameOrigin);
app.get('/api/health', (req, res) => res.json({ ok: true, service: 'Happy Steps Learning' }));

app.post('/api/register', authLimiter, async (req, res) => {
  const name = clean(req.body.name, 70), email = clean(req.body.email, 120).toLowerCase(), password = String(req.body.password || '');
  if (req.body.guardian_confirmed !== 'yes') return res.status(400).json({ error: 'Please confirm that you are a parent or legal guardian.' });
  if (name.length < 2 || !validEmail(email) || password.length < 10) return res.status(400).json({ error: 'Enter your name, a valid email and a password of at least 10 characters.' });
  try {
    const result = db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'parent')").run(name, email, await bcrypt.hash(password, 12));
    await new Promise((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve()));
    req.session.user = { id: Number(result.lastInsertRowid), name, email, role: 'parent' };
    req.session.save(err => err ? res.status(500).json({ error: 'Account created, but sign-in could not be saved. Please sign in.' }) : res.status(201).json({ user: req.session.user }));
  } catch (e) { res.status(409).json({ error: 'That email may already be registered.' }); }
});
app.post('/api/login', authLimiter, async (req, res) => {
  const email = clean(req.body.email, 120).toLowerCase(), password = String(req.body.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
  await new Promise((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve()));
  req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  req.session.save(err => err ? res.status(500).json({ error: 'Could not save your session. Please try again.' }) : res.json({ user: req.session.user }));
});
app.post('/api/logout', requireAuth, (req, res) => req.session.destroy(err => err ? res.status(500).json({ error: 'Could not sign out.' }) : res.json({ ok: true })));
app.get('/api/me', (req, res) => res.json({ user: req.session.user || null }));

// Parent-managed child profiles. Children do not receive independent login accounts.
app.get('/api/children', requireParent, (req, res) => {
  const children = db.prepare('SELECT id,display_name,child_class,created_at FROM children WHERE parent_id=? ORDER BY id DESC').all(req.session.user.id);
  res.json({ children });
});
app.post('/api/children', requireParent, (req, res) => {
  const display_name = clean(req.body.display_name, 40), child_class = clean(req.body.child_class, 30);
  if (!display_name || !allowedClasses.includes(child_class)) return res.status(400).json({ error: 'Enter a display name and select a valid class.' });
  const count = db.prepare('SELECT COUNT(*) AS total FROM children WHERE parent_id=?').get(req.session.user.id).total;
  if (count >= 10) return res.status(400).json({ error: 'You can add up to 10 child profiles.' });
  const result = db.prepare('INSERT INTO children(parent_id,display_name,child_class) VALUES(?,?,?)').run(req.session.user.id, display_name, child_class);
  res.status(201).json({ child: db.prepare('SELECT id,display_name,child_class,created_at FROM children WHERE id=?').get(Number(result.lastInsertRowid)) });
});

app.post('/api/enquiries', requireParent, (req, res) => {
  const child_class = clean(req.body.child_class, 30), subject = clean(req.body.subject, 80), format = clean(req.body.format, 60), child_id = Number(req.body.child_id) || null;
  if (!allowedClasses.includes(child_class) || !subject || !format) return res.status(400).json({ error: 'Please complete the required fields.' });
  if (child_id) {
    const child = db.prepare('SELECT id,child_class FROM children WHERE id=? AND parent_id=?').get(child_id, req.session.user.id);
    if (!child || child.child_class !== child_class) return res.status(400).json({ error: 'Choose one of your own child profiles and its matching class.' });
  }
  const preferred_time = clean(req.body.preferred_time, 100);
  const result = db.prepare('INSERT INTO enquiries(parent_id,child_id,child_class,subject,format,preferred_time,details) VALUES(?,?,?,?,?,?,?)')
    .run(req.session.user.id, child_id, child_class, subject, format, preferred_time, clean(req.body.details, 1000));
  const requestId = Number(result.lastInsertRowid);
  // Do not include a child's name or free-text description in email alerts.
  void sendAdminNotification(
    `New tutoring request #${requestId} â€“ Happy Steps Learning`,
    [
      'A parent/guardian submitted a new tutoring request.',
      '',
      `Request: #${requestId}`,
      `Parent: ${req.session.user.name}`,
      `Parent email: ${req.session.user.email}`,
      `Class: ${child_class}`,
      `Subject: ${subject}`,
      `Preferred support: ${format}`,
      `Preferred time: ${preferred_time || 'Not specified'}`,
      '',
      'Sign in to your Happy Steps Learning tutor dashboard to review it.'
    ].join('\n')
  );
  res.status(201).json({ id: requestId });
});
app.get('/api/enquiries', requireAuth, (req, res) => {
  const rows = req.session.user.role === 'tutor'
    ? db.prepare('SELECT e.*,u.name AS parent_name,u.email AS parent_email,c.display_name AS child_name FROM enquiries e JOIN users u ON u.id=e.parent_id LEFT JOIN children c ON c.id=e.child_id ORDER BY e.id DESC').all()
    : db.prepare('SELECT e.*,c.display_name AS child_name FROM enquiries e LEFT JOIN children c ON c.id=e.child_id WHERE e.parent_id=? ORDER BY e.id DESC').all(req.session.user.id);
  res.json({ enquiries: rows });
});
app.get('/api/enquiries/:id/messages', requireAuth, (req, res) => {
  const id = Number(req.params.id), enquiry = db.prepare('SELECT * FROM enquiries WHERE id=?').get(id);
  if (!enquiry || (req.session.user.role !== 'tutor' && enquiry.parent_id !== req.session.user.id)) return res.status(404).json({ error: 'Enquiry not found.' });
  res.json({ messages: db.prepare('SELECT m.id,m.body,m.created_at,u.name,u.role FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.enquiry_id=? ORDER BY m.id').all(id) });
});
app.post('/api/enquiries/:id/messages', requireAuth, (req, res) => {
  const id = Number(req.params.id), body = clean(req.body.body, 1500), enquiry = db.prepare('SELECT * FROM enquiries WHERE id=?').get(id);
  if (!enquiry || (req.session.user.role !== 'tutor' && enquiry.parent_id !== req.session.user.id)) return res.status(404).json({ error: 'Enquiry not found.' });
  if (!body) return res.status(400).json({ error: 'Write a message first.' });
  const result = db.prepare('INSERT INTO messages(enquiry_id,sender_id,body) VALUES(?,?,?)').run(id, req.session.user.id, body);
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
app.patch('/api/enquiries/:id', requireTutor, (req, res) => {
  const id = Number(req.params.id), status = clean(req.body.status, 30), meeting = clean(req.body.meeting_url, 500);
  const allowed = ['new','contacted','scheduled','completed','closed'];
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid request ID.' });
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  if (meeting && !/^https:\/\/(meet\.google\.com|zoom\.us|teams\.microsoft\.com|whereby\.com|meet\.jit\.si)\//i.test(meeting)) return res.status(400).json({ error: 'Use a recognised HTTPS meeting link.' });

  const enquiry = db.prepare('SELECT e.id,e.status,u.email AS parent_email FROM enquiries e JOIN users u ON u.id=e.parent_id WHERE e.id=?').get(id);
  if (!enquiry) return res.status(404).json({ error: 'Enquiry not found.' });

  db.prepare('UPDATE enquiries SET status=?,meeting_url=? WHERE id=?').run(status, meeting || null, id);

  if (enquiry.status !== status) {
    void sendParentStatusNotification(
      enquiry.parent_email,
      `Tutoring request #${id} status update â€“ Happy Steps Learning`,
      id,
      status,
      'tutoring request'
    );
  }
  res.json({ ok: true });
});

// Need-based learning support. Collect only minimal, non-sensitive information.
app.post('/api/support-requests', requireParent, (req, res) => {
  const child_class = clean(req.body.child_class, 30), support_type = clean(req.body.support_type, 50), child_id = Number(req.body.child_id) || null;
  const allowedTypes = ['Free learning support','Reduced-fee learning support','Girlsâ€™ education support','Please discuss options'];
  if (!allowedClasses.includes(child_class) || !allowedTypes.includes(support_type)) return res.status(400).json({ error: 'Please select a valid class and support type.' });
  if (child_id) {
    const child = db.prepare('SELECT id,child_class FROM children WHERE id=? AND parent_id=?').get(child_id, req.session.user.id);
    if (!child || child.child_class !== child_class) return res.status(400).json({ error: 'Choose one of your own child profiles and its matching class.' });
  }
  const count = db.prepare("SELECT COUNT(*) AS total FROM support_requests WHERE parent_id=? AND status NOT IN ('closed','declined')").get(req.session.user.id).total;
  if (count >= 3) return res.status(400).json({ error: 'You already have three open support requests. Please message the tutor about an existing request.' });
  const note = clean(req.body.note, 500);
  const result = db.prepare('INSERT INTO support_requests(parent_id,child_id,child_class,support_type,note) VALUES(?,?,?,?,?)').run(req.session.user.id, child_id, child_class, support_type, note);
  const requestId = Number(result.lastInsertRowid);
  // Keep potentially sensitive family circumstances out of email notifications.
  void sendAdminNotification(
    `New learning support request #${requestId} â€“ Happy Steps Learning`,
    [
      'A parent/guardian submitted a learning support request.',
      '',
      `Request: #${requestId}`,
      `Parent: ${req.session.user.name}`,
      `Parent email: ${req.session.user.email}`,
      `Class: ${child_class}`,
      `Support requested: ${support_type}`,
      '',
      'Please sign in to your Happy Steps Learning tutor dashboard to review the request privately.'
    ].join('\n')
  );
  res.status(201).json({ id: requestId });
});
app.get('/api/support-requests', requireAuth, (req, res) => {
  const rows = req.session.user.role === 'tutor'
    ? db.prepare('SELECT s.*,u.name AS parent_name,u.email AS parent_email,c.display_name AS child_name FROM support_requests s JOIN users u ON u.id=s.parent_id LEFT JOIN children c ON c.id=s.child_id ORDER BY s.id DESC').all()
    : db.prepare('SELECT s.*,c.display_name AS child_name FROM support_requests s LEFT JOIN children c ON c.id=s.child_id WHERE s.parent_id=? ORDER BY s.id DESC').all(req.session.user.id);
  res.json({ requests: rows });
});
app.patch('/api/support-requests/:id', requireTutor, (req, res) => {
  const id = Number(req.params.id), status = clean(req.body.status, 30);
  const allowed = ['received','reviewing','approved','waitlist','declined','closed'];
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid request ID.' });
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid support request status.' });

  const request = db.prepare('SELECT s.id,s.status,u.email AS parent_email FROM support_requests s JOIN users u ON u.id=s.parent_id WHERE s.id=?').get(id);
  if (!request) return res.status(404).json({ error: 'Support request not found.' });

  db.prepare('UPDATE support_requests SET status=? WHERE id=?').run(status, id);

  if (request.status !== status) {
    void sendParentStatusNotification(
      request.parent_email,
      `Learning support request #${id} status update â€“ Happy Steps Learning`,
      id,
      status,
      'learning support request'
    );
  }
  res.json({ ok: true });
});

app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Something went wrong. Please try again.' }); });
app.listen(PORT, '0.0.0.0', () => console.log(`Happy Steps Learning running on http://localhost:${PORT}`));

