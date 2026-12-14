'use strict';
// Daliessa Academy — HTTP server & API (Node built-in modules only)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const tls = require('node:tls');
const { URL } = require('node:url');
const { db, ready, hashPassword, verifyPassword, verifyPasswordAsync, DB_PATH, normMonth } = require('./db');
const { restore } = require('./restore');
const { fixAttendanceTz } = require('./fix-attendance-tz');
const store = require('./storage');
const { writeZip } = require('./zip');
const webauthn = require('./webauthn');
const rights = require('./rights');
const { ROUTES } = require('./access');
const { can, level, onlyOwn, seesClients, seesMoney } = rights;

// Sending mail. A serverless function usually cannot open a raw socket on port
// 465, so where RESEND_API_KEY is set the mail goes over plain HTTPS instead;
// the SMTP path below still serves a host that allows the connection.
async function sendMail({ user, pass, to, subject, text }) {
  if (process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM || 'Dalia Bassel Couture <onboarding@resend.dev>', to: [to], subject, text }),
    });
    if (!r.ok) throw new Error('Email failed: ' + (await r.text()).slice(0, 200));
    return;
  }
  if (!user || !pass) throw new Error('Email is not configured');
  return smtpSend({ user, pass, to, subject, text });
}

// Minimal SMTP-over-TLS sender (Gmail: smtp.gmail.com:465), no dependencies.
function smtpSend({ user, pass, to, subject, text }) {
  return new Promise((resolve, reject) => {
    const body = `From: Dalia Bassel Couture <${user}>\r\nTo: <${to}>\r\nSubject: ${subject}\r\n`
      + `MIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${String(text).replace(/\r?\n/g, '\r\n')}\r\n.`;
    const seq = [
      { cmd: 'EHLO localhost', expect: 250 },
      { cmd: 'AUTH LOGIN', expect: 334 },
      { cmd: Buffer.from(user).toString('base64'), expect: 334 },
      { cmd: Buffer.from(pass).toString('base64'), expect: 235 },
      { cmd: `MAIL FROM:<${user}>`, expect: 250 },
      { cmd: `RCPT TO:<${to}>`, expect: 250 },
      { cmd: 'DATA', expect: 354 },
      { cmd: body, expect: 250 },
      { cmd: 'QUIT', expect: 221 },
    ];
    const socket = tls.connect({ host: 'smtp.gmail.com', port: 465, servername: 'smtp.gmail.com' });
    socket.setEncoding('utf8');
    let i = -1, buf = '', done = false;
    const finish = (err) => { if (done) return; done = true; try { socket.end(); } catch (_) {} err ? reject(err) : resolve(); };
    socket.setTimeout(20000, () => finish(new Error('smtp timeout')));
    socket.on('error', (e) => finish(e));
    socket.on('data', (chunk) => {
      buf += chunk;
      const lines = buf.split('\r\n').filter(Boolean);
      const last = lines[lines.length - 1];
      if (!/^\d{3} /.test(last || '')) return; // wait for the final (space) reply line
      const code = parseInt(last.slice(0, 3), 10);
      buf = '';
      if (i === -1) { if (code !== 220) return finish(new Error('greeting ' + last)); i = 0; socket.write(seq[0].cmd + '\r\n'); return; }
      if (code !== seq[i].expect) return finish(new Error(`SMTP step ${i}: ${last}`));
      i++;
      if (i < seq.length) socket.write(seq[i].cmd + '\r\n'); else finish();
    });
  });
}

const PORT = process.env.PORT || 4000;
const PUBLIC_DIR = path.join(__dirname, 'public');
// UPLOAD_DIR is configurable so a hosting volume (e.g. Railway) can persist images across deploys
const UPLOAD_DIR = store.UPLOAD_DIR;

// Typed back by the admin before anything is wiped wholesale.
const PURGE_PHRASE = 'DELETE ALL DRESSES';

// Resolve a stored image name to a file, confined to UPLOAD_DIR so a stored value
// can never reach outside it. Returns null for anything that would escape.
function uploadPath(stored) {
  const name = path.basename(String(stored || '').replace(/^\/?uploads\//, ''));
  if (!name || name === '.' || name === '..') return null;
  const full = path.resolve(UPLOAD_DIR, name);
  return full.startsWith(path.resolve(UPLOAD_DIR) + path.sep) ? full : null;
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mov': 'video/quicktime', '.woff2': 'font/woff2',
  // robots.txt and sitemap.xml: a crawler that is served these as a download
  // may not read them at all
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
};

// ---------- helpers ----------
function send(res, code, data, headers = {}) {
  const body = typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 60 * 1024 * 1024) { reject(new Error('too large')); req.destroy(); } chunks.push(c); });
    req.on('end', () => { try { const s = Buffer.concat(chunks).toString('utf8'); resolve(s ? JSON.parse(s) : {}); } catch (e) { resolve({}); } });
    req.on('error', reject);
  });
}
function parseCookies(req) {
  const out = {}; const h = req.headers.cookie; if (!h) return out;
  h.split(';').forEach((p) => { const i = p.indexOf('='); if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
// A sign-in lasts 30 days, the same as the cookie that carries it.
const SESSION_DAYS = 30;
async function getUser(req) {
  const token = parseCookies(req).sid;
  if (!token) return null;
  const s = await db.prepare('SELECT * FROM sessions WHERE token=?').get(token);
  if (!s) return null;
  // The browser forgets the cookie after 30 days; the server forgets it too, so
  // a copied token stops working on its own.
  if (Date.parse(String(s.created_at).replace(' ', 'T') + 'Z') < Date.now() - SESSION_DAYS * 864e5) {
    await db.prepare('DELETE FROM sessions WHERE token=?').run(token);
    return null;
  }
  // Her own hours travel with her, so the check-in screen measures her day the
  // way the salary sheet does rather than against the studio's nine o'clock.
  const u = await db.prepare('SELECT id,name,email,phone,role,round_id,group_id,job_title,base_salary,hire_date,active,avatar,off_days,unpaid_off_days,shift_start,shift_end,rights FROM users WHERE id=?').get(s.user_id);
  // Someone taken off the team is out at once, not when her cookie runs out.
  if (!u || !u.active) return null;
  // What she may do, worked out once per request: her role's preset with the
  // admin's changes for her on top (rights.js).
  u.rights_custom = !!u.rights;
  u.rights = rights.effectiveRights(u);
  return u;
}

// Open a session and return the cookie that carries it. Secure whenever the
// page came over https, so the cookie never travels unencrypted.
async function startSession(req, userId) {
  const token = crypto.randomBytes(24).toString('hex');
  await db.prepare('INSERT INTO sessions (token,user_id) VALUES (?,?)').run(token, userId);
  const https = (String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || (req.socket.encrypted ? 'https' : 'http')) === 'https';
  return `sid=${token}; HttpOnly; Path=/; Max-Age=${SESSION_DAYS * 86400}; SameSite=Lax${https ? '; Secure' : ''}`;
}
// Sign someone out everywhere (a new password, a deactivated account), keeping
// the device that made the change signed in if it is hers.
async function endSessions(userId, keepToken) {
  if (keepToken) await db.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').run(userId, keepToken);
  else await db.prepare('DELETE FROM sessions WHERE user_id=?').run(userId);
}

// ---------- guessing limits ----------
// Counted in the database, not in memory, so it holds across restarts and
// across every server instance.
function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';
}
// true when this key has used up its tries for the window
async function throttled(key, max, minutes) {
  const r = await db.prepare('SELECT count, window_start FROM auth_throttle WHERE key=?').get(key);
  if (!r) return false;
  if (Date.parse(r.window_start) < Date.now() - minutes * 60000) return false;
  return r.count >= max;
}
async function throttleHit(key, minutes) {
  const r = await db.prepare('SELECT count, window_start FROM auth_throttle WHERE key=?').get(key);
  const fresh = !r || Date.parse(r.window_start) < Date.now() - minutes * 60000;
  if (fresh) await db.prepare('INSERT INTO auth_throttle (key,count,window_start) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=1, window_start=excluded.window_start').run(key, new Date().toISOString());
  else await db.prepare('UPDATE auth_throttle SET count=count+1 WHERE key=?').run(key);
}
async function throttleClear(key) { await db.prepare('DELETE FROM auth_throttle WHERE key=?').run(key); }
const TOO_MANY = 'Too many tries. Wait 15 minutes and try again.';
// Save a base64 data URL (or raw base64) to uploads, return filename
async function saveImage(dataUrl, fallbackExt = '.jpg') {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  let ext = fallbackExt, b64 = dataUrl;
  const m = dataUrl.match(/^data:([^;]+);base64,(.*)$/s);
  if (m) {
    b64 = m[2];
    const map = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif', 'video/mp4': '.mp4', 'video/quicktime': '.mov', 'video/webm': '.webm' };
    ext = map[m[1]] || fallbackExt;
  }
  return store.save(Buffer.from(b64, 'base64'), ext);
}
// If a field looks like a base64 upload, store it and return the filename; otherwise pass through
async function maybeImage(val) {
  if (typeof val === 'string' && val.startsWith('data:')) return await saveImage(val);
  return val || null;
}
// Where the cover photo sits in the card's crop. It is written straight into a
// style attribute, so only a bare "<x>% <y>%" is allowed through.
function coverPos(val) {
  if (val == null) return null;
  const m = String(val).trim().match(/^(\d{1,3}(?:\.\d+)?)%\s+(\d{1,3}(?:\.\d+)?)%$/);
  if (!m) return null;
  const clamp = (n) => Math.min(100, Math.max(0, Number(n)));
  return `${clamp(m[1])}% ${clamp(m[2])}%`;
}
// A pasted video link, kept only if it is a real http(s) address — the page drops
// it into an iframe or an anchor, so javascript: and data: must never get through.
function videoLink(val) {
  const s = String(val || '').trim();
  if (!s) return null;
  let u; try { u = new URL(s); } catch (e) { return null; }
  return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : null;
}

// ---- notifications ----
// Drop a notification for one recipient. o = {type,title,body,link_page,link_id,image,actor_name}
async function notify(userId, o = {}) {
  if (!userId) return;
  try {
    await db.prepare('INSERT INTO notifications (user_id,type,title,body,link_page,link_id,image,actor_name) VALUES (?,?,?,?,?,?,?,?)')
      .run(Number(userId), o.type || null, o.title || null, o.body || null, o.link_page || null, o.link_id || null, o.image || null, o.actor_name || null);
  } catch (e) { /* never let a notification failure break the main action */ }
}
// Notify every active user in the given role(s), skipping the actor.
async function notifyRoles(roles, o = {}, exceptId) {
  const rs = Array.isArray(roles) ? roles : [roles];
  if (!rs.length) return;
  const ph = rs.map(() => '?').join(',');
  try {
    const rows = await db.prepare(`SELECT id FROM users WHERE active=1 AND role IN (${ph})`).all(...rs);
    for (const u of rows) if (u.id !== exceptId) await notify(u.id, o);
  } catch (e) {}
}
// Notify every active user who passes pred(u), skipping the actor. Unlike
// notifyRoles it loads each person's rights, so a name or a photo goes only to
// whoever may see it now; o may be a function of the recipient, to word it for her.
async function notifyWho(pred, o, exceptId) {
  try {
    const rows = await db.prepare('SELECT id,role,rights FROM users WHERE active=1').all();
    for (const u of rows) {
      if (u.id === exceptId || !pred(u)) continue;
      await notify(u.id, typeof o === 'function' ? o(u) : o);
    }
  } catch (e) {}
}
// Notify every active user (used for new Feed/Highlight drops), skipping the actor.
async function notifyAll(o = {}, exceptId) {
  try {
    const rows = await db.prepare('SELECT id FROM users WHERE active=1').all();
    for (const u of rows) if (u.id !== exceptId) await notify(u.id, o);
  } catch (e) {}
}
function money0(n) { return (Number(n) || 0).toLocaleString('en-US') + ' EGP'; }
/* "2026-09" as "September 2026" — a month somebody reads rather than decodes. */
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
function monthName(ym) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
  return m ? `${MONTH_NAMES[Number(m[2]) - 1] || m[2]} ${m[1]}` : 'this month';
}

// ---- time / weekday helpers (payroll) ----
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
function hm2min(s) { if (!s) return 0; const p = String(s).split(':'); return (Number(p[0]) || 0) * 60 + (Number(p[1]) || 0); }
function min2hm(m) { const x = Math.max(0, Math.round(m)); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; }
function weekdayOf(dateStr) { const d = new Date(String(dateStr).slice(0, 10) + 'T00:00:00Z'); return WEEKDAYS[d.getUTCDay()]; }

// ---------- API ----------
const api = {};

// -- auth --
// Count a sign-in, however she got in
async function markLogin(userId) {
  try {
    await db.prepare(`UPDATE users SET login_count=COALESCE(login_count,0)+1,
      first_login=COALESCE(first_login, datetime('now')), last_login=datetime('now') WHERE id=?`).run(userId);
  } catch (e) { /* never block a sign-in over a counter */ }
}
api['POST /api/login'] = async (req, res) => {
  const b = await readBody(req);
  const email = String(b.email || '').trim().toLowerCase();
  const kEmail = 'login:email:' + email, kIp = 'login:ip:' + clientIp(req);
  // 8 wrong passwords for one email, or 20 from one address, in 15 minutes
  if (await throttled(kEmail, 8, 15) || await throttled(kIp, 20, 15)) return send(res, 429, { error: TOO_MANY });
  const u = await db.prepare('SELECT * FROM users WHERE lower(email)=?').get(email);
  // One answer for every failure — no account, switched off, invited and not yet
  // claimed, or a wrong password — so the sign-in box cannot be used to find out
  // which emails the studio has added. The invite hint is part of that one answer,
  // and every failure counts against the throttle.
  if (!u || !u.active || u.invited || !(await verifyPasswordAsync(b.password || '', u.password_hash))) {
    await throttleHit(kEmail, 15); await throttleHit(kIp, 15);
    return send(res, 401, { error: 'Wrong email or password. If the studio added you, open the invite link they sent you to choose your password.' });
  }
  await throttleClear(kEmail);
  const cookie = await startSession(req, u.id);
  await markLogin(u.id);
  send(res, 200, { ok: true, user: { id: u.id, name: u.name, role: u.role } }, { 'Set-Cookie': cookie });
};
// ================= FACE ID / FINGERPRINT SIGN-IN =================
// The device checks the face or the finger and signs a challenge with a key it
// keeps in hardware. Nothing about the face reaches this server, and what is
// stored here — a public key — cannot sign anything.
//
// A passkey belongs to one domain, so the name is read off the request rather
// than fixed: a key made on the Railway address will not work on the Vercel one,
// and each has to be set up where it is used.
function rpFor(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0];
  const proto = String(req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http')).split(',')[0];
  const port = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[1];
  // Only the exact page the browser is on counts as the origin it signed for.
  const origins = [`${proto}://${host}${port ? ':' + port : ''}`];
  return { rpId: host, origins };
}

async function issueChallenge(kind, userId) {
  const challenge = webauthn.newChallenge();
  await db.prepare('INSERT INTO webauthn_challenges (challenge,user_id,kind,expires_at) VALUES (?,?,?,?)')
    .run(challenge, userId || null, kind, new Date(Date.now() + 5 * 60000).toISOString());
  // Opportunistic sweep; there is no scheduler here and these are tiny.
  await db.prepare("DELETE FROM webauthn_challenges WHERE expires_at < datetime('now')").run();
  return challenge;
}

// Take a challenge once. Returning it to the pool is never right: that is what
// would let the same signature be presented twice.
async function spendChallenge(challenge, kind) {
  const row = await db.prepare('SELECT * FROM webauthn_challenges WHERE challenge=? AND kind=?').get(String(challenge || ''), kind);
  if (row) await db.prepare('DELETE FROM webauthn_challenges WHERE challenge=?').run(row.challenge);
  if (!row || new Date(row.expires_at).getTime() < Date.now()) return null;
  return row;
}

api['POST /api/passkey/register/start'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  const { rpId } = rpFor(req);
  const challenge = await issueChallenge('create', user.id);
  const existing = await db.prepare('SELECT cred_id FROM credentials WHERE user_id=?').all(user.id);
  send(res, 200, {
    challenge,
    rp: { id: rpId, name: 'Dalia Bassel Couture' },
    // The handle identifies the account to the device and is shown in its own
    // passkey list; the row id does that without putting an email in there.
    user: { id: Buffer.from(String(user.id)).toString('base64url'), name: user.email || String(user.id), displayName: user.name },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
    excludeCredentials: existing.map((c) => ({ type: 'public-key', id: c.cred_id })),
    timeout: 120000,
    attestation: 'none',
  });
};

api['POST /api/passkey/register/finish'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  const b = await readBody(req);
  const { rpId, origins } = rpFor(req);
  const row = await spendChallenge(b.challenge, 'create');
  if (!row || row.user_id !== user.id) return send(res, 400, { error: 'That sign-in attempt has expired. Try again.' });
  let reg;
  try { reg = webauthn.verifyRegistration({ response: b.response || {}, challenge: row.challenge, rpId, origins }); }
  catch (e) { return send(res, 400, { error: e.message }); }
  const taken = await db.prepare('SELECT user_id FROM credentials WHERE cred_id=?').get(reg.credentialId);
  if (taken) return send(res, 409, { error: 'This device is already set up.' });
  await db.prepare('INSERT INTO credentials (user_id,cred_id,public_key,sign_count,label,rp_id) VALUES (?,?,?,?,?,?)')
    .run(user.id, reg.credentialId, JSON.stringify(reg.jwk), reg.signCount, deviceLabel(req), rpId);
  send(res, 200, { ok: true });
};

// A name for the row, so "forget that phone" is a thing the owner can actually do.
function deviceLabel(req) {
  const ua = String(req.headers['user-agent'] || '');
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Macintosh/i.test(ua)) return 'Mac';
  if (/Android/i.test(ua)) return 'Android phone';
  if (/Windows/i.test(ua)) return 'Windows PC';
  return 'This device';
}

api['POST /api/passkey/login/start'] = async (req, res) => {
  const { rpId } = rpFor(req);
  // Signed-out and public, so it is limited per address like the password box.
  const kIp = 'passkey:ip:' + clientIp(req);
  if (await throttled(kIp, 20, 15)) return send(res, 429, { error: TOO_MANY });
  await throttleHit(kIp, 15);
  // The device offers whatever key it holds for this site. An email is no
  // longer turned into that account's key list: the answer would tell anyone
  // which emails have an account here (the finish step finds the key by its id).
  const challenge = await issueChallenge('get', null);
  send(res, 200, { challenge, rpId, allowCredentials: [], userVerification: 'required', timeout: 120000 });
};

api['POST /api/passkey/login/finish'] = async (req, res) => {
  const b = await readBody(req);
  const { rpId, origins } = rpFor(req);
  const row = await spendChallenge(b.challenge, 'get');
  if (!row) return send(res, 401, { error: 'That sign-in attempt has expired. Try again.' });
  const cred = await db.prepare('SELECT * FROM credentials WHERE cred_id=?').get(String((b.response || {}).id || b.id || ''));
  if (!cred) return send(res, 401, { error: 'This device is not set up for sign-in yet.' });
  const u = await db.prepare('SELECT * FROM users WHERE id=?').get(cred.user_id);
  if (!u || !u.active) return send(res, 401, { error: 'No account' });
  try {
    const out = webauthn.verifyAssertion({
      response: b.response || {}, challenge: row.challenge, rpId, origins,
      jwk: JSON.parse(cred.public_key), storedCount: cred.sign_count,
    });
    await db.prepare("UPDATE credentials SET sign_count=?, last_used=datetime('now') WHERE id=?").run(out.signCount, cred.id);
  } catch (e) { return send(res, 401, { error: e.message }); }
  const cookie = await startSession(req, u.id);
  await markLogin(u.id);
  send(res, 200, { ok: true, user: { id: u.id, name: u.name, role: u.role } }, { 'Set-Cookie': cookie });
};

// What this account has set up, and taking one away.
api['GET /api/passkeys'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  const { rpId } = rpFor(req);
  const rows = await db.prepare('SELECT id,label,rp_id,created_at,last_used FROM credentials WHERE user_id=? ORDER BY id DESC').all(user.id);
  // One made on the old address cannot be used on this one; say so rather than
  // leaving a key that silently never works.
  send(res, 200, rows.map((r) => ({ ...r, usable_here: !r.rp_id || r.rp_id === rpId })));
};

api['DELETE /api/passkeys/:id'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  const r = await db.prepare('DELETE FROM credentials WHERE id=? AND user_id=?').run(params.id, user.id);
  send(res, 200, { ok: true, removed: r.changes });
};

api['POST /api/logout'] = async (req, res) => {
  const token = parseCookies(req).sid;
  if (token) await db.prepare('DELETE FROM sessions WHERE token=?').run(token);
  send(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; Path=/; Max-Age=0' });
};
api['GET /api/me'] = async (req, res, user) => send(res, 200, { user });

// -- passwordless email OTP login --
api['POST /api/otp/request'] = async (req, res) => {
  const b = await readBody(req);
  const email = (b.email || '').trim().toLowerCase();
  if (!email) return send(res, 400, { error: 'Email is required' });
  const gUser = process.env.GMAIL_USER, gPass = process.env.GMAIL_APP_PASSWORD;
  if (!gUser || !gPass) return send(res, 503, { error: 'Email sign-in is not set up yet' });
  // 3 codes per email and 10 per address every 15 minutes: enough to retry,
  // not enough to flood someone's inbox.
  const kEmail = 'otp-req:email:' + email, kIp = 'otp-req:ip:' + clientIp(req);
  if (await throttled(kEmail, 3, 15) || await throttled(kIp, 10, 15)) return send(res, 429, { error: TOO_MANY });
  await throttleHit(kEmail, 15); await throttleHit(kIp, 15);
  const u = await db.prepare('SELECT * FROM users WHERE lower(email)=?').get(email);
  // The same answer whether or not the email has an account, so this cannot be
  // used to find out who studies or works at the studio.
  if (!u || !u.active) return send(res, 200, { ok: true });
  const code = String(crypto.randomInt(100000, 1000000));
  const expires = new Date(Date.now() + 10 * 60000).toISOString();
  await db.prepare('INSERT INTO otps (email,code,expires_at,attempts) VALUES (?,?,?,0) ON CONFLICT(email) DO UPDATE SET code=excluded.code,expires_at=excluded.expires_at,attempts=0').run(email, code, expires);
  try {
    await sendMail({ user: gUser, pass: gPass, to: email, subject: 'Dalia Bassel — your login code', text: `Your Dalia Bassel login code is: ${code}\n\nIt expires in 10 minutes.` });
  } catch (e) { console.error('OTP email failed:', e.message); return send(res, 502, { error: 'Could not send the email — check the mail settings' }); }
  send(res, 200, { ok: true });
};
api['POST /api/otp/verify'] = async (req, res) => {
  const b = await readBody(req);
  const email = (b.email || '').trim().toLowerCase();
  const code = String(b.code || '').trim();
  const kIp = 'otp-verify:ip:' + clientIp(req);
  if (await throttled(kIp, 20, 15)) return send(res, 429, { error: TOO_MANY });
  const row = await db.prepare('SELECT * FROM otps WHERE email=?').get(email);
  if (!row) { await throttleHit(kIp, 15); return send(res, 401, { error: 'Invalid code' }); }
  if (new Date(row.expires_at).getTime() < Date.now()) return send(res, 401, { error: 'The code has expired' });
  if (row.code !== code) {
    await throttleHit(kIp, 15);
    // five wrong tries and the code is gone: a new one has to be asked for
    if ((row.attempts || 0) + 1 >= 5) {
      await db.prepare('DELETE FROM otps WHERE email=?').run(email);
      return send(res, 401, { error: 'Too many wrong codes. Ask for a new code.' });
    }
    await db.prepare('UPDATE otps SET attempts=COALESCE(attempts,0)+1 WHERE email=?').run(email);
    return send(res, 401, { error: 'Invalid code' });
  }
  const u = await db.prepare('SELECT * FROM users WHERE lower(email)=?').get(email);
  if (!u || !u.active) return send(res, 401, { error: 'No account' });
  await db.prepare('DELETE FROM otps WHERE email=?').run(email);
  // the code reached her at that address, so the email is proven hers
  await db.prepare('UPDATE users SET email_verified=1 WHERE id=?').run(u.id);
  const cookie = await startSession(req, u.id);
  await markLogin(u.id);
  send(res, 200, { ok: true, user: { id: u.id, name: u.name, role: u.role } }, { 'Set-Cookie': cookie });
};
api['POST /api/register'] = async (req, res) => {
  const b = await readBody(req);
  if (!b.name || !b.email || !b.password) return send(res, 400, { error: 'All fields are required' });
  const email = String(b.email).trim().toLowerCase();
  if (String(b.password).length < 8) return send(res, 400, { error: 'Choose a password of at least 8 characters' });
  const kIp = 'register:ip:' + clientIp(req);
  if (await throttled(kIp, 10, 60)) return send(res, 429, { error: 'Too many new accounts from here. Try again in an hour.' });
  await throttleHit(kIp, 60);
  try {
    // The studio adds a student's or client's email in advance. That account is
    // claimed only through her personal invite link: signing up with the same
    // email used to claim it, which let anyone who knew the email take it over.
    const invitee = await db.prepare('SELECT id FROM users WHERE lower(email)=? AND invited=1').get(email);
    let uid;
    if (invitee) {
      return send(res, 409, { error: 'The studio has already set up an account for this email. Open the invite link the studio sent you, or ask the studio for a new one.' });
    } else {
      const taken = await db.prepare('SELECT id FROM users WHERE lower(email)=?').get(email);
      if (taken) return send(res, 400, { error: 'Email already in use' });
      // an email the studio does not know yet joins as a visitor
      const r = await db.prepare('INSERT INTO users (name,email,password_hash,role,avatar) VALUES (?,?,?,?,?)')
        .run(b.name, email, hashPassword(b.password), 'visitor', await maybeImage(b.avatar));
      uid = r.lastInsertRowid;
    }
    send(res, 200, { ok: true }, { 'Set-Cookie': await startSession(req, uid) });
  } catch (e) { send(res, 400, { error: e.message.includes('UNIQUE') ? 'Email already in use' : e.message }); }
};
api['PUT /api/profile'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  const b = await readBody(req);
  const cur = await db.prepare('SELECT * FROM users WHERE id=?').get(user.id);
  // A new password needs the current one: a phone left unlocked for a minute
  // must not be enough to take the account for good.
  if (b.password) {
    if (String(b.password).length < 8) return send(res, 400, { error: 'Choose a password of at least 8 characters' });
    const kUser = 'pwchange:user:' + user.id;
    if (await throttled(kUser, 5, 15)) return send(res, 429, { error: TOO_MANY });
    if (!(await verifyPasswordAsync(b.current_password || '', cur.password_hash))) {
      await throttleHit(kUser, 15);
      return send(res, 400, { error: 'Your current password is not right' });
    }
  }
  await db.prepare('UPDATE users SET name=?,phone=? WHERE id=?').run(b.name ?? cur.name, b.phone ?? cur.phone, user.id);
  if (b.password) {
    await db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(b.password), user.id);
    await endSessions(user.id, parseCookies(req).sid); // other phones sign in again; this one stays in
  }
  if (b.avatar !== undefined) await db.prepare('UPDATE users SET avatar=? WHERE id=?').run(await maybeImage(b.avatar), user.id);
  send(res, 200, { ok: true });
};

// -- generic guards --
// Permissions are rights (access.js + need() below), never the role. What is
// left here reads the role as a FACT about the person: only someone who works
// at the studio has a shift, a salary, leave or absences of her own to ask
// about. A student or a client has none, whatever rights she is given.
const EMPLOYEE_ROLES = ['admin', 'manager', 'staff'];
function requireEmployee(user, res) { if (!user || !EMPLOYEE_ROLES.includes(user.role)) { send(res, 403, { error: 'forbidden' }); return false; } return true; }
function requireAuth(user, res) { if (!user) { send(res, 401, { error: 'unauthorized' }); return false; } return true; }
// The per-app right a step inside a route needs (see rights.js). The route's
// own gate in access.js is the minimum; this is for the stricter parts of it.
function need(user, res, app, lv) {
  if (!can(user, app, lv)) { send(res, user ? 403 : 401, { error: user ? 'forbidden' : 'unauthorized' }); return false; }
  return true;
}
// Who may add, edit or send an invite link to an account of this role. A
// student or a client is the academy's business; an employee is HR's; a
// manager, an admin or a visitor's account is the studio settings' — those
// accounts carry power, or are the public, so only the owner touches them.
function canManageRole(user, role) {
  if (role === 'trainee') return can(user, 'academy', 'edit');
  // a client's account carries her name, phone and email: whoever may not see
  // clients may not add, edit or mint her a link either
  if (role === 'customer') return can(user, 'academy', 'edit') && seesClients(user);
  if (role === 'staff') return can(user, 'hr', 'edit');
  return can(user, 'settings', 'full');
}
// Does this account carry more power than the caller? Her role says who looks
// after her, but the owner may have raised her rights by hand. Whoever resets
// her password, changes her email, switches her on or off, or makes her a
// set-password link could sign in as her, so that is only for someone holding
// at least every right she has (or the owner, settings Full).
function outranks(target, user) {
  if (can(user, 'settings', 'full')) return false;
  const t = rights.effectiveRights(target);
  if (!t) return false;
  return Object.entries(t.apps).some(([app, lv]) => !can(user, app, lv))
    || (t.clients && !seesClients(user)) || (t.money && !seesMoney(user));
}

// A seamstress needs the garment — its photos, its measurements, when it is due.
// She has no reason to know whose it is, so who the client is never leaves the
// server for a staff account: not the name, the phone, the notes, her account,
// nor when she is coming in for a fitting. Stripped here rather than hidden in
// the page, so it is gone from the response too.
function stripClient(d) {
  delete d.customer_name; delete d.phone; delete d.note;
  delete d.customer_user_id; delete d.client_access; delete d.brief;
  d.fittings = [];
  return d;
}

// ================= ADMIN: USERS / STUDENTS =================
api['GET /api/users'] = async (req, res, user, url) => {
  // academy View may read the people list (money stripped below); HR View
  // without the academy sees only the team
  if (!can(user, 'academy', 'view') && !can(user, 'hr', 'view')) return send(res, 403, { error: 'forbidden' });
  const role = url.searchParams.get('role');
  const round = url.searchParams.get('round_id');
  let q = 'SELECT id,name,email,phone,role,round_id,group_id,job_title,base_salary,hire_date,active,governorate,country,off_days,unpaid_off_days,left_on,created_at,invited FROM users WHERE 1=1';
  const args = [];
  if (role) { q += ' AND role=?'; args.push(role); }
  if (round) { q += ' AND round_id=?'; args.push(round); }
  if (!can(user, 'academy', 'view')) q += " AND role IN ('staff','manager','admin')";
  // Clients are off the list for whoever may not see clients — otherwise the
  // names and phone numbers kept out of the dress would simply be read here instead.
  if (!seesClients(user)) q += " AND role<>'customer'";
  q += ' ORDER BY name';
  const rows = await db.prepare(q).all(...args);
  // Salaries are payroll's business: anyone else sees only her own.
  if (!can(user, 'payroll', 'view')) rows.forEach((r) => { if (r.id !== user.id) delete r.base_salary; });
  send(res, 200, rows);
};
api['POST /api/users'] = async (req, res, user) => {
  const b = await readBody(req);
  if (!b.name) return send(res, 400, { error: 'Name is required' });
  // the right to add someone depends on what she will be (canManageRole)
  if (!canManageRole(user, b.role || 'trainee')) return send(res, 403, { error: 'You may only add students or clients' });
  // A salary figure is payroll's, the same rule as editing one: adding a new
  // employee must not be a way round it. A student's or client's figure is not pay.
  if (Number(b.base_salary || 0) !== 0 && !['trainee', 'customer'].includes(b.role || 'trainee') && !can(user, 'payroll', 'edit')) {
    return send(res, 403, { error: 'Setting a salary needs the payroll right' });
  }
  try {
    const invited = b.password ? 0 : 1; // no password -> they set one themselves by signing up with this email
    const r = await db.prepare(`INSERT INTO users (name,email,phone,password_hash,role,round_id,group_id,job_title,base_salary,hire_date,governorate,country,off_days,invited)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      b.name, b.email ? String(b.email).trim().toLowerCase() : null, b.phone || null,
      hashPassword(b.password || crypto.randomBytes(9).toString('hex')),
      b.role || 'trainee', b.round_id || null, b.group_id || null,
      b.job_title || null, b.base_salary || 0, b.hire_date || null, b.governorate || null, b.country || null, b.off_days || null, invited);
    const uid = r.lastInsertRowid;
    if (b.role !== 'staff' && (b.total_fee != null || b.round_id)) {
      await db.prepare('INSERT INTO enrollments (user_id,round_id,total_fee) VALUES (?,?,?)').run(uid, b.round_id || null, b.total_fee || 0);
    }
    const roleWord = { trainee: 'student', customer: 'client', staff: 'staff member', manager: 'manager' }[b.role || 'trainee'] || 'member';
    await notifyRoles('admin', { type: 'user', title: `New ${roleWord}: ${b.name}`, body: `${user.name} added a new ${roleWord}`, link_page: b.role === 'trainee' ? 'students' : 'members', actor_name: user.name }, user.id);
    // No password given: she sets one through her own link, which the studio
    // sends her. Nothing else can claim the account.
    const invite_link = invited && b.email ? `${appOrigin(req)}/?invite=${await makeInvite(uid)}` : null;
    send(res, 200, { id: uid, invite_link });
  } catch (e) { send(res, 400, { error: e.message.includes('UNIQUE') ? 'This email is already in use' : e.message }); }
};
api['PUT /api/users/:id'] = async (req, res, user, url, params) => {
  const b = await readBody(req);
  const cur = await db.prepare('SELECT * FROM users WHERE id=?').get(params.id);
  if (!cur) return send(res, 404, { error: 'not found' });
  const pupil = ['trainee', 'customer'].includes(cur.role);
  if (!canManageRole(user, cur.role)) {
    // academy View may only fix a student/client's contact info — no money, role, round, group
    if (!pupil || !can(user, 'academy', 'view')) return send(res, 403, { error: 'forbidden' });
    // a client's record is client data: not for whoever may not see clients
    if (cur.role === 'customer' && !seesClients(user)) return send(res, 403, { error: 'forbidden' });
    await db.prepare('UPDATE users SET name=?,phone=?,governorate=?,country=? WHERE id=?').run(b.name ?? cur.name, b.phone ?? cur.phone, b.governorate ?? cur.governorate, b.country ?? cur.country, params.id);
    return send(res, 200, { ok: true });
  }
  // A new role is a new set of powers. Switching a student to a client and back
  // is the academy's call; any other change of role is the owner's (settings Full).
  const roleChange = b.role != null && b.role !== cur.role;
  if (roleChange && !(pupil && ['trainee', 'customer'].includes(b.role)) && !can(user, 'settings', 'full')) {
    return send(res, 403, { error: 'cannot change role' });
  }
  // On or off, read once as 1 or 0. Anything else the page might send ('' or
  // 'false') would otherwise be stored as is and lock her out without counting
  // as "taking her off" below.
  const newActive = b.active === undefined || b.active === null ? (cur.active ? 1 : 0)
    : (b.active && b.active !== '0' && b.active !== 'false' && Number(b.active) !== 0 ? 1 : 0);
  const activeChange = newActive !== (cur.active ? 1 : 0);
  // Taking someone off the team, or bringing her back, is the owner's call too.
  if (activeChange && !pupil && !can(user, 'settings', 'full')) return send(res, 403, { error: 'forbidden' });
  // A new password, a new email (a code sent there signs her in) or switching
  // her on or off all decide who can be her, so only for someone holding at
  // least every right she holds.
  const newEmail = b.email != null ? String(b.email).trim().toLowerCase() : null;
  const emailChange = newEmail != null && newEmail !== String(cur.email || '').trim().toLowerCase();
  if ((b.password || emailChange || activeChange) && outranks(cur, user)) {
    return send(res, 403, { error: 'This account has more rights than you. Ask the owner.' });
  }
  // A salary figure is payroll's, whoever else may edit the person.
  if (b.base_salary !== undefined && Number(b.base_salary) !== Number(cur.base_salary) && !pupil && !can(user, 'payroll', 'edit')) {
    return send(res, 403, { error: 'forbidden' });
  }
  // An empty shift box means "use the studio's hours", so '' is stored as null
  // rather than as a time of midnight.
  const shift = (v, fallback) => (v === undefined ? fallback : (String(v).trim() || null));
  // Her last day, and taking it off again when somebody comes back. Only
  // payroll Edit may set one: it decides what a month owes her.
  const leftOn = b.left_on === undefined ? cur.left_on
    : (can(user, 'payroll', 'edit') ? (String(b.left_on || '').trim().slice(0, 10) || null) : cur.left_on);
  // what her hours already on dresses cost is priced at her pay as it was, not
  // at whatever salary, shift or days off this edit brings
  if (['base_salary', 'off_days', 'unpaid_off_days', 'shift_start', 'shift_end'].some((k) => b[k] !== undefined)) await freezeHourRates(cur.id);
  await db.prepare(`UPDATE users SET name=?,email=?,phone=?,role=?,round_id=?,group_id=?,job_title=?,base_salary=?,hire_date=?,active=?,governorate=?,country=?,off_days=?,unpaid_off_days=?,shift_start=?,shift_end=?,left_on=? WHERE id=?`).run(
    b.name ?? cur.name, b.email ?? cur.email, b.phone ?? cur.phone, b.role ?? cur.role,
    b.round_id ?? cur.round_id, b.group_id ?? cur.group_id, b.job_title ?? cur.job_title,
    b.base_salary ?? cur.base_salary, b.hire_date ?? cur.hire_date, newActive, b.governorate ?? cur.governorate, b.country ?? cur.country, b.off_days ?? cur.off_days, b.unpaid_off_days ?? cur.unpaid_off_days,
    shift(b.shift_start, cur.shift_start), shift(b.shift_end, cur.shift_end), leftOn, params.id);
  // Extras given to her in her old role must not follow her into the new one:
  // she starts again from the new role's preset.
  if (roleChange) await db.prepare('UPDATE users SET rights=NULL WHERE id=?').run(params.id);
  // ...and the rights history says so, or its last entry would still read as
  // what she has now
  if (roleChange && cur.rights) await db.prepare('INSERT INTO rights_log (user_id,changed_by,old_rights,new_rights) VALUES (?,?,?,NULL)').run(cur.id, user.id, cur.rights);
  // A link already sent was made for her old role, or for the old address: it
  // must not open the account as it is now. Whoever may manage her now makes a
  // fresh one (POST /api/users/:id/invite-link). A new address is also not yet
  // proven to be hers.
  if (roleChange || emailChange) await db.prepare('UPDATE users SET invite_token=NULL,invite_expires=NULL WHERE id=?').run(params.id);
  if (emailChange) await db.prepare('UPDATE users SET email_verified=0 WHERE id=?').run(params.id);
  if (b.password) {
    await db.prepare('UPDATE users SET password_hash=?,invited=0,invite_token=NULL,invite_expires=NULL WHERE id=?').run(hashPassword(b.password), params.id);
    await endSessions(params.id); // a reset password signs her out everywhere
  }
  // giving a login email to someone who had none makes the account claimable
  // through an invite link the studio sends. An account that already had an
  // email keeps its password — editing it must not lock anyone out.
  else if (!cur.email && b.email) await db.prepare('UPDATE users SET invited=1 WHERE id=?').run(params.id);
  // taken off the team: out of every device now, not in 30 days
  if (cur.active && !newActive) await endSessions(params.id);
  if (b.total_fee != null) {
    const en = await db.prepare('SELECT id FROM enrollments WHERE user_id=?').get(params.id);
    if (en) await db.prepare('UPDATE enrollments SET total_fee=?,round_id=? WHERE id=?').run(b.total_fee, b.round_id ?? cur.round_id, en.id);
    else await db.prepare('INSERT INTO enrollments (user_id,round_id,total_fee) VALUES (?,?,?)').run(params.id, b.round_id ?? cur.round_id, b.total_fee);
  }
  send(res, 200, { ok: true });
};
api['DELETE /api/users/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'settings', 'full')) return; // deleting a person and all her records is the owner's call
  const id = Number(params.id);
  const target = await db.prepare('SELECT id, role FROM users WHERE id=?').get(id);
  if (!target || target.role === 'admin') return send(res, 200, { ok: true }); // never delete the admin
  // Her hours on dresses stay (they are part of what those dresses cost, like
  // the wages already in the books), priced at the rate stored with each row:
  // any row still without one is priced now, before her salary disappears.
  await freezeHourRates(id);
  // clean cascade: remove every record that belongs to this user
  const tables =['sessions', 'enrollments', 'payments', 'reminders', 'submissions', 'quiz_attempts', 'attendance', 'attendance_requests', 'salaries', 'leaves', 'absences', 'advances', 'salary_adjustments', 'salary_payments', 'notifications'];
  for (const t of tables) { try { await db.prepare(`DELETE FROM ${t} WHERE user_id=?`).run(id); } catch (e) { /* table/column may not exist */ } }
  await db.prepare('DELETE FROM users WHERE id=? AND role!=?').run(id, 'admin');
  send(res, 200, { ok: true });
};

// Full financial sheet for all trainees (paid / remaining / totals)
api['GET /api/finance/sheet'] = async (req, res, user) => {
  if (!need(user, res, 'academy', 'edit')) return; // course money: those who take the fees, not academy View
  const rows = await db.prepare(`
    SELECT u.id,u.name,u.phone,u.round_id,u.group_id,
      COALESCE(e.total_fee,0) AS total_fee,
      COALESCE((SELECT SUM(amount) FROM payments p WHERE p.user_id=u.id),0) AS paid
    FROM users u
    LEFT JOIN enrollments e ON e.user_id=u.id
    WHERE u.role='trainee'
    ORDER BY u.name`).all();
  rows.forEach((r) => {
    r.remaining = Math.max(0, (r.total_fee || 0) - (r.paid || 0));
    // paid beyond the fee: a figure entered wrong, worth showing rather than hiding
    r.over = r.total_fee > 0 ? Math.max(0, (r.paid || 0) - r.total_fee) : 0;
  });
  const totals = rows.reduce((a, r) => { a.total_fee += r.total_fee; a.paid += r.paid; a.remaining += r.remaining; return a; },
    { total_fee: 0, paid: 0, remaining: 0, count: rows.length });
  send(res, 200, { rows, totals });
};

// What a student owes the academy and what she has paid so far.
async function accountOf(userId) {
  const r = await db.prepare(`SELECT
    COALESCE((SELECT SUM(total_fee) FROM enrollments WHERE user_id=?),0) AS fee,
    COALESCE((SELECT SUM(amount)    FROM payments    WHERE user_id=?),0) AS paid`).get(userId, userId);
  return { fee: r.fee || 0, paid: r.paid || 0 };
}

// ================= PAYMENTS =================
api['GET /api/payments'] = async (req, res, user, url) => {
  if (!requireAuth(user, res)) return;
  const uid = url.searchParams.get('user_id');
  // Everybody sees her own payments; every student's needs academy Edit — the
  // people who record them. academy View (staff) sees students, not their money.
  if (!can(user, 'academy', 'edit')) {
    return send(res, 200, await db.prepare('SELECT * FROM payments WHERE user_id=? ORDER BY paid_at DESC').all(user.id));
  }
  const q = uid ? 'SELECT * FROM payments WHERE user_id=? ORDER BY paid_at DESC' : 'SELECT p.*,u.name user_name FROM payments p JOIN users u ON u.id=p.user_id ORDER BY paid_at DESC';
  send(res, 200, uid ? await db.prepare(q).all(uid) : await db.prepare(q).all());
};
/* How the money arrived. Kept here rather than guessed from the screen, so a
   method the app does not know cannot be written into the books. */
const PAY_METHODS = ['transfer', 'instapay', 'western', 'cash', 'other'];
api['POST /api/payments'] = async (req, res, user) => {
  if (!need(user, res, 'academy', 'edit')) return;
  const b = await readBody(req);
  if (!b.user_id) return send(res, 400, { error: 'Select a student' });
  const amount = Number(b.amount) || 0;
  if (amount <= 0) return send(res, 400, { error: 'Enter an amount above zero' });
  const acc = await accountOf(b.user_id);
  if (acc.fee > 0 && acc.paid + amount > acc.fee) {
    const left = acc.fee - acc.paid;
    return send(res, 400, {
      error: left > 0
        ? `That is more than she still owes. Her course is ${money0(acc.fee)}, she has paid ${money0(acc.paid)} — only ${money0(left)} is left.`
        : `Her course fee of ${money0(acc.fee)} is already paid in full.`,
    });
  }
  const img = await maybeImage(b.image);
  const method = PAY_METHODS.includes(b.method) ? b.method : 'transfer';
  // What she actually sent, in her own money. `amount` is still what it came to
  // in pounds, which is the figure every total and balance is built on.
  const cur = /^[A-Z]{3}$/.test(String(b.currency || '').toUpperCase()) ? String(b.currency).toUpperCase() : 'EGP';
  const sent = cur === 'EGP' ? amount : (Number(b.paid_amount) || 0);
  if (cur !== 'EGP' && sent <= 0) return send(res, 400, { error: `Enter what she sent in ${cur}, and what it came to in pounds.` });
  const r = await db.prepare('INSERT INTO payments (user_id,amount,kind,method,image,note,paid_at,currency,paid_amount) VALUES (?,?,?,?,?,?,COALESCE(?,datetime(\'now\')),?,?)').run(
    b.user_id, b.amount || 0, b.kind || 'installment', method, img, b.note || null, b.paid_at || null, cur, sent);
  const payer = await db.prepare('SELECT name FROM users WHERE id=?').get(b.user_id);
  await notifyRoles('admin', { type: 'payment', title: `New payment: ${money0(b.amount)}`, body: `${user.name} recorded a payment for ${payer ? payer.name : ''}`, link_page: 'finance', actor_name: user.name }, user.id);
  await notify(b.user_id, { type: 'payment', title: `A payment of ${money0(b.amount)} was recorded 💳`, body: 'Thank you! You can view your account', link_page: 'mypay', actor_name: user.name });
  send(res, 200, { id: r.lastInsertRowid });
};
api['PUT /api/payments/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'academy', 'edit')) return;
  const cur = await db.prepare('SELECT * FROM payments WHERE id=?').get(params.id);
  if (!cur) return send(res, 404, { error: 'That payment no longer exists' });
  const b = await readBody(req);
  const amount = Number(b.amount ?? cur.amount) || 0;
  if (amount <= 0) return send(res, 400, { error: 'Enter an amount above zero' });
  const uid = b.user_id ? Number(b.user_id) : cur.user_id;
  const acc = await accountOf(uid);
  // this payment's own amount is being replaced, so it must not count against her ceiling
  const others = acc.paid - (uid === cur.user_id ? cur.amount : 0);
  if (acc.fee > 0 && others + amount > acc.fee) {
    const left = acc.fee - others;
    return send(res, 400, {
      error: left > 0
        ? `That is more than she still owes. Her course is ${money0(acc.fee)}, her other payments come to ${money0(others)} — only ${money0(left)} is left.`
        : `Her course fee of ${money0(acc.fee)} is already covered by her other payments.`,
    });
  }
  const img = b.image === undefined ? cur.image : await maybeImage(b.image);
  const curr = b.currency === undefined
    ? (cur.currency || 'EGP')
    : (/^[A-Z]{3}$/.test(String(b.currency).toUpperCase()) ? String(b.currency).toUpperCase() : 'EGP');
  const sent = curr === 'EGP' ? amount : (b.paid_amount === undefined ? (Number(cur.paid_amount) || 0) : (Number(b.paid_amount) || 0));
  if (curr !== 'EGP' && sent <= 0) return send(res, 400, { error: `Enter what she sent in ${curr}, and what it came to in pounds.` });
  await db.prepare('UPDATE payments SET user_id=?,amount=?,kind=?,method=?,image=?,note=?,paid_at=COALESCE(?,paid_at),currency=?,paid_amount=? WHERE id=?').run(
    uid, amount, b.kind || cur.kind, (b.method ? (PAY_METHODS.includes(b.method) ? b.method : 'transfer') : cur.method),
    img, b.note === undefined ? cur.note : (b.note || null), b.paid_at || null, curr, sent, params.id);
  if (amount !== cur.amount || uid !== cur.user_id) {
    const payer = await db.prepare('SELECT name FROM users WHERE id=?').get(uid);
    await notifyRoles('admin', { type: 'payment', title: `Payment corrected: ${money0(cur.amount)} → ${money0(amount)}`,
      body: `${user.name} corrected a payment for ${payer ? payer.name : ''}`, link_page: 'finance', actor_name: user.name }, user.id);
  }
  send(res, 200, { ok: true });
};
api['DELETE /api/payments/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'academy', 'edit')) return;
  await db.prepare('DELETE FROM payments WHERE id=?').run(params.id);
  send(res, 200, { ok: true });
};

// ================= REMINDERS (payment due dates) =================
api['GET /api/reminders'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  // Whoever writes the due dates (academy Edit) sees them all; anyone else her own.
  if (can(user, 'academy', 'edit')) {
    // the round each one belongs to, so the money coming in can be read as the
    // online course's or the studio's own
    return send(res, 200, await db.prepare(`SELECT r.*,u.name user_name,u.round_id,
        (SELECT name FROM rounds WHERE id=u.round_id) round_name,
        (SELECT kind FROM rounds WHERE id=u.round_id) round_kind
      FROM reminders r JOIN users u ON u.id=r.user_id ORDER BY done, due_date`).all());
  }
  send(res, 200, await db.prepare('SELECT * FROM reminders WHERE user_id=? ORDER BY done,due_date').all(user.id));
};
/* An instalment plan, written down in one go. She agrees to pay what is left
   over so many months, and the studio would rather have the dates in the book
   than in somebody's head — so each instalment becomes a line of its own, to
   the piastre, with whatever does not divide riding on the last one. */
api['POST /api/reminders/plan'] = async (req, res, user) => {
  if (!need(user, res, 'academy', 'edit')) return;
  const b = await readBody(req);
  const uid = Number(b.user_id);
  if (!uid) return send(res, 400, { error: 'Select a student' });
  const n = Math.max(1, Math.min(36, Number(b.count) || 0));
  const total = Math.round((Number(b.total) || 0) * 100) / 100;
  if (total <= 0) return send(res, 400, { error: 'Enter how much the plan is for' });
  const start = String(b.start_date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return send(res, 400, { error: 'Pick the date of the first instalment' });
  const every = ['month', 'fortnight', 'week'].includes(b.every) ? b.every : 'month';
  if (b.replace) await db.prepare('DELETE FROM reminders WHERE user_id=? AND done=0').run(uid);
  const each = Math.round((total / n) * 100) / 100;
  let placed = 0;
  const made = [];
  for (let i = 0; i < n; i++) {
    const amt = i === n - 1 ? Math.round((total - placed) * 100) / 100 : each;
    placed = Math.round((placed + amt) * 100) / 100;
    const d = new Date(start + 'T12:00:00Z');
    if (every === 'month') d.setUTCMonth(d.getUTCMonth() + i);
    else d.setUTCDate(d.getUTCDate() + i * (every === 'week' ? 7 : 14));
    const due = d.toISOString().slice(0, 10);
    const r = await db.prepare('INSERT INTO reminders (user_id,due_date,amount,note) VALUES (?,?,?,?)')
      .run(uid, due, amt, b.note || `Instalment ${i + 1} of ${n}`);
    made.push({ id: r.lastInsertRowid, due_date: due, amount: amt });
  }
  const who = await db.prepare('SELECT name FROM users WHERE id=?').get(uid);
  await notifyRoles('admin', { type: 'payment', title: `Instalments set for ${who ? who.name : ''}`,
    body: `${n} instalment${n === 1 ? '' : 's'} · ${money0(total)}`, link_page: 'finance', actor_name: user.name }, user.id);
  await notify(uid, { type: 'payment', title: 'Your instalments are set 🗓',
    body: `${n} instalment${n === 1 ? '' : 's'}, the first on ${made[0].due_date}`, link_page: 'mypay', actor_name: user.name });
  send(res, 200, { made });
};
api['POST /api/reminders'] = async (req, res, user) => {
  if (!need(user, res, 'academy', 'edit')) return;
  const b = await readBody(req);
  const r = await db.prepare('INSERT INTO reminders (user_id,due_date,amount,note) VALUES (?,?,?,?)').run(b.user_id, b.due_date, b.amount || 0, b.note || null);
  send(res, 200, { id: r.lastInsertRowid });
};
api['PUT /api/reminders/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'academy', 'edit')) return;
  const b = await readBody(req);
  await db.prepare('UPDATE reminders SET done=? WHERE id=?').run(b.done ? 1 : 0, params.id);
  send(res, 200, { ok: true });
};
api['DELETE /api/reminders/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'academy', 'edit')) return;
  await db.prepare('DELETE FROM reminders WHERE id=?').run(params.id);
  send(res, 200, { ok: true });
};

// ================= ROUNDS & GROUPS =================
for (const [name, table] of [['rounds', 'rounds'], ['groups', 'groups']]) {
  // the gate (access.js) lets in academy View and students with classroom Own
  api[`GET /api/${name}`] = async (req, res, user) => {
    if (!requireAuth(user, res)) return;
    send(res, 200, await db.prepare(`SELECT * FROM ${table} ORDER BY id DESC`).all());
  };
}
api['POST /api/rounds'] = async (req, res, user) => {
  if (!need(user, res, 'academy', 'edit')) return;
  const b = await readBody(req);
  const kind = b.kind === 'online' ? 'online' : 'onsite';
  const r = await db.prepare('INSERT INTO rounds (number,name,description,start_date,active,kind) VALUES (?,?,?,?,?,?)').run(b.number || null, b.name, b.description || null, b.start_date || null, b.active ?? 1, kind);
  await notifyRoles('admin', { type: 'course', title: `New round: ${b.name || ''}`, body: `${user.name} added a new round`, link_page: 'rounds', actor_name: user.name }, user.id);
  send(res, 200, { id: r.lastInsertRowid });
};
api['PUT /api/rounds/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'academy', 'edit')) return;
  const b = await readBody(req); const c = await db.prepare('SELECT * FROM rounds WHERE id=?').get(params.id);
  if (!c) return send(res, 404, {});
  await db.prepare('UPDATE rounds SET number=?,name=?,description=?,start_date=?,active=?,kind=? WHERE id=?').run(b.number ?? c.number, b.name ?? c.name, b.description ?? c.description, b.start_date ?? c.start_date, b.active ?? c.active, b.kind ?? c.kind, params.id);
  send(res, 200, { ok: true });
};
api['DELETE /api/rounds/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'academy', 'edit')) return; await db.prepare('DELETE FROM rounds WHERE id=?').run(params.id); send(res, 200, { ok: true }); };
api['POST /api/groups'] = async (req, res, user) => {
  if (!need(user, res, 'academy', 'edit')) return;
  const b = await readBody(req);
  const r = await db.prepare('INSERT INTO groups (round_id,name,day,time_slot,capacity) VALUES (?,?,?,?,?)').run(b.round_id || null, b.name, b.day || null, b.time_slot || null, b.capacity || 0);
  send(res, 200, { id: r.lastInsertRowid });
};
api['DELETE /api/groups/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'academy', 'edit')) return; await db.prepare('DELETE FROM groups WHERE id=?').run(params.id); send(res, 200, { ok: true }); };

// ================= VIDEOS =================
// Whoever teaches or runs the academy (classroom or academy View) sees every
// video — the round page lists them; a student only what is meant for her.
function seesWholeClass(user) { return can(user, 'classroom', 'view') || can(user, 'academy', 'view'); }
api['GET /api/videos'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  const withNames = 'SELECT v.*, (SELECT name FROM rounds WHERE id=v.round_id) round_name, (SELECT name FROM groups WHERE id=v.group_id) group_name FROM videos v';
  // A COURSE IS NOT A FEED. These were coming back newest first, so a student
  // opening her course met the last lesson and had to scroll to the bottom to
  // start. Lesson order is the position the studio gave it, and the order it
  // was uploaded in where none was given — never the reverse.
  const inOrder = ' ORDER BY COALESCE(v.position, 2147483647) ASC, v.id ASC';
  if (seesWholeClass(user)) return send(res, 200, await db.prepare(withNames + inOrder).all());
  // students: their round's content, and only their group (or round-wide items with no group)
  send(res, 200, await db.prepare(withNames + ' WHERE (v.round_id IS NULL OR v.round_id=?) AND (v.group_id IS NULL OR v.group_id=?)' + inOrder).all(user.round_id || -1, user.group_id || -1));
};
api['POST /api/videos'] = async (req, res, user) => {
  // staff (classroom View) have always uploaded course videos/photos, so View is enough here
  if (!need(user, res, 'classroom', 'view')) return;
  const b = await readBody(req);
  const file = b.file && b.file.startsWith('data:') ? await saveImage(b.file, '.mp4') : null;
  const kind = b.kind === 'onsite' ? 'onsite' : 'online';
  // Where it sits in the course. Given a number, that is the number. Given
  // nothing, it goes after the last lesson of the same round, so uploading in
  // teaching order needs no thought and reordering later is still possible.
  let position = Number(b.position);
  if (!Number.isFinite(position) || position <= 0) {
    const last = await db.prepare('SELECT MAX(COALESCE(position,0)) n FROM videos WHERE round_id IS ?').get(b.round_id || null);
    position = ((last && last.n) || 0) + 1;
  }
  const r = await db.prepare('INSERT INTO videos (round_id,group_id,title,description,url,file,kind,position) VALUES (?,?,?,?,?,?,?,?)').run(b.round_id || null, b.group_id || null, b.title, b.description || null, b.url || null, file, kind, Math.round(position));
  await notifyRoles('admin', { type: 'course', title: `New lesson / video: ${b.title || ''}`, body: `${user.name} added new course content`, link_page: 'courses', actor_name: user.name }, user.id);
  send(res, 200, { id: r.lastInsertRowid });
};
api['DELETE /api/videos/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'classroom', 'view')) return; await db.prepare('DELETE FROM videos WHERE id=?').run(params.id); send(res, 200, { ok: true }); };

// ================= HOMEWORK + SUBMISSIONS =================
api['GET /api/homeworks'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  // classroom View sees every task with its hand-in count; anyone else only hers
  const studio = can(user, 'classroom', 'view');
  const list = studio
    ? await db.prepare('SELECT * FROM homeworks ORDER BY id DESC').all()
    // mirrors taskAudience: a task aimed at a group reaches that group, whatever
    // round the student is filed under; only a task without a group follows rounds
    : await db.prepare(`SELECT * FROM homeworks WHERE
        (group_id IS NOT NULL AND group_id=?)
        OR (group_id IS NULL AND (round_id IS NULL OR round_id=?))
        ORDER BY id DESC`).all(user.group_id || -1, user.round_id || -1);
  if (studio) {
    // how many of the students it was sent to have handed it in
    for (const h of list) {
      h.expected_count = (await taskAudience(h)).length;
      h.submitted_count = (await db.prepare('SELECT COUNT(*) c FROM submissions WHERE homework_id=?').get(h.id)).c;
    }
  }
  if (!can(user, 'classroom', 'full')) {
    for (const h of list) {
      h.my_submission = await db.prepare('SELECT * FROM submissions WHERE homework_id=? AND user_id=?').get(h.id, user.id) || null;
      if (h.my_submission) h.my_submission.images = await subImages(h.my_submission.id);
    }
  }
  send(res, 200, list);
};
// Students a task was sent to: its round, or every student when it is for all rounds.
async function taskAudience(hw) {
  const cols = `SELECT u.id, u.name, u.group_id, (SELECT name FROM groups WHERE id=u.group_id) group_name
    FROM users u WHERE u.role='trainee' AND u.active=1`;
  if (hw.group_id) return await db.prepare(`${cols} AND u.group_id=? ORDER BY u.name`).all(hw.group_id);
  if (hw.round_id) return await db.prepare(`${cols} AND u.round_id=? ORDER BY u.name`).all(hw.round_id);
  return await db.prepare(`${cols} ORDER BY u.name`).all();
}
async function subImages(submissionId) {
  return await db.prepare('SELECT id,image FROM submission_images WHERE submission_id=? ORDER BY position,id').all(submissionId);
}
api['POST /api/homeworks'] = async (req, res, user) => {
  if (!need(user, res, 'classroom', 'edit')) return; // setting tasks is classroom Edit (managers too, on purpose)
  const b = await readBody(req);
  const mode = b.mode === 'online' ? 'online' : 'onsite';
  const r = await db.prepare('INSERT INTO homeworks (round_id,group_id,mode,title,measurements,instructions,due_date) VALUES (?,?,?,?,?,?,?)')
    .run(b.round_id || null, b.group_id || null, mode, b.title, b.measurements || null, b.instructions || null, b.due_date || null);
  const hid = r.lastInsertRowid;
  const due = b.due_date ? ` · due ${b.due_date}` : '';
  for (const st of (await taskAudience({ round_id: b.round_id || null, group_id: b.group_id || null }))) {await notify(st.id, {
    type: 'task', title: `New task: ${b.title}`, body: `Upload your pattern photos${due}`,
    link_page: 'homework', link_id: hid, actor_name: user.name,
  });}
  send(res, 200, { id: hid });
};
// Full: it takes every student's handed-in work with it
api['DELETE /api/homeworks/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'classroom', 'full')) return; await db.prepare('DELETE FROM homeworks WHERE id=?').run(params.id); await db.prepare('DELETE FROM submissions WHERE homework_id=?').run(params.id); send(res, 200, { ok: true }); };
api['GET /api/homeworks/:id/submissions'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'classroom', 'view')) return; // managers and staff follow the class too
  const hw = await db.prepare('SELECT * FROM homeworks WHERE id=?').get(params.id);
  if (!hw) return send(res, 404, { error: 'Task not found' });
  const submitted = await db.prepare(`SELECT s.*, u.name user_name, u.group_id,
      (SELECT name FROM groups WHERE id=u.group_id) group_name
    FROM submissions s JOIN users u ON u.id=s.user_id WHERE homework_id=? ORDER BY s.submitted_at DESC`).all(params.id);
  for (const s of submitted) s.images = await subImages(s.id);
  const done = new Set(submitted.map((s) => s.user_id));
  const pending = (await taskAudience(hw)).filter((st) => !done.has(st.id));
  send(res, 200, { homework: hw, submitted, pending, expected: submitted.length + pending.length });
};
api['POST /api/homeworks/:id/submit'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  const b = await readBody(req);
  const hw = await db.prepare('SELECT * FROM homeworks WHERE id=?').get(params.id);
  if (!hw) return send(res, 404, { error: 'Task not found' });
  const ex = await db.prepare('SELECT id FROM submissions WHERE homework_id=? AND user_id=?').get(params.id, user.id);
  const first = ex ? false : true;
  let sid;
  if (ex) { await db.prepare("UPDATE submissions SET note=?,submitted_at=datetime('now') WHERE id=?").run(b.note ?? null, ex.id); sid = ex.id; }
  else { sid = (await db.prepare('INSERT INTO submissions (homework_id,user_id,note) VALUES (?,?,?)').run(params.id, user.id, b.note || null)).lastInsertRowid; }

  // new photos are appended — nothing already uploaded is replaced
  const incoming = [].concat(b.images || [], b.image ? [b.image] : []).filter(Boolean);
  let pos = (await db.prepare('SELECT COALESCE(MAX(position),-1) p FROM submission_images WHERE submission_id=?').get(sid)).p;
  for (const raw of incoming) {
    const saved = await maybeImage(raw);
    if (saved) await db.prepare('INSERT INTO submission_images (submission_id,image,position) VALUES (?,?,?)').run(sid, saved, ++pos);
  }
  // keep the cover in sync so old screens and thumbnails still work
  const cover = await db.prepare('SELECT image FROM submission_images WHERE submission_id=? ORDER BY position,id LIMIT 1').get(sid);
  await db.prepare('UPDATE submissions SET image=? WHERE id=?').run(cover ? cover.image : null, sid);

  const count = (await db.prepare('SELECT COUNT(*) c FROM submission_images WHERE submission_id=?').get(sid)).c;
  // The studio side, as before, but only whoever still follows the classroom
  // or the academy: her name and her work are not for someone taken off both.
  // A student's name stays with whoever may know her (chatOwnerHidden).
  await notifyWho((u) => EMPLOYEE_ROLES.includes(u.role) && (can(u, 'classroom', 'view') || can(u, 'academy', 'view')), (u) => {
    const nm = chatOwnerHidden(u, 'trainee') ? 'A student' : user.name;
    return {
      type: 'submission',
      title: `${nm} ${first ? 'handed in' : 'updated'}: ${hw.title}`,
      body: `${count} photo${count === 1 ? '' : 's'}`,
      link_page: 'homework', link_id: hw.id, image: cover ? cover.image : null, actor_name: nm,
    };
  }, user.id);
  send(res, 200, { ok: true, submission_id: sid, count });
};
// a student removes one of her own photos; the studio may remove any
api['DELETE /api/submission-images/:id'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  const row = await db.prepare('SELECT si.*, s.user_id FROM submission_images si JOIN submissions s ON s.id=si.submission_id WHERE si.id=?').get(params.id);
  if (!row) return send(res, 404, { error: 'not found' });
  if (row.user_id !== user.id && !can(user, 'classroom', 'edit')) return send(res, 403, { error: 'forbidden' });
  await db.prepare('DELETE FROM submission_images WHERE id=?').run(params.id);
  const cover = await db.prepare('SELECT image FROM submission_images WHERE submission_id=? ORDER BY position,id LIMIT 1').get(row.submission_id);
  await db.prepare('UPDATE submissions SET image=? WHERE id=?').run(cover ? cover.image : null, row.submission_id);
  send(res, 200, { ok: true });
};
api['PUT /api/submissions/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'classroom', 'approve')) return; // grading stays above the manager's Edit
  const b = await readBody(req);
  await db.prepare('UPDATE submissions SET grade=?,feedback=? WHERE id=?').run(b.grade || null, b.feedback || null, params.id);
  send(res, 200, { ok: true });
};

// ================= QUIZZES =================
api['GET /api/quizzes'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  // the whole class (open and closed, every round) for classroom/academy View;
  // a student sees the open ones of her own round
  const list = seesWholeClass(user)
    ? await db.prepare('SELECT * FROM quizzes ORDER BY id DESC').all()
    : await db.prepare('SELECT * FROM quizzes WHERE active=1 AND (round_id IS NULL OR round_id=?) ORDER BY id DESC').all(user.round_id || -1);
  for (const q of list) {
    q.questions_count = (await db.prepare('SELECT COUNT(*) c FROM quiz_questions WHERE quiz_id=?').get(q.id)).c;
    if (!can(user, 'classroom', 'full')) q.my_attempt = await db.prepare('SELECT id,score,total,submitted_at FROM quiz_attempts WHERE quiz_id=? AND user_id=? AND submitted_at IS NOT NULL').get(q.id, user.id) || null;
  }
  send(res, 200, list);
};
api['POST /api/quizzes'] = async (req, res, user) => {
  if (!need(user, res, 'classroom', 'edit')) return; // admin + manager can create quizzes
  const b = await readBody(req);
  const ref = b.ref_code || 'Q-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const r = await db.prepare('INSERT INTO quizzes (round_id,title,ref_code,duration_min,active) VALUES (?,?,?,?,?)').run(b.round_id || null, b.title, ref, b.duration_min || 15, b.active ?? 1);
  const qid = r.lastInsertRowid;
  for (const q of (b.questions || [])) {
    await db.prepare('INSERT INTO quiz_questions (quiz_id,text,options,correct_index,points) VALUES (?,?,?,?,?)').run(qid, q.text, JSON.stringify(q.options || []), q.correct_index || 0, q.points || 1);
  }
  send(res, 200, { id: qid, ref_code: ref });
};
api['DELETE /api/quizzes/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'classroom', 'edit')) return;
  await db.prepare('DELETE FROM quizzes WHERE id=?').run(params.id);
  await db.prepare('DELETE FROM quiz_questions WHERE quiz_id=?').run(params.id);
  await db.prepare('DELETE FROM quiz_attempts WHERE quiz_id=?').run(params.id);
  send(res, 200, { ok: true });
};
// Get quiz with questions. Only those who write quizzes (classroom Edit) get
// the correct answers.
api['GET /api/quizzes/:id'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  const quiz = await db.prepare('SELECT * FROM quizzes WHERE id=?').get(params.id);
  if (!quiz) return send(res, 404, {});
  // A student reads only what her quiz list offers her: an open quiz for her
  // round or for all rounds. A closed or another round's quiz stays unseen,
  // so its questions can't be passed round before it opens.
  if (!can(user, 'classroom', 'view')) {
    const forHer = !quiz.round_id || Number(quiz.round_id) === Number(user.round_id);
    if (!quiz.active || !forHer) return send(res, 404, {});
  }
  const qs = (await db.prepare('SELECT * FROM quiz_questions WHERE quiz_id=?').all(params.id)).map((q) => ({
    id: q.id, text: q.text, options: JSON.parse(q.options), points: q.points,
    ...(can(user, 'classroom', 'edit') ? { correct_index: q.correct_index } : {}),
  }));
  send(res, 200, { ...quiz, questions: qs });
};
api['POST /api/quizzes/:id/attempt'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  const b = await readBody(req);
  // One go per student, at an open quiz of her own round. Without this the
  // score came back after every try, so the answers could be found by trial.
  const quiz = await db.prepare('SELECT * FROM quizzes WHERE id=?').get(params.id);
  if (!quiz) return send(res, 404, { error: 'Quiz not found' });
  // Everyone below classroom Edit (who sees the answers anyway): View is held
  // back from the answers, so it must not find them by trial either.
  if (!can(user, 'classroom', 'edit')) {
    if (!quiz.active) return send(res, 409, { error: 'This quiz is closed.' });
    if (onlyOwn(user, 'classroom') && quiz.round_id && user.round_id && Number(quiz.round_id) !== Number(user.round_id)) return send(res, 403, { error: 'This quiz is for another round.' });
    const done = await db.prepare('SELECT score,total FROM quiz_attempts WHERE quiz_id=? AND user_id=? AND submitted_at IS NOT NULL').get(params.id, user.id);
    if (done) return send(res, 409, { error: `You have already sent this quiz (${done.score}/${done.total}).` });
  }
  const qs = await db.prepare('SELECT * FROM quiz_questions WHERE quiz_id=?').all(params.id);
  let score = 0, total = 0;
  qs.forEach((q) => { total += q.points; if (Number(b.answers?.[q.id]) === q.correct_index) score += q.points; });
  const r = await db.prepare('INSERT INTO quiz_attempts (quiz_id,user_id,answers,score,total,submitted_at) VALUES (?,?,?,?,?,datetime(\'now\'))').run(params.id, user.id, JSON.stringify(b.answers || {}), score, total);
  send(res, 200, { id: r.lastInsertRowid, score, total });
};
// Public results of a quiz (everyone can see, per requirement)
api['GET /api/quizzes/:id/results'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  send(res, 200, await db.prepare('SELECT a.score,a.total,a.submitted_at,u.name user_name FROM quiz_attempts a JOIN users u ON u.id=a.user_id WHERE a.quiz_id=? AND a.submitted_at IS NOT NULL ORDER BY a.score DESC,a.submitted_at').all(params.id));
};

// ================= NOTES =================
api['GET /api/notes'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  // classroom View sees every note; a student those for everyone, her round or her
  if (can(user, 'classroom', 'view')) return send(res, 200, await db.prepare('SELECT * FROM notes ORDER BY id DESC').all());
  send(res, 200, await db.prepare(`SELECT * FROM notes WHERE scope='all' OR (scope='round' AND round_id=?) OR (scope='user' AND user_id=?) ORDER BY id DESC`).all(user.round_id || -1, user.id));
};
api['POST /api/notes'] = async (req, res, user) => {
  if (!need(user, res, 'classroom', 'edit')) return; // managers write notes too, on purpose
  const b = await readBody(req);
  const r = await db.prepare('INSERT INTO notes (scope,round_id,user_id,title,body) VALUES (?,?,?,?,?)').run(b.scope || 'all', b.round_id || null, b.user_id || null, b.title, b.body || null);
  send(res, 200, { id: r.lastInsertRowid });
};
api['DELETE /api/notes/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'classroom', 'edit')) return; await db.prepare('DELETE FROM notes WHERE id=?').run(params.id); send(res, 200, { ok: true }); };

// ================= ABOUT =================
api['GET /api/about'] = async (req, res) => send(res, 200, await db.prepare('SELECT * FROM about WHERE id=1').get() || {});
api['PUT /api/about'] = async (req, res, user) => {
  if (!need(user, res, 'feed', 'approve')) return; // the studio's public page: above a manager's feed Edit
  const b = await readBody(req);
  const img = b.image && b.image.startsWith('data:') ? await saveImage(b.image) : b.image;
  const ex = await db.prepare('SELECT id FROM about WHERE id=1').get();
  if (ex) await db.prepare('UPDATE about SET title=?,body=?,image=COALESCE(?,image) WHERE id=1').run(b.title, b.body, img || null);
  else await db.prepare('INSERT INTO about (id,title,body,image) VALUES (1,?,?,?)').run(b.title, b.body, img || null);
  send(res, 200, { ok: true });
};

/* Where the studio photo sits in its frame. Nothing is cut from the file itself,
   so the framing can be redone as often as she likes. */
api['PUT /api/about/frame'] = async (req, res, user) => {
  if (!need(user, res, 'feed', 'approve')) return;
  const b = await readBody(req);
  const num = (v, lo, hi, d) => { const n = Number(v); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const shapes = ['16/10', '3/2', '1/1', '4/5'];
  const pos = `${num(b.x, 0, 100, 50)} ${num(b.y, 0, 100, 50)}`;
  const zoom = String(num(b.zoom, 1, 3, 1));
  const shape = shapes.includes(b.shape) ? b.shape : '16/10';
  const ex = await db.prepare('SELECT id FROM about WHERE id=1').get();
  if (ex) await db.prepare('UPDATE about SET img_pos=?,img_zoom=?,img_shape=? WHERE id=1').run(pos, zoom, shape);
  else await db.prepare('INSERT INTO about (id,img_pos,img_zoom,img_shape) VALUES (1,?,?,?)').run(pos, zoom, shape);
  send(res, 200, { ok: true });
};

api['PUT /api/home-cover'] = async (req, res, user) => {
  if (!need(user, res, 'feed', 'approve')) return; // the first thing everyone sees
  const b = await readBody(req);
  const img = b.image && b.image.startsWith('data:') ? await saveImage(b.image) : b.image;
  const ex = await db.prepare('SELECT id, home_image FROM about WHERE id=1').get();
  if (ex) await db.prepare('UPDATE about SET home_image=? WHERE id=1').run(img || null);
  else await db.prepare('INSERT INTO about (id,home_image) VALUES (1,?)').run(img || null);
  // Forgetting the name is not the same as the photo being gone: the file would
  // still answer to anyone holding its address. Taking a photo down means
  // taking it down, and a replaced one has nothing left pointing at it either.
  const old = ex && ex.home_image;
  if (old && old !== img) await store.remove(old);
  send(res, 200, { ok: true });
};

// ================= DALIA POSTS =================
api['GET /api/dalia'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  const rows = await db.prepare('SELECT * FROM dalia_posts ORDER BY id DESC').all();
  for (const r of rows) {
    r.media = await postMedia(r.id);
    // a post made before galleries existed still has its single cover photo
    if (!r.media.length && r.image) r.media = [{ id: null, file: r.image, kind: 'image' }];
  }
  send(res, 200, rows);
};
async function postMedia(postId) {
  return await db.prepare('SELECT id,file,kind,poster FROM dalia_media WHERE post_id=? ORDER BY position,id').all(postId);
}
// Store the gallery for a post and keep dalia_posts.image pointing at the first photo.
async function setPostMedia(postId, media) {
  let pos = (await db.prepare('SELECT COALESCE(MAX(position),-1) p FROM dalia_media WHERE post_id=?').get(postId)).p;
  for (const m of (media || [])) {
    const file = typeof m === 'string' ? m : m.file;
    if (!file) return;
    const saved = String(file).startsWith('data:') ? await saveImage(file) : file;
    const kind = (typeof m === 'object' && m.kind === 'video') || /\.(mp4|mov|webm)$/i.test(saved) ? 'video' : 'image';
    const poster = (typeof m === 'object' && m.poster)
      ? (String(m.poster).startsWith('data:') ? await saveImage(m.poster) : m.poster) : null;
    await db.prepare('INSERT INTO dalia_media (post_id,file,kind,position,poster) VALUES (?,?,?,?,?)').run(postId, saved, kind, ++pos, poster);
  }
  const cover = await db.prepare("SELECT file FROM dalia_media WHERE post_id=? AND kind='image' ORDER BY position,id LIMIT 1").get(postId);
  if (cover) await db.prepare('UPDATE dalia_posts SET image=? WHERE id=?').run(cover.file, postId);
}
api['POST /api/dalia'] = async (req, res, user) => {
  // publishing to everyone (and notifying them all) is Approve, above a manager's feed Edit
  if (!need(user, res, 'feed', 'approve')) return;
  const b = await readBody(req);
  const img = await maybeImage(b.image);
  const r = await db.prepare('INSERT INTO dalia_posts (title,subtitle,body,image,table_data,template,section) VALUES (?,?,?,?,?,?,?)').run(b.title || null, b.subtitle || null, b.body || null, img, b.table_data ? JSON.stringify(b.table_data) : null, b.template || 'below', b.section || 'studio');
  await setPostMedia(r.lastInsertRowid, b.media);
  await notifyAll({ type: 'feed', title: '✦ New post from Dalia Bassel', body: b.title || b.subtitle || 'See the latest updates', link_page: 'dalia', link_id: r.lastInsertRowid, image: img, actor_name: user.name }, user.id);
  send(res, 200, { id: r.lastInsertRowid });
};
api['PUT /api/dalia/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'feed', 'approve')) return;
  const b = await readBody(req); const c = await db.prepare('SELECT * FROM dalia_posts WHERE id=?').get(params.id);
  if (!c) return send(res, 404, {});
  const img = (b.image && b.image.startsWith('data:')) ? await maybeImage(b.image) : (b.image ?? c.image);
  await db.prepare('UPDATE dalia_posts SET title=?,subtitle=?,body=?,image=?,template=?,section=? WHERE id=?').run(b.title ?? c.title, b.subtitle ?? c.subtitle, b.body ?? c.body, img, b.template ?? c.template, b.section ?? c.section, params.id);
  await setPostMedia(params.id, b.media);
  send(res, 200, { ok: true });
};
api['DELETE /api/dalia/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'feed', 'approve')) return; await db.prepare('DELETE FROM dalia_posts WHERE id=?').run(params.id); await db.prepare('DELETE FROM dalia_media WHERE post_id=?').run(params.id); send(res, 200, { ok: true }); };
// choose the still shown before a video plays
api['PUT /api/dalia-media/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'feed', 'approve')) return;
  const b = await readBody(req);
  const row = await db.prepare('SELECT * FROM dalia_media WHERE id=?').get(params.id);
  if (!row) return send(res, 404, { error: 'not found' });
  const poster = b.poster ? (String(b.poster).startsWith('data:') ? await saveImage(b.poster) : b.poster) : null;
  await db.prepare('UPDATE dalia_media SET poster=? WHERE id=?').run(poster, params.id);
  send(res, 200, { ok: true, poster });
};
api['DELETE /api/dalia-media/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'feed', 'approve')) return;
  const row = await db.prepare('SELECT * FROM dalia_media WHERE id=?').get(params.id);
  if (!row) return send(res, 404, { error: 'not found' });
  await db.prepare('DELETE FROM dalia_media WHERE id=?').run(params.id);
  const cover = await db.prepare("SELECT file FROM dalia_media WHERE post_id=? AND kind='image' ORDER BY position,id LIMIT 1").get(row.post_id);
  await db.prepare('UPDATE dalia_posts SET image=? WHERE id=?').run(cover ? cover.file : null, row.post_id);
  send(res, 200, { ok: true });
};

// ================= DRESSES =================
// The dress book — booking a dress, changing it, its fittings and photos — is
// the front desk's work. The workroom (staff) reads the book and writes in a
// dress's update thread, but it never sees who the client is, so it cannot be
// the one keeping her booking: besides Dresses Edit that also takes the clients
// flag, even for someone raised to Edit by hand. (Today: admin and manager.)
function needDressDesk(user, res) {
  if (!need(user, res, 'dresses', 'edit')) return false;
  if (!seesClients(user)) { send(res, 403, { error: 'Keeping a client\'s dress booking needs the clients right' }); return false; }
  return true;
}
// How a dress is named in a notification to one person: the client's name only
// for someone who may see clients, else its number, as the dress list shows it
// to her. The text is stored, so it is written for whoever will read it.
async function dressLabelFor(userId, d, suffix = '') {
  const u = await db.prepare('SELECT id,role,rights FROM users WHERE id=?').get(userId);
  return u && seesClients(u) ? d.customer_name + suffix : 'Dress #' + d.id;
}
// What only the studio writes about a dress: its own notes, who is sewing it,
// and whether (and why) a balance was given up on. The client sees her dress,
// her fittings, her measurements and her money — not the studio's conversation
// about her.
function stripStudioNotes(d) {
  delete d.note; delete d.written_off; delete d.written_off_at; delete d.written_off_note;
  delete d.assigned_to; delete d.assignee_name;
  delete d.client_access;
  return d;
}

api['GET /api/dresses'] = async (req, res, user) => {
  let list;
  const base = 'SELECT d.*, u.name assignee_name FROM dresses d LEFT JOIN users u ON u.id=d.assigned_to';
  // View and up: the whole book. Own: only the dresses made for her.
  const studioSide = can(user, 'dresses', 'view');
  if (studioSide) list = await db.prepare(base + ' ORDER BY d.id DESC').all();
  else list = await db.prepare(base + ' WHERE d.customer_user_id=? ORDER BY d.id DESC').all(user.id);
  // what every dress cost, read once for the whole book (money flag only)
  const costs = studioSide && seesMoney(user) ? await dressCostTotals() : null;
  for (const d of list) {
    // A client's phone number is the studio's to hold, not the workroom's. Taking
    // the field off the screen is not enough on its own — it has to stop being
    // sent, or it is simply read somewhere else instead. She keeps her own; on
    // the studio side it takes the clients flag and the Approve level (today:
    // the admin only — a manager books the dress but never reads the number).
    if (studioSide && !(seesClients(user) && can(user, 'dresses', 'approve'))) delete d.phone;
    try { d.brief = d.brief ? JSON.parse(d.brief) : null; } catch (e) { d.brief = null; }
    // does her own account exist, and has she used it?
    if (studioSide && d.customer_user_id) {
      const cu = await db.prepare('SELECT email,invited,invite_expires,login_count,first_login,last_login FROM users WHERE id=?').get(d.customer_user_id);
      if (cu) d.client_access = {
        email: cu.email, invited: !!cu.invited,
        invite_expires: cu.invite_expires,
        logins: cu.login_count || 0, first_login: cu.first_login, last_login: cu.last_login,
      };
    }
    d.fittings = await db.prepare('SELECT * FROM dress_fittings WHERE dress_id=? ORDER BY fitting_date').all(d.id);
    d.images = await db.prepare('SELECT * FROM dress_images WHERE dress_id=? ORDER BY position, id').all(d.id);
    d.unread = (await db.prepare("SELECT COUNT(*) c FROM notifications WHERE user_id=? AND is_read=0 AND link_page='dress' AND link_id=?").get(user.id, d.id)).c;
    if (!studioSide) {
      // clients see THEIR OWN order's price, deposits and balance (+ receipts)
      d.paid = (await db.prepare('SELECT COALESCE(SUM(amount),0) s FROM dress_payments WHERE dress_id=?').get(d.id)).s;
      d.remaining = Math.max(0, (d.price || 0) - d.paid);
      d.payments = await db.prepare('SELECT amount,method,note,paid_at,kind FROM dress_payments WHERE dress_id=? ORDER BY COALESCE(paid_at,created_at) DESC, id DESC').all(d.id);
      stripStudioNotes(d);
    } else if (seesMoney(user)) {
      // a dress is a project: materials, its share of other costs, and the
      // hours spent on it (see DRESS COSTING)
      d.material_cost = cents(costs.materials[d.id]);
      d.other_cost = cents(costs.other[d.id]);
      d.labour_cost = cents(costs.labour[d.id]);
      d.total_cost = cents(d.material_cost + d.other_cost + d.labour_cost);
      d.paid = (await db.prepare('SELECT COALESCE(SUM(amount),0) s FROM dress_payments WHERE dress_id=?').get(d.id)).s;
      // Written off: the balance is never coming, so what the dress really sold
      // for is what came in. The price she agreed stays on the record, and what
      // was given up is carried beside it rather than quietly disappearing.
      d.forgiven = d.written_off ? Math.max(0, (d.price || 0) - d.paid) : 0;
      d.sold_for = d.written_off ? d.paid : (d.price || 0);
      d.profit = cents(d.sold_for - d.total_cost);
      d.remaining = d.written_off ? 0 : Math.max(0, (d.price || 0) - d.paid);
    } else {
      // no money flag (staff / manager): no dress money — and a written-off
      // balance, its date and the reason for it are money too
      delete d.price; delete d.written_off; delete d.written_off_at; delete d.written_off_note;
    }
    if (studioSide && !seesClients(user)) stripClient(d);
  }
  send(res, 200, list);
};
api['POST /api/dresses'] = async (req, res, user) => {
  if (!needDressDesk(user, res)) return;
  const b = await readBody(req);
  const cover = await maybeImage(b.cover_image);
  // Linking her account here is fine: a new dress has no money on it yet.
  const price = seesMoney(user) ? (b.price || 0) : 0; // only whoever sees dress money sets the price
  const r = await db.prepare('INSERT INTO dresses (customer_name,customer_user_id,phone,delivery_date,status,note,cover_image,assigned_to,price,brief) VALUES (?,?,?,?,?,?,?,?,?,?)').run(
    b.customer_name, b.customer_user_id || null, b.phone || null, b.delivery_date || null, b.status || 'open', b.note || null, cover, b.assigned_to || null, price,
    b.brief && typeof b.brief === 'object' ? JSON.stringify(b.brief) : null);
  const did = r.lastInsertRowid;
  await notifyRoles('admin', { type: 'dress', title: `New dress: ${b.customer_name}`, body: `${user.name} added a new dress booking`, link_page: 'dress', link_id: did, actor_name: user.name }, user.id);
  if (b.assigned_to) await notify(b.assigned_to, { type: 'assign', title: `You were assigned a dress: ${await dressLabelFor(b.assigned_to, { id: did, customer_name: b.customer_name })}`, body: `${user.name} assigned you a new dress`, link_page: 'dress', link_id: did, actor_name: user.name });
  if (b.customer_user_id) await notify(b.customer_user_id, { type: 'dress', title: 'A new dress was registered for you 👗', body: 'You can follow the updates here', link_page: 'dress', link_id: did, actor_name: user.name });
  send(res, 200, { id: did });
};
api['PUT /api/dresses/:id'] = async (req, res, user, url, params) => {
  if (!needDressDesk(user, res)) return;
  const b = await readBody(req); const c = await db.prepare('SELECT * FROM dresses WHERE id=?').get(params.id);
  if (!c) return send(res, 404, {});
  // Re-pointing a dress at another account hands that person its price, its
  // payments and its thread. Booking a new dress for her (or invite-client) is
  // Edit; moving an existing one to someone else is Approve.
  if (b.customer_user_id != null && String(b.customer_user_id) !== String(c.customer_user_id || '')
      && !need(user, res, 'dresses', 'approve')) return;
  const price = (seesMoney(user) && b.price != null) ? b.price : c.price; // only whoever sees dress money edits the price
  const measImg = (b.measure_image && b.measure_image.startsWith('data:')) ? await maybeImage(b.measure_image) : (b.measure_image ?? c.measure_image);
  const meas = b.measurements != null ? (typeof b.measurements === 'string' ? b.measurements : JSON.stringify(b.measurements)) : c.measurements;
  const brief = b.brief && typeof b.brief === 'object' ? JSON.stringify(b.brief) : c.brief;
  await db.prepare('UPDATE dresses SET customer_name=?,customer_user_id=?,phone=?,delivery_date=?,status=?,note=?,assigned_to=?,price=?,measurements=?,measure_note=?,measure_image=?,brief=?,cover_pos=? WHERE id=?').run(
    b.customer_name ?? c.customer_name, b.customer_user_id ?? c.customer_user_id, b.phone ?? c.phone, b.delivery_date ?? c.delivery_date, b.status ?? c.status, b.note ?? c.note, b.assigned_to ?? c.assigned_to, price, meas, b.measure_note ?? c.measure_note, measImg, brief, coverPos(b.cover_pos) ?? c.cover_pos, params.id);
  // --- notifications on status / assignment changes ---
  const did = Number(params.id);
  const stLabel = { open: 'New', in_progress: 'In progress', delivered: 'Delivered' };
  const statusChanged = b.status != null && b.status !== c.status;
  const assignChanged = b.assigned_to != null && String(b.assigned_to || '') !== String(c.assigned_to || '');
  if (statusChanged) {
    const st = stLabel[b.status] || b.status;
    if (c.assigned_to) await notify(c.assigned_to, { type: 'dress', title: `${await dressLabelFor(c.assigned_to, c, "'s dress")}: ${st}`, body: `${user.name} changed the dress status`, link_page: 'dress', link_id: did, actor_name: user.name });
    if (c.customer_user_id) await notify(c.customer_user_id, { type: 'dress', title: `Your dress is now: ${st}`, body: 'Your dress status changed', link_page: 'dress', link_id: did, actor_name: user.name });
    if (user.role === 'manager') await notifyRoles('admin', { type: 'dress', title: `${user.name} changed ${c.customer_name}'s dress to ${st}`, link_page: 'dress', link_id: did, actor_name: user.name }, user.id);
  }
  if (assignChanged && b.assigned_to) {
    await notify(b.assigned_to, { type: 'assign', title: `You were assigned a dress: ${await dressLabelFor(b.assigned_to, c)}`, body: `${user.name} assigned you this dress`, link_page: 'dress', link_id: did, actor_name: user.name });
    if (user.role === 'manager') await notifyRoles('admin', { type: 'assign', title: `${user.name} assigned ${c.customer_name}'s dress to a staff member`, link_page: 'dress', link_id: did, actor_name: user.name }, user.id);
  }
  send(res, 200, { ok: true });
};
api['DELETE /api/dresses/:id'] = async (req, res, user, url, params) => {
  if (!needDressDesk(user, res)) return;
  // Her payments go with the dress. Money records are not the desk's to erase:
  // a dress with money on it takes Full.
  const paid = (await db.prepare('SELECT COUNT(*) c FROM dress_payments WHERE dress_id=?').get(params.id)).c;
  if (paid && !need(user, res, 'dresses', 'full')) return;
  await db.prepare('DELETE FROM dresses WHERE id=?').run(params.id);
  await db.prepare('DELETE FROM dress_fittings WHERE dress_id=?').run(params.id);
  await db.prepare('DELETE FROM dress_images WHERE dress_id=?').run(params.id);
  await db.prepare('DELETE FROM dress_payments WHERE dress_id=?').run(params.id);
  await db.prepare('DELETE FROM dress_updates WHERE dress_id=?').run(params.id);
  // Material bought for the dress was still bought: keep the line on its invoice
  // (whose total is the sum of its lines) and just drop the dress it pointed at.
  await db.prepare('UPDATE purchase_lines SET dress_id=NULL WHERE dress_id=?').run(params.id);
  // Stock used on it was cut and does not come back: the moves stay, and their
  // value becomes a studio cost, "used on a removed dress" (section STOCK).
  await db.prepare('UPDATE stock_moves SET dress_id=NULL WHERE dress_id=?').run(params.id);
  // Its share of other costs and the hours logged on it go with it: the cost
  // itself stays in the books as a general studio cost, and the hours were
  // paid in the salary anyway.
  await db.prepare('DELETE FROM expense_dresses WHERE dress_id=?').run(params.id);
  await db.prepare('DELETE FROM dress_hours WHERE dress_id=?').run(params.id);
  send(res, 200, { ok: true });
};
// Wipe every dress at once — for clearing demo data off a fresh install. Admin
// only (a manager may delete dresses one by one, not empty the book), and the
// exact phrase has to come back in the body so a stray request cannot trigger it.
api['DELETE /api/dresses'] = async (req, res, user) => {
  if (!need(user, res, 'dresses', 'full')) return;
  const b = await readBody(req);
  // Taking the dress invoices with it empties part of the purchases book too.
  if (b.with_purchases && !need(user, res, 'purchases', 'full')) return;
  if (b.confirm !== PURGE_PHRASE) return send(res, 400, { error: `Send confirm: "${PURGE_PHRASE}" to do this.` });
  const dresses = await db.prepare('SELECT id FROM dresses').all();
  if (!dresses.length) return send(res, 200, { ok: true, dresses: 0, files: 0 });

  // Collect the files first: once the rows are gone their names are unrecoverable.
  const files = (await db.prepare('SELECT image FROM dress_images').all()).map((r) => r.image);
  let invoices = 0;
  if (b.with_purchases) {
    // Invoices holding nothing but dress lines go too; one with general spending
    // on it keeps that spending and survives.
    const empties = await db.prepare(`SELECT id, image FROM purchase_invoices WHERE id IN (
                                  SELECT DISTINCT invoice_id FROM purchase_lines WHERE dress_id IS NOT NULL
                                ) AND id NOT IN (
                                  SELECT invoice_id FROM purchase_lines WHERE dress_id IS NULL
                                )`).all();
    empties.forEach((inv) => files.push(inv.image));
    invoices = empties.length;
    await db.exec('DELETE FROM purchase_lines WHERE dress_id IS NOT NULL');
    for (const inv of empties) await db.prepare('DELETE FROM purchase_invoices WHERE id=?').run(inv.id);
  } else {
    await db.exec('UPDATE purchase_lines SET dress_id=NULL'); // spending stays on its invoice
  }
  await db.exec('UPDATE stock_moves SET dress_id=NULL WHERE dress_id IS NOT NULL'); // as DELETE /api/dresses/:id
  for (const t of ['dress_fittings', 'dress_images', 'dress_updates', 'dress_payments', 'expense_dresses', 'dress_hours', 'dresses']) await db.exec(`DELETE FROM ${t}`);

  let removed = 0;
  for (const f of files) { if (await store.remove(f)) removed++; }
  send(res, 200, { ok: true, dresses: dresses.length, invoices, files: removed });
};
// materials bought for a dress — the purchases book, read from the dress
// (operational; NOT price/deposit). Gate: purchases View; the dress side too.
api['GET /api/dresses/:id/purchases'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'dresses', 'view')) return;
  send(res, 200, await db.prepare(`SELECT l.id, l.invoice_id, l.item, l.amount, pi.shop, pi.invoice_date, pi.created_at,
      (SELECT name FROM vendors WHERE id=pi.vendor_id) vendor_name
    FROM purchase_lines l JOIN purchase_invoices pi ON pi.id=l.invoice_id
    WHERE l.dress_id=? ORDER BY pi.id DESC, l.id`).all(params.id));
};
// ================= DRESS COSTING (a dress is a project) =================
// What a dress really cost: the material bought for it (purchase_lines), its
// share of the studio's other costs (expense_dresses), and the hours the team
// spent on it (dress_hours) priced at what an hour of each person's salary is
// worth in that month (hourlyCost, the same rate the payslip pays overtime at).
// Each hour row keeps the rate it was priced at when it was written down
// (dress_hours.rate, never shown to the person herself), so a raise, a new
// shift or new days off later — or deleting the person — never rewrites what an
// earlier dress cost. Only a row without a stored rate (none are written that
// way any more) is priced at today's salary, and freezeHourRates fixes those
// before anything about the person's pay changes.
const cents = (n) => Math.round((Number(n) || 0) * 100) / 100;
const DAY_MAX_MIN = 16 * 60; // nobody works more than sixteen hours on one day
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
async function studioSettings() {
  const cfg = {}; (await db.prepare('SELECT key,value FROM settings').all()).forEach((r) => { cfg[r.key] = r.value; });
  return cfg;
}
// Still being made: not handed over, and not given up on. Hours and costs are
// put on these; a finished dress is history.
const dressIsOpen = (d) => !!d && d.status !== 'delivered' && !d.written_off;
// How a dress is named to this person: its client only for someone who may see
// clients, otherwise its number (as the dress list shows it to her).
const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// "2026-12-07" → "7 Dec", the way the screens write a day (fmtDay)
function dayShort(raw) {
  const s = String(raw || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return `${Number(s.slice(8, 10))} ${MON_SHORT[Number(s.slice(5, 7)) - 1] || ''}`.trim();
}
// `due: false` leaves the due date off (a stock move row already says its own day)
function dressTag(user, d, { due = true } = {}) {
  const name = seesClients(user) && d.customer_name ? d.customer_name : 'Dress #' + d.id;
  return due && d.delivery_date ? `${name} · due ${dayShort(d.delivery_date)}` : name;
}
// Was this written down within the last week? A person may take back her own
// hours for that long; after that they are part of a dress's cost and the
// owner's to correct.
function withinWeek(createdAt) {
  const t = Date.parse(String(createdAt || '').replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(createdAt || '')) ? '' : 'Z'));
  return Number.isFinite(t) && Date.now() - t <= 7 * 24 * 3600 * 1000;
}

// The people behind some hour rows, with what their salary says an hour is
// worth: read once, and each (person, month) rate worked out once.
async function currentRates(userIds) {
  const ids = [...new Set(userIds.map(Number).filter(Boolean))];
  const people = {};
  if (ids.length) {
    for (const u of await db.prepare(`SELECT id,name,base_salary,off_days,unpaid_off_days,shift_start,shift_end FROM users WHERE id IN (${ids.map(() => '?').join(',')})`).all(...ids)) people[u.id] = u;
  }
  const cfg = ids.length ? await studioSettings() : {};
  const rates = {};
  // 0 = no salary set: her time is written down as costing nothing
  const rate = (userId, month) => {
    const key = userId + '|' + month;
    if (!(key in rates)) {
      const u = people[userId];
      const h = u && Number(u.base_salary) > 0 && /^\d{4}-\d{2}$/.test(month) ? hourlyCost(u, month, cfg) : 0;
      rates[key] = Number.isFinite(h) && h > 0 ? h : 0;
    }
    return rates[key];
  };
  return { people, rate };
}
// Hour rows still without a stored rate get today's rate for their month,
// written onto them. Run before somebody's salary, shift or days off change and
// before she is deleted, so what is already on dresses keeps its price.
async function freezeHourRates(userId) {
  const open = await db.prepare('SELECT id, user_id, date FROM dress_hours WHERE user_id=? AND rate IS NULL').all(userId);
  if (!open.length) return;
  const { rate } = await currentRates([userId]);
  for (const h of open) await db.prepare('UPDATE dress_hours SET rate=? WHERE id=?').run(rate(h.user_id, String(h.date).slice(0, 7)), h.id);
}
// Prices hour rows. Each row is { user_id, date or month, minutes } plus what
// the stored rates already say: frozen (cost of minutes with a stored rate),
// frozen_paid (those of them at a rate above zero) and open_minutes (minutes
// with no stored rate, priced now at today's salary). A plain row with a
// `stored_rate` field is turned into these. Somebody with no salary (the owner
// herself) costs nothing: rate null, so the screen can say "no salary set"
// instead of pretending her time was free. base_salary never leaves here.
async function priceHours(rows) {
  for (const r of rows) {
    if ('stored_rate' in r) {
      const m = Number(r.minutes) || 0, sr = r.stored_rate;
      r.frozen = sr != null ? m / 60 * Number(sr) : 0;
      r.frozen_paid = sr != null && Number(sr) > 0 ? m : 0;
      r.open_minutes = sr == null ? m : 0;
    }
  }
  const { people, rate } = await currentRates(rows.map((r) => r.user_id));
  for (const r of rows) {
    const month = String(r.month || r.date || '').slice(0, 7);
    const open = Number(r.open_minutes) || 0;
    const now = open ? rate(r.user_id, month) : 0;
    r.cost = (Number(r.frozen) || 0) + open / 60 * now;
    r.paid_minutes = (Number(r.frozen_paid) || 0) + (now > 0 ? open : 0);
    r.rate = r.paid_minutes > 0 ? r.cost / (r.paid_minutes / 60) : null;
    const u = people[r.user_id];
    if (!r.name && u) r.name = u.name;
  }
  return rows;
}
// Every dress's costs at once, for the dress list and the profit page: one
// query per kind of cost rather than three per dress.
async function dressCostTotals() {
  const by = (rows) => { const o = {}; for (const r of rows) o[r.dress_id] = Number(r.t) || 0; return o; };
  const materials = by(await db.prepare('SELECT dress_id, SUM(amount) t FROM purchase_lines WHERE dress_id IS NOT NULL GROUP BY dress_id').all());
  // plus stock USED on it (live uses, priced when taken; section STOCK)
  for (const r of await db.prepare("SELECT dress_id, -SUM(value) t FROM stock_moves WHERE kind='use' AND undone_by_move IS NULL AND dress_id IS NOT NULL GROUP BY dress_id").all()) {
    materials[r.dress_id] = (materials[r.dress_id] || 0) + (Number(r.t) || 0);
  }
  const other = by(await db.prepare('SELECT dress_id, SUM(amount) t FROM expense_dresses GROUP BY dress_id').all());
  const hours = await priceHours(await db.prepare(`SELECT dress_id, user_id, substr(date,1,7) month, SUM(minutes) minutes,
      SUM(CASE WHEN rate IS NOT NULL THEN minutes * rate ELSE 0 END) / 60.0 frozen,
      SUM(CASE WHEN rate > 0 THEN minutes ELSE 0 END) frozen_paid,
      SUM(CASE WHEN rate IS NULL THEN minutes ELSE 0 END) open_minutes
    FROM dress_hours GROUP BY dress_id, user_id, substr(date,1,7)`).all());
  const labour = {};
  for (const h of hours) labour[h.dress_id] = (labour[h.dress_id] || 0) + h.cost;
  return { materials, other, labour };
}

// One dress's costs, line by line: what the Costs tab draws. Money, so it
// takes the money flag on top of Dresses Approve (who sees a dress's price).
api['GET /api/dresses/:id/costs'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'dresses', 'approve')) return;
  if (!seesMoney(user)) return send(res, 403, { error: 'A dress\'s costs are money: they need the money right' });
  const d = await db.prepare('SELECT id, price, written_off FROM dresses WHERE id=?').get(params.id);
  if (!d) return send(res, 404, { error: 'not found' });
  const paid = Number((await db.prepare('SELECT COALESCE(SUM(amount),0) s FROM dress_payments WHERE dress_id=?').get(d.id)).s) || 0;
  // as on the dress list: a written-off dress sold for what actually came in
  const soldFor = d.written_off ? paid : (Number(d.price) || 0);
  const materials = await db.prepare(`SELECT l.id line_id, l.invoice_id, l.item, l.amount, pi.shop,
      (SELECT name FROM vendors WHERE id=pi.vendor_id) vendor_name,
      COALESCE(pi.invoice_date, substr(pi.created_at,1,10)) date, pi.image
    FROM purchase_lines l JOIN purchase_invoices pi ON pi.id=l.invoice_id
    WHERE l.dress_id=? ORDER BY date DESC, l.id`).all(d.id);
  for (const x of materials) x.source = 'purchase';
  // stock taken onto the dress, each at the price stored when it was taken
  const today = studioNow().date;
  const fromStock = (await db.prepare(`SELECT m.*, i.name, i.variant, i.unit, u.name by_name FROM stock_moves m
      JOIN stock_items i ON i.id=m.item_id LEFT JOIN users u ON u.id=m.created_by
    WHERE m.dress_id=? AND m.kind='use' AND m.undone_by_move IS NULL ORDER BY m.date DESC, m.id DESC`).all(d.id)).map((m) => ({
    source: 'stock', move_id: m.id, item_id: m.item_id, item: m.name, variant: m.variant, qty: q3(-m.qty), unit: m.unit,
    unit_cost: m.unit_cost, amount: cents(-m.value), date: m.date, day: m.day, by_name: m.by_name || 'Removed person',
    can_undo: !undoProblem(user, m, [], null, today),
  }));
  // each share with the cost it came from, and how much of that cost is
  // already on dresses (this one included), so the screen can offer the rest
  const other = await db.prepare(`SELECT s.id share_id, s.expense_id, e.type, e.note,
      (SELECT name FROM vendors WHERE id=e.vendor_id) vendor_name,
      COALESCE(e.date, substr(e.created_at,1,10)) date, s.amount, e.amount expense_amount,
      (SELECT SUM(amount) FROM expense_dresses WHERE expense_id=e.id) expense_assigned,
      e.image, (SELECT name FROM users WHERE id=e.paid_by) paid_by_name
    FROM expense_dresses s JOIN expenses e ON e.id=s.expense_id
    WHERE s.dress_id=? ORDER BY date DESC, s.id`).all(d.id);
  const entries = await db.prepare(`SELECT h.id, h.user_id, u.name, h.date, h.minutes, h.note, h.rate
    FROM dress_hours h LEFT JOIN users u ON u.id=h.user_id
    WHERE h.dress_id=? ORDER BY h.date DESC, h.id DESC`).all(d.id);
  // priced entry by entry (each at the rate stored with it), then one line per person
  const priced = await priceHours(entries.map((e) => ({ user_id: e.user_id, date: e.date, minutes: e.minutes, name: e.name, stored_rate: e.rate })));
  const per = {};
  let rawLabour = 0;
  for (const p of priced) {
    const g = per[p.user_id] || (per[p.user_id] = { user_id: p.user_id, name: p.name, minutes: 0, cost: 0, paidMin: 0 });
    g.minutes += Number(p.minutes) || 0; g.cost += p.cost; g.paidMin += p.paid_minutes;
    rawLabour += p.cost;
  }
  // One person's hourly rate, or her cost next to her hours, gives back her
  // salary (rate × the hours her month asks for). Those are payroll's to see;
  // without payroll View the tab gets the hours and only the dress's total.
  const seesPay = can(user, 'payroll', 'view');
  const labour = Object.values(per).sort((a, b) => b.cost - a.cost || b.minutes - a.minutes).map((g) => ({
    user_id: g.user_id, name: g.name || 'Removed person', minutes: g.minutes,
    // over several months the rate is the average the hours were paid at
    rate: seesPay && g.paidMin ? cents(g.cost / (g.paidMin / 60)) : null,
    cost: seesPay ? cents(g.cost) : null,
  }));
  const tStock = cents(fromStock.reduce((a, x) => a + (Number(x.amount) || 0), 0));
  const tMat = cents(materials.reduce((a, x) => a + (Number(x.amount) || 0), 0) + tStock);
  materials.push(...fromStock);
  const tOther = cents(other.reduce((a, x) => a + (Number(x.amount) || 0), 0));
  // the unrounded sum, rounded once, exactly as the dress list does it, so the
  // list and this tab never differ by a piastre
  const tLab = cents(rawLabour);
  // who can be picked in "＋ Log hours": everybody who works here (the tab's
  // right — Dresses Approve — may log hours for any of them)
  const team = await db.prepare(`SELECT id, name FROM users WHERE role IN (${EMPLOYEE_ROLES.map(() => '?').join(',')}) AND active=1 ORDER BY name`).all(...EMPLOYEE_ROLES);
  const cost = cents(tMat + tOther + tLab);
  const profit = cents(soldFor - cost);
  send(res, 200, {
    id: d.id, price: Number(d.price) || 0, paid, sold_for: soldFor, written_off: !!d.written_off,
    materials, other, labour, team, sees_pay: seesPay,
    labour_entries: entries.map((e) => ({ id: e.id, user_id: e.user_id, name: e.name || 'Removed person', date: e.date, minutes: e.minutes, note: e.note })),
    totals: { materials: tMat, materials_from_stock: tStock, other: tOther, labour: tLab, cost, profit, margin: soldFor > 0 ? Math.round((profit / soldFor) * 1000) / 10 : null },
  });
};

// ---- a cost's shares over dresses ----
// The dress shares one cost is split into, checked: each dress real and named
// once, each share above zero, together no more than the cost itself (what is
// left over stays a general studio cost).
async function cleanShares(raw, total) {
  if (!Array.isArray(raw)) return { error: 'shares must be a list' };
  const out = []; const seen = new Set();
  for (const s of raw) {
    const dressId = Number(s && s.dress_id);
    const amount = cents(s && s.amount);
    if (!dressId) return { error: 'Pick a dress for every share' };
    if (seen.has(dressId)) return { error: 'Each dress only once — put its whole share on one line' };
    if (!(amount > 0)) return { error: 'Every share needs an amount above zero' };
    seen.add(dressId); out.push({ dress_id: dressId, amount });
  }
  if (out.length) {
    const ids = out.map((s) => s.dress_id);
    const found = await db.prepare(`SELECT id FROM dresses WHERE id IN (${ids.map(() => '?').join(',')})`).all(...ids);
    if (found.length !== ids.length) return { error: 'One of those dresses no longer exists' };
  }
  const sum = cents(out.reduce((a, s) => a + s.amount, 0));
  if (sum > cents(total) + 0.001) return { error: `The dress shares come to ${money0(sum)} — more than the cost itself (${money0(cents(total))})` };
  return { shares: out };
}
// What a form sent about dresses: a whole list of shares, or one dress taking
// the whole amount. null = the form said nothing, so nothing changes.
function sharesAsked(b, total) {
  if (Array.isArray(b.shares)) return b.shares;
  if (b.dress_id) return [{ dress_id: b.dress_id, amount: total }];
  return null;
}
async function writeShares(tx, expenseId, shares, by) {
  await tx.prepare('DELETE FROM expense_dresses WHERE expense_id=?').run(expenseId);
  for (const s of shares) await tx.prepare('INSERT INTO expense_dresses (expense_id,dress_id,amount,created_by) VALUES (?,?,?,?)').run(expenseId, s.dress_id, s.amount, by);
}
// A wage never goes on a dress: the hours spent on a dress are already counted
// as its labour, so it would be paid for twice. That covers a salary sent
// through payroll and a wage typed in by hand under the Salaries heading.
const isWage = (e) => !!(e && e.salary_payment_id) || /^salar(y|ies)$/i.test(String((e && e.type) || '').trim());
const WAGE_ON_DRESS = 'A salary is never put on a dress — the hours spent on a dress are already counted as its labour.';
// Is this her own cash spend, still hers to change? The rule for taking one
// back (DELETE /api/floats/spend/:id): she paid it, she wrote it down, today.
const ownSpendToday = (e, user) => e.paid_by === user.id && e.recorded_by === user.id
  && String(e.created_at || '').slice(0, 10) === new Date().toISOString().slice(0, 10);

/* Put a cost on one dress, split it over several, or take it off them all
   (shares: []). The books (finance Edit) may do it to any cost; the woman who
   spent it from her own float may do it to hers on the day she wrote it down,
   the same window she has to take it back. A wage never goes on a dress: the
   hours are already counted as labour, so it would be paid for twice. */
api['PUT /api/expenses/:id/dresses'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  const e = await db.prepare('SELECT * FROM expenses WHERE id=?').get(params.id);
  if (!e) return send(res, 404, { error: 'not found' });
  if (isWage(e)) return send(res, 400, { error: WAGE_ON_DRESS });
  if (!can(user, 'finance', 'edit')) {
    if (e.paid_by !== user.id || e.recorded_by !== user.id || !can(user, 'dresses', 'view')) return send(res, 403, { error: 'forbidden' });
    if (!ownSpendToday(e, user)) return send(res, 400, { error: 'This was written down before today — ask Dalia to change it.' });
  }
  const b = await readBody(req);
  const c = await cleanShares(Array.isArray(b.shares) ? b.shares : [], e.amount);
  if (c.error) return send(res, 400, { error: c.error });
  await db.transaction((tx) => writeShares(tx, e.id, c.shares, user.id));
  send(res, 200, { ok: true, shares: c.shares, assigned: cents(c.shares.reduce((a, s) => a + s.amount, 0)) });
};

/* One material line split over several dresses (or partly off them: dress_id
   null). The line becomes several lines on the same invoice, so the invoice
   still adds up to what was paid: the parts must come to the line's amount to
   the piastre, and the last part takes any rounding so the sum is exact. The
   first part keeps the line's own id. */
api['PUT /api/purchase-lines/:id/split'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'purchases', 'edit')) return;
  const line = await db.prepare('SELECT * FROM purchase_lines WHERE id=?').get(params.id);
  if (!line) return send(res, 404, { error: 'not found' });
  if (line.stock_item_id) return send(res, 400, { error: 'A stock line is used dress by dress from Stock' });
  const total = cents(line.amount);
  if (!(total > 0)) return send(res, 400, { error: 'This line has no amount to split' });
  const b = await readBody(req);
  const raw = Array.isArray(b.parts) ? b.parts : [];
  if (!raw.length) return send(res, 400, { error: 'Say how the line is split' });
  if (raw.length > 20) return send(res, 400, { error: 'At most 20 parts' });
  const parts = [];
  for (const p of raw) {
    const dressId = p && p.dress_id ? Number(p.dress_id) : null;
    const amount = cents(p && p.amount);
    if (p && p.dress_id && !dressId) return send(res, 400, { error: 'Pick a dress for every part' });
    if (!(amount > 0)) return send(res, 400, { error: 'Every part needs an amount above zero' });
    parts.push({ dress_id: dressId, amount });
  }
  const sum = cents(parts.reduce((a, p) => a + p.amount, 0));
  if (Math.abs(sum - total) >= 0.005) return send(res, 400, { error: `The parts come to ${money0(sum)} but the line is ${money0(total)} — they must match exactly` });
  const ids = [...new Set(parts.map((p) => p.dress_id).filter(Boolean))];
  if (ids.length) {
    const found = await db.prepare(`SELECT id FROM dresses WHERE id IN (${ids.map(() => '?').join(',')})`).all(...ids);
    if (found.length !== ids.length) return send(res, 400, { error: 'One of those dresses no longer exists' });
  }
  // exact: whatever rounding there was lands on the last part. It is taken from
  // the amount as stored, not the rounded one, so an older line with more than
  // two decimals still leaves the invoice total exactly where it was.
  const stored = Number(line.amount) || 0;
  parts[parts.length - 1].amount = Math.round((stored - parts.slice(0, -1).reduce((a, p) => a + p.amount, 0)) * 1e6) / 1e6;
  if (!(parts[parts.length - 1].amount > 0)) return send(res, 400, { error: 'Every part needs an amount above zero' });
  const base = String(line.item || 'Material');
  const item = parts.length > 1 && !/\(share\)$/.test(base) ? `${base} (share)` : line.item;
  const out = await db.transaction(async (tx) => {
    await tx.prepare('UPDATE purchase_lines SET dress_id=?, item=?, amount=? WHERE id=?').run(parts[0].dress_id, item, parts[0].amount, line.id);
    const made = [line.id];
    for (const p of parts.slice(1)) {
      const r = await tx.prepare('INSERT INTO purchase_lines (invoice_id,dress_id,item,amount) VALUES (?,?,?,?)').run(line.invoice_id, p.dress_id, item, p.amount);
      made.push(r.lastInsertRowid);
    }
    return made;
  });
  send(res, 200, { ok: true, ids: out });
};

// ---- hours spent on a dress ----
/* Somebody logs time on a dress. Her own: anyone who works here and can see the
   dress book, on a dress still being made, for a day in the last week (not a
   day still to come). Somebody else's: HR Edit or Dresses Approve, on any
   dress. One entry is at most sixteen hours, and so is one person's day. */
api['POST /api/dress-hours'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  const b = await readBody(req);
  const forOther = b.user_id != null && b.user_id !== '' && Number(b.user_id) !== user.id;
  const uid = forOther ? Number(b.user_id) : user.id;
  if (forOther) {
    if (!can(user, 'hr', 'edit') && !can(user, 'dresses', 'approve')) return send(res, 403, { error: 'Logging somebody else\'s hours needs HR Edit or Dresses Approve' });
    const who = await db.prepare('SELECT id, role FROM users WHERE id=?').get(uid);
    if (!who || !EMPLOYEE_ROLES.includes(who.role)) return send(res, 400, { error: 'Hours are logged for somebody who works here' });
  } else {
    if (!requireEmployee(user, res)) return;
    if (!need(user, res, 'dresses', 'view')) return;
  }
  // The finished-dress and last-week limits are there so staff cannot rewrite
  // history; whoever may log anybody's hours (and correct them) is not held to
  // them for her own either — the owner costing a delivered dress herself.
  const boss = can(user, 'hr', 'edit') || can(user, 'dresses', 'approve');
  const limited = !forOther && !boss;
  const d = await db.prepare('SELECT id, status, written_off FROM dresses WHERE id=?').get(b.dress_id);
  if (!d) return send(res, 404, { error: 'That dress no longer exists' });
  if (limited && !dressIsOpen(d)) return send(res, 400, { error: 'That dress is finished — ask Dalia to log hours on it' });
  const today = studioNow().date;
  const date = b.date ? String(b.date).slice(0, 10) : today;
  if (!isDay(date)) return send(res, 400, { error: 'Which day?' });
  if (date > today) return send(res, 400, { error: 'Hours cannot be logged for a day that has not come yet' });
  if (limited) {
    const weekAgo = new Date(Date.parse(today + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
    if (date < weekAgo) return send(res, 400, { error: 'Only the last seven days can be logged — ask Dalia for anything older' });
  }
  const minutes = Math.round(Number(b.minutes));
  if (!(minutes >= 1 && minutes <= DAY_MAX_MIN)) return send(res, 400, { error: 'Between 1 minute and 16 hours' });
  const day = Number((await db.prepare('SELECT COALESCE(SUM(minutes),0) t FROM dress_hours WHERE user_id=? AND date=?').get(uid, date)).t) || 0;
  if (day + minutes > DAY_MAX_MIN) return send(res, 400, { error: `That makes ${min2hm(day + minutes)} on ${date} — one day holds at most 16 hours (${min2hm(day)} already logged)` });
  const note = b.note ? String(b.note).trim().slice(0, 300) || null : null;
  // priced now, at what an hour of her salary is worth in that month, and kept
  // with the row: a raise or a new shift later does not reprice this dress
  const rate = (await currentRates([uid])).rate(uid, date.slice(0, 7));
  const r = await db.prepare('INSERT INTO dress_hours (dress_id,user_id,date,minutes,note,created_by,rate) VALUES (?,?,?,?,?,?,?)').run(d.id, uid, date, minutes, note, user.id, rate);
  send(res, 200, { id: r.lastInsertRowid, day_minutes: day + minutes });
};
/* Logged hours. Anyone who works here reads her own (mine=1, or always when
   that is all she may read); HR View or Dresses Approve read everybody's. Hours
   only — what they cost is on the dress's Costs tab, for the money flag. */
api['GET /api/dress-hours'] = async (req, res, user, url) => {
  if (!requireAuth(user, res)) return;
  const q = url.searchParams;
  const readsAll = can(user, 'hr', 'view') || can(user, 'dresses', 'approve');
  const mine = q.get('mine') === '1' || !readsAll;
  if (mine && !requireEmployee(user, res)) return;
  const where = [], args = [];
  if (mine) { where.push('h.user_id=?'); args.push(user.id); }
  else if (q.get('user_id')) { where.push('h.user_id=?'); args.push(Number(q.get('user_id'))); }
  if (q.get('dress_id')) { where.push('h.dress_id=?'); args.push(Number(q.get('dress_id'))); }
  if (isDay(q.get('date'))) { where.push('h.date=?'); args.push(q.get('date')); }
  if (isDay(q.get('from'))) { where.push('h.date>=?'); args.push(q.get('from')); }
  if (isDay(q.get('to'))) { where.push('h.date<=?'); args.push(q.get('to')); }
  const rows = await db.prepare(`SELECT h.id, h.dress_id, h.user_id, u.name, h.date, h.minutes, h.note, h.created_at,
      d.customer_name, d.delivery_date
    FROM dress_hours h LEFT JOIN users u ON u.id=h.user_id LEFT JOIN dresses d ON d.id=h.dress_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY h.date DESC, h.id DESC LIMIT 500`).all(...args);
  const boss = can(user, 'hr', 'edit') || can(user, 'dresses', 'approve');
  send(res, 200, rows.map((r) => ({
    id: r.id, dress_id: r.dress_id, dress_label: dressTag(user, { id: r.dress_id, customer_name: r.customer_name, delivery_date: r.delivery_date }),
    user_id: r.user_id, name: r.name, date: r.date, minutes: r.minutes, note: r.note, created_at: r.created_at,
    can_delete: boss || (r.user_id === user.id && withinWeek(r.created_at)),
  })));
};
// Her own entry for a week after she wrote it; anybody's for HR Edit or Dresses Approve.
api['DELETE /api/dress-hours/:id'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  const h = await db.prepare('SELECT * FROM dress_hours WHERE id=?').get(params.id);
  if (!h) return send(res, 404, { error: 'not found' });
  if (!(can(user, 'hr', 'edit') || can(user, 'dresses', 'approve'))) {
    if (h.user_id !== user.id) return send(res, 403, { error: 'forbidden' });
    if (!withinWeek(h.created_at)) return send(res, 400, { error: 'This was logged more than a week ago — ask Dalia to take it off.' });
  }
  await db.prepare('DELETE FROM dress_hours WHERE id=?').run(h.id);
  send(res, 200, { ok: true });
};
/* The picker behind "Log my hours" and "For which dress?": the dresses still
   being made, hers first, then the soonest due. Named by number unless she
   may see clients. For somebody who works here it also says how long she has
   been in today and how much of that is already logged, so check-out can
   offer the rest. */
api['GET /api/my-dresses-to-log'] = async (req, res, user, url) => {
  if (!requireAuth(user, res)) return;
  // ?delivered=1 (Use from stock): delivered dresses too, after the open ones —
  // a dress that comes back for a late alteration may take stock (decision c).
  // A written-off dress is closed either way.
  const withDelivered = !!(url && url.searchParams && url.searchParams.get('delivered') === '1');
  const rows = await db.prepare(`SELECT id, customer_name, delivery_date, status, assigned_to, cover_image FROM dresses
    WHERE ${withDelivered ? '1=1' : "COALESCE(status,'open') <> 'delivered'"} AND COALESCE(written_off,0) = 0
    ORDER BY (COALESCE(status,'open') = 'delivered'), (assigned_to = ?) DESC, delivery_date IS NULL, delivery_date, id DESC`).all(user.id);
  const dresses = rows.map((d) => {
    const delivered = d.status === 'delivered';
    return {
      id: d.id, label: delivered ? `${dressTag(user, d, { due: false })} · delivered` : dressTag(user, d), delivery_date: d.delivery_date, status: d.status || 'open',
      mine: d.assigned_to === user.id, cover_image: d.cover_image, delivered,
    };
  });
  let today = null;
  if (EMPLOYEE_ROLES.includes(user.role)) {
    const { date, time } = studioNow();
    const a = await db.prepare('SELECT check_in, check_out FROM attendance WHERE user_id=? AND date=?').get(user.id, date);
    const worked = a && a.check_in ? Math.max(0, hm2min(a.check_out || time) - hm2min(a.check_in)) : 0;
    const logged = Number((await db.prepare('SELECT COALESCE(SUM(minutes),0) t FROM dress_hours WHERE user_id=? AND date=?').get(user.id, date)).t) || 0;
    today = { date, check_in: (a && a.check_in) || null, check_out: (a && a.check_out) || null, worked_minutes: worked, logged_minutes: logged, left_minutes: Math.max(0, worked - logged) };
  }
  send(res, 200, { dresses, today });
};

// ---- dress payments (client deposits/installments) — admin only (price is admin-only) ----
api['GET /api/dresses/:id/payments'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'dresses', 'approve')) return;
  send(res, 200, await db.prepare('SELECT * FROM dress_payments WHERE dress_id=? ORDER BY COALESCE(paid_at,created_at) DESC, id DESC').all(params.id));
};
/* The balance on a dress that is never coming. Not a deletion: the dress keeps
   the price she agreed and gains the date it was given up on, so it can be put
   back if the money does arrive after all. */
api['PUT /api/dresses/:id/write-off'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'dresses', 'approve')) return;
  const b = await readBody(req);
  const d = await db.prepare('SELECT id FROM dresses WHERE id=?').get(params.id);
  if (!d) return send(res, 404, { error: 'not found' });
  if (b.off) {
    await db.prepare("UPDATE dresses SET written_off=1, written_off_at=COALESCE(written_off_at, date('now')), written_off_note=? WHERE id=?")
      .run(b.note || null, params.id);
  } else {
    await db.prepare('UPDATE dresses SET written_off=0, written_off_at=NULL, written_off_note=NULL WHERE id=?').run(params.id);
  }
  send(res, 200, { ok: true });
};
api['POST /api/dresses/:id/payments'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'dresses', 'approve')) return;
  const b = await readBody(req);
  if (!b.amount) return send(res, 400, { error: 'Amount is required' });
  const img = await maybeImage(b.image);
  const method = b.method === 'cash' ? 'cash' : 'transfer';
  // Deposit or instalment. Not asked twice: with nothing said, the first money
  // on a dress is its deposit and everything after it an instalment.
  let kind = b.kind === 'deposit' || b.kind === 'payment' ? b.kind : null;
  if (!kind) {
    const n = (await db.prepare('SELECT COUNT(*) c FROM dress_payments WHERE dress_id=?').get(params.id)).c;
    kind = n ? 'payment' : 'deposit';
  }
  const r = await db.prepare("INSERT INTO dress_payments (dress_id,amount,method,note,image,paid_at,kind) VALUES (?,?,?,?,?,COALESCE(?,datetime('now')),?)")
    .run(params.id, b.amount, method, b.note || null, img, b.paid_at || null, kind);
  // Money on a dress somebody gave up on contradicts the giving-up. Nothing is
  // changed here — a part-settlement is a real thing, and the books are not
  // rewritten behind him — but the screen is told, so it can ask.
  const d = await db.prepare('SELECT written_off, price, COALESCE((SELECT SUM(amount) FROM dress_payments WHERE dress_id=?),0) paid FROM dresses WHERE id=?').get(params.id, params.id);
  send(res, 200, { id: r.lastInsertRowid,
    written_off: !!(d && d.written_off),
    still_owed: d ? Math.max(0, (d.price || 0) - (d.paid || 0)) : 0 });
};
api['DELETE /api/dress-payments/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'dresses', 'approve')) return; await db.prepare('DELETE FROM dress_payments WHERE id=?').run(params.id); send(res, 200, { ok: true }); };
api['POST /api/dresses/:id/fittings'] = async (req, res, user, url, params) => {
  if (!needDressDesk(user, res)) return;
  const b = await readBody(req);
  const r = await db.prepare('INSERT INTO dress_fittings (dress_id,fitting_date,note,done) VALUES (?,?,?,?)').run(params.id, b.fitting_date, b.note || null, b.done ? 1 : 0);
  send(res, 200, { id: r.lastInsertRowid });
};
api['DELETE /api/fittings/:id'] = async (req, res, user, url, params) => { if (!needDressDesk(user, res)) return; await db.prepare('DELETE FROM dress_fittings WHERE id=?').run(params.id); send(res, 200, { ok: true }); };
api['POST /api/dresses/:id/images'] = async (req, res, user, url, params) => {
  if (!needDressDesk(user, res)) return;
  const b = await readBody(req);
  const img = await maybeImage(b.image);
  // A row is either an uploaded file or a link to a video somewhere else.
  const link = img ? null : videoLink(b.video_url);
  if (!img && !link) return send(res, 400, { error: 'Add a photo, a video, or a video link' });
  const pos = (await db.prepare('SELECT COALESCE(MAX(position),-1)+1 p FROM dress_images WHERE dress_id=?').get(params.id)).p;
  const r = await db.prepare('INSERT INTO dress_images (dress_id,image,video_url,caption,position) VALUES (?,?,?,?,?)')
    .run(params.id, img || '', link, b.caption || null, pos);
  // The cover is the card's photo, so a video — uploaded or linked — is never it.
  const isPhoto = img && !/\.(mp4|mov|webm)$/i.test(img);
  if (isPhoto && !(await db.prepare('SELECT cover_image FROM dresses WHERE id=?').get(params.id)).cover_image) {
    await db.prepare('UPDATE dresses SET cover_image=? WHERE id=?').run(img, params.id);
  }
  send(res, 200, { id: r.lastInsertRowid });
};
// reorder photos; first in the order becomes the cover shown outside
api['PUT /api/dresses/:id/image-order'] = async (req, res, user, url, params) => {
  if (!needDressDesk(user, res)) return;
  const b = await readBody(req);
  const order = Array.isArray(b.order) ? b.order : [];
  for (const [i, imgId] of order.entries()) await db.prepare('UPDATE dress_images SET position=? WHERE id=? AND dress_id=?').run(i, imgId, params.id);
  if (order.length) {
    const first = await db.prepare('SELECT image FROM dress_images WHERE id=? AND dress_id=?').get(order[0], params.id);
    if (first) await db.prepare('UPDATE dresses SET cover_image=? WHERE id=?').run(first.image, params.id);
  }
  send(res, 200, { ok: true });
};
api['DELETE /api/dress-images/:id'] = async (req, res, user, url, params) => {
  if (!needDressDesk(user, res)) return;
  const img = await db.prepare('SELECT * FROM dress_images WHERE id=?').get(params.id);
  await db.prepare('DELETE FROM dress_images WHERE id=?').run(params.id);
  if (img) { // if the deleted photo was the cover, promote the next one (or clear)
    const dr = await db.prepare('SELECT cover_image FROM dresses WHERE id=?').get(img.dress_id);
    if (dr && dr.cover_image === img.image) {
      const next = await db.prepare("SELECT image FROM dress_images WHERE dress_id=? AND image<>'' AND image NOT LIKE '%.mp4' AND image NOT LIKE '%.mov' AND image NOT LIKE '%.webm' ORDER BY position,id LIMIT 1").get(img.dress_id);
      await db.prepare('UPDATE dresses SET cover_image=? WHERE id=?').run(next ? next.image : null, img.dress_id);
    }
  }
  send(res, 200, { ok: true });
};

// ================= STAFF HR =================
api['GET /api/attendance'] = async (req, res, user, url) => {
  const uid = url.searchParams.get('user_id');
  const round = url.searchParams.get('round_id');
  // Her own days, whoever she is. A check-in screen asks for this: without it a
  // manager — or the owner, now that she clocks in too — was handed the whole
  // studio's rows and the screen read them as hers.
  if (url.searchParams.get('mine')) return send(res, 200, await db.prepare('SELECT * FROM attendance WHERE user_id=? ORDER BY date DESC').all(user.id));
  // Two books share this table. The students' days (a round's register) are
  // the academy's business; the employees' hours are HR's, and nobody else's
  // like the attendance book below. Each right opens its own half; her own
  // days are always hers.
  const seesTeam = can(user, 'hr', 'view');
  const seesStudents = can(user, 'academy', 'view');
  if (seesTeam || seesStudents) {
    const me = Number(user.id);
    const which = seesTeam && seesStudents ? ''
      : seesTeam ? ` AND (u.role<>'trainee' OR u.id=${me})`
        : ` AND (u.role='trainee' OR u.id=${me})`;
    if (round) return send(res, 200, await db.prepare(`SELECT a.*,u.name user_name FROM attendance a JOIN users u ON u.id=a.user_id WHERE u.round_id=?${which} ORDER BY a.date DESC`).all(round));
    if (uid) return send(res, 200, await db.prepare(`SELECT a.*,u.name user_name FROM attendance a JOIN users u ON u.id=a.user_id WHERE a.user_id=?${which} ORDER BY date DESC`).all(uid));
    // Nothing asked for: HR gets the latest of everybody it may see; the
    // academy side gets her own timeline (the check-in screen), below.
    if (seesTeam) return send(res, 200, await db.prepare(`SELECT a.*,u.name user_name FROM attendance a JOIN users u ON u.id=a.user_id WHERE 1=1${which} ORDER BY date DESC LIMIT 300`).all());
  }
  send(res, 200, await db.prepare('SELECT * FROM attendance WHERE user_id=? ORDER BY date DESC').all(user.id));
};
/* The attendance book: who came in and who went home, day by day, for the whole
   studio. HR's alone (the owner's, by preset) — a manager can see her own hours
   and a staff member hers, but the comings and goings of everybody is not
   theirs to read. */
api['GET /api/attendance/log'] = async (req, res, user, url) => {
  if (!need(user, res, 'hr', 'view')) return;
  const from = String(url.searchParams.get('from') || '').slice(0, 10);
  const to = String(url.searchParams.get('to') || '').slice(0, 10);
  const ymd = /^\d{4}-\d{2}-\d{2}$/;
  if (!ymd.test(from) || !ymd.test(to)) return send(res, 400, { error: 'from and to are needed, as YYYY-MM-DD' });
  const rows = await db.prepare(`SELECT a.id,a.user_id,a.date,a.check_in,a.check_out,a.note,
      u.name user_name, u.job_title, u.role, u.shift_start, u.off_days
    FROM attendance a JOIN users u ON u.id=a.user_id
    WHERE u.role IN ('staff','manager','admin') AND a.date >= ? AND a.date <= ?
    ORDER BY a.date DESC, u.name`).all(from, to);
  for (const r of rows) delete r.off_days;   // the book shows the days, not the roster
  send(res, 200, rows);
};
function haversine(lat1, lon1, lat2, lon2) { // metres between two lat/lng points
  const R = 6371000, toR = (d) => d * Math.PI / 180;
  const dLat = toR(lat2 - lat1), dLon = toR(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toR(lat1)) * Math.cos(toR(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
// The studio's clock, which is the only one that means anything on a timesheet.
//
// A container's own clock is UTC unless somebody says otherwise, so reading the
// date and the time off it recorded a seven in the evening in Cairo as four —
// three hours short on every shift, and the staff watching a clock on their own
// phone showing the right time while the row said something else. Worse, a time
// typed into a manual log is whatever the person in Cairo meant by it, so the
// two sources disagreed and a day could end before it began.
//
// Named zone rather than a fixed offset, so the hour Egypt moves its clocks is
// not an hour this gets wrong.
const STUDIO_TZ = process.env.STUDIO_TZ || 'Africa/Cairo';
let studioClock;
try {
  studioClock = new Intl.DateTimeFormat('en-GB', {
    timeZone: STUDIO_TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
} catch (e) {
  console.warn(`STUDIO_TZ "${STUDIO_TZ}" is not a timezone this system knows; falling back to UTC.`);
  studioClock = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
}
function studioNow(at = new Date()) {
  const p = {};
  for (const part of studioClock.formatToParts(at)) p[part.type] = part.value;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

api['GET /api/clock'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  send(res, 200, { ...studioNow(), zone: STUDIO_TZ });
};

api['POST /api/attendance/check'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  // Only people who keep a timesheet check in: the team and the students.
  // A client or a visitor has no day to write down.
  if (![...EMPLOYEE_ROLES, 'trainee'].includes(user.role)) return send(res, 403, { error: 'forbidden' });
  const b = await readBody(req);
  // geofence: if enabled, the check must happen within the studio radius
  const cfg = {}; (await db.prepare('SELECT key,value FROM settings').all()).forEach((r) => { cfg[r.key] = r.value; });
  if (cfg.geo_enabled === '1' && cfg.geo_lat && cfg.geo_lng) {
    if (b.lat == null || b.lng == null) return send(res, 400, { error: 'Location needed — turn on location and try again' });
    const dist = haversine(Number(cfg.geo_lat), Number(cfg.geo_lng), Number(b.lat), Number(b.lng));
    const radius = Number(cfg.geo_radius) || 150;
    if (dist > radius) return send(res, 403, { error: `You are ${Math.round(dist)}m from the studio — you must be within ${radius}m to check in/out` });
  }
  const { date: today, time: now } = studioNow();
  let rec = await db.prepare('SELECT * FROM attendance WHERE user_id=? AND date=?').get(user.id, today);
  // The screen says which button was pressed. Without it a second tap — or a
  // slow network retrying — turned a check-in straight into a check-out.
  // (A screen that does not say yet still gets the old toggle.)
  const intent = b.intent === 'in' || b.intent === 'out' ? b.intent : null;
  if (intent === 'in' && rec && rec.check_in) return send(res, 200, { action: 'already_in', time: rec.check_in });
  if (intent === 'out' && !rec) return send(res, 409, { error: 'You have not checked in today yet.' });
  if (intent === 'out' && rec.check_out) return send(res, 200, { action: 'already_out', time: rec.check_out });
  // tz_ok says these times are already the studio's, so the correction that
  // puts old rows right leaves them alone.
  if (!rec) { await db.prepare('INSERT INTO attendance (user_id,date,check_in,tz_ok) VALUES (?,?,?,1)').run(user.id, today, now); return send(res, 200, { action: 'in', time: now }); }
  if (!rec.check_out) { await db.prepare('UPDATE attendance SET check_out=?, tz_ok=1 WHERE id=?').run(now, rec.id); return send(res, 200, { action: 'out', time: now }); }
  send(res, 200, { action: 'done' });
};
// ---- manual attendance log requests (forgot to check in/out) ----
api['GET /api/attendance-requests'] = async (req, res, user) => {
  // HR reads everybody's, to decide them.
  if (can(user, 'hr', 'view')) return send(res, 200, await db.prepare('SELECT r.*,u.name user_name FROM attendance_requests r JOIN users u ON u.id=r.user_id ORDER BY (r.status=\'pending\') DESC, r.created_at DESC').all());
  // Anyone else only her own — and only an employee has a shift to ask about
  // (being on the team is who she is, not a right, so the role says it).
  if (!requireEmployee(user, res)) return;
  send(res, 200, await db.prepare('SELECT * FROM attendance_requests WHERE user_id=? ORDER BY created_at DESC').all(user.id));
};
api['POST /api/attendance-requests'] = async (req, res, user) => {
  // Her own forgotten check-in; only an employee has a shift to put right.
  if (!requireEmployee(user, res)) return;
  const b = await readBody(req);
  if (!b.date || !['in', 'out'].includes(b.kind)) return send(res, 400, { error: 'date and type (in/out) are required' });
  const r = await db.prepare('INSERT INTO attendance_requests (user_id,date,kind,time,reason) VALUES (?,?,?,?,?)').run(user.id, b.date, b.kind, b.time || null, b.reason || null);
  const label = b.kind === 'in' ? 'Check-in' : 'Check-out';
  await notifyRoles('admin', { type: 'attendance', title: `${user.name} — manual log request`, body: `${b.date} · ${label}${b.time ? ' ' + b.time : ''}${b.reason ? ' · ' + b.reason : ''}`, link_page: 'attreqs', actor_name: user.name }, user.id);
  send(res, 200, { id: r.lastInsertRowid });
};
api['PUT /api/attendance-requests/:id/decide'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'hr', 'approve')) return;
  const b = await readBody(req);
  const rq = await db.prepare('SELECT * FROM attendance_requests WHERE id=?').get(params.id);
  if (!rq) return send(res, 404, { error: 'not found' });
  const st = b.status === 'approved' ? 'approved' : 'rejected';
  await db.prepare("UPDATE attendance_requests SET status=?, decided_at=datetime('now') WHERE id=?").run(st, params.id);
  if (st === 'approved') {
    const time = rq.time || studioNow().time;
    const rec = await db.prepare('SELECT * FROM attendance WHERE user_id=? AND date=?').get(rq.user_id, rq.date);
    if (rq.kind === 'in') {
      if (rec) await db.prepare('UPDATE attendance SET check_in=?, tz_ok=1 WHERE id=?').run(time, rec.id);
      else await db.prepare('INSERT INTO attendance (user_id,date,check_in,note,tz_ok) VALUES (?,?,?,?,1)').run(rq.user_id, rq.date, time, 'manual (admin approved)');
    } else {
      if (rec) await db.prepare('UPDATE attendance SET check_out=?, tz_ok=1 WHERE id=?').run(time, rec.id);
      else await db.prepare('INSERT INTO attendance (user_id,date,check_out,note,tz_ok) VALUES (?,?,?,?,1)').run(rq.user_id, rq.date, time, 'manual (admin approved)');
    }
  }
  const label = rq.kind === 'in' ? 'Check-in' : 'Check-out';
  await notify(rq.user_id, { type: 'attendance', title: `Manual log ${st === 'approved' ? 'approved ✅' : 'rejected ❌'}`, body: `${rq.date} · ${label}${rq.time ? ' ' + rq.time : ''}`, link_page: 'home', actor_name: user.name });
  send(res, 200, { ok: true });
};
// Removing somebody else's request outright, rather than deciding it: HR in full.
api['DELETE /api/attendance-requests/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'hr', 'full')) return; await db.prepare('DELETE FROM attendance_requests WHERE id=?').run(params.id); send(res, 200, { ok: true }); };
/* A day written in by hand. One row per person per day, because everything that
   reads a timesheet assumes it: a second row for the same date showed as an
   extra day worked in the book, doubled the hours, and left the salary sheet
   quietly using whichever of the two it read last. So a day already there is
   corrected rather than written again. */
api['POST /api/attendance'] = async (req, res, user) => {
  if (!need(user, res, 'hr', 'edit')) return;
  const b = await readBody(req);
  const uid = Number(b.user_id);
  const date = String(b.date || '').slice(0, 10);
  if (!uid || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return send(res, 400, { error: 'Who it is for and which day are both needed' });
  const cur = await db.prepare('SELECT id,check_in,check_out,note FROM attendance WHERE user_id=? AND date=?').get(uid, date);
  if (cur) {
    // Only what was actually filled in is changed; the rest of the day stands.
    await db.prepare('UPDATE attendance SET check_in=?, check_out=?, note=?, tz_ok=1 WHERE id=?')
      .run(b.check_in || cur.check_in || null, b.check_out || cur.check_out || null, b.note || cur.note || null, cur.id);
    return send(res, 200, { id: cur.id, corrected: true });
  }
  const r = await db.prepare('INSERT INTO attendance (user_id,date,check_in,check_out,note,tz_ok) VALUES (?,?,?,?,?,1)').run(uid, date, b.check_in || null, b.check_out || null, b.note || null);
  send(res, 200, { id: r.lastInsertRowid, corrected: false });
};
api['GET /api/salaries'] = async (req, res, user) => {
  // Everybody's pay is payroll's to read; anyone else sees only her own.
  if (can(user, 'payroll', 'view')) return send(res, 200, await db.prepare('SELECT s.*,u.name user_name,(s.base+s.bonus-s.deduction) net FROM salaries s JOIN users u ON u.id=s.user_id ORDER BY month DESC,u.name').all());
  send(res, 200, await db.prepare('SELECT *,(base+bonus-deduction) net FROM salaries WHERE user_id=? ORDER BY month DESC').all(user.id));
};
api['POST /api/salaries'] = async (req, res, user) => {
  if (!need(user, res, 'payroll', 'edit')) return;
  const b = await readBody(req);
  const r = await db.prepare('INSERT INTO salaries (user_id,month,base,bonus,deduction,paid,note) VALUES (?,?,?,?,?,?,?)').run(b.user_id, b.month, b.base || 0, b.bonus || 0, b.deduction || 0, b.paid ? 1 : 0, b.note || null);
  send(res, 200, { id: r.lastInsertRowid });
};
// Marking a month paid is signing off on money: payroll Approve.
api['PUT /api/salaries/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'payroll', 'approve')) return;
  const b = await readBody(req);
  await db.prepare('UPDATE salaries SET paid=? WHERE id=?').run(b.paid ? 1 : 0, params.id);
  send(res, 200, { ok: true });
};
api['DELETE /api/salaries/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'payroll', 'full')) return; await db.prepare('DELETE FROM salaries WHERE id=?').run(params.id); send(res, 200, { ok: true }); };
api['GET /api/leaves'] = async (req, res, user) => {
  // Everybody's leave is HR's to read; anyone else sees only her own.
  if (can(user, 'hr', 'view')) return send(res, 200, await db.prepare('SELECT l.*,u.name user_name FROM leaves l JOIN users u ON u.id=l.user_id ORDER BY status,from_date DESC').all());
  send(res, 200, await db.prepare('SELECT * FROM leaves WHERE user_id=? ORDER BY from_date DESC').all(user.id));
};
api['POST /api/leaves'] = async (req, res, user) => {
  // Whoever may approve leave writes it down for anyone, already decided.
  // Everyone else asks for her own — and leave is for the people on the
  // payroll (who she is, so the role says it); a student or a client has none.
  const decides = can(user, 'hr', 'approve');
  if (!decides && !requireEmployee(user, res)) return;
  const b = await readBody(req);
  const uid = decides ? b.user_id : user.id;
  const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  if (!isDay(b.from_date) || !isDay(b.to_date)) return send(res, 400, { error: 'Choose the first and the last day' });
  if (b.to_date < b.from_date) return send(res, 400, { error: 'The last day is before the first day' });
  const r = await db.prepare('INSERT INTO leaves (user_id,from_date,to_date,type,reason,status) VALUES (?,?,?,?,?,?)').run(uid, b.from_date, b.to_date, b.type || 'annual', b.reason || null, decides ? (b.status || 'approved') : 'pending');
  if (!decides) await notifyRoles('admin', { type: 'leave', title: `Leave request from ${user.name}`, body: `${b.from_date} → ${b.to_date}`, link_page: 'staff', actor_name: user.name }, user.id);
  send(res, 200, { id: r.lastInsertRowid });
};
/* A leave written down by mistake has to be removable, or the only way back is
   a row nobody can reach. HR in full alone: hers is the asking, not the deciding. */
api['DELETE /api/leaves/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'hr', 'full')) return;
  await db.prepare('DELETE FROM leaves WHERE id=?').run(params.id);
  send(res, 200, { ok: true });
};
api['PUT /api/leaves/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'hr', 'approve')) return;
  const b = await readBody(req);
  if (!['approved', 'rejected', 'pending'].includes(b.status)) return send(res, 400, { error: 'status must be approved, rejected or pending' });
  const lv = await db.prepare('SELECT * FROM leaves WHERE id=?').get(params.id);
  if (!lv) return send(res, 404, { error: 'not found' });
  await db.prepare('UPDATE leaves SET status=? WHERE id=?').run(b.status, params.id);
  if (lv) await notify(lv.user_id, { type: 'leave', title: `Leave request ${b.status === 'approved' ? 'approved ✅' : 'rejected ❌'}`, body: `${lv.from_date} → ${lv.to_date}`, link_page: 'myrequests', actor_name: user.name });
  send(res, 200, { ok: true });
};

// ================= ROLE PERMISSIONS (admin-managed section visibility) =================
// Admin reads the full matrix of hidden sections per role
api['GET /api/permissions'] = async (req, res, user) => {
  if (!need(user, res, 'settings', 'full')) return;
  const rows = await db.prepare('SELECT role,page,visible FROM role_perms').all();
  const hidden = {}; // { role: [pages hidden] }
  rows.forEach((r) => { if (!r.visible) { (hidden[r.role] = hidden[r.role] || []).push(r.page); } });
  send(res, 200, { hidden });
};
// Admin flips a single (role,page) toggle
api['PUT /api/permissions'] = async (req, res, user) => {
  if (!need(user, res, 'settings', 'full')) return;
  const b = await readBody(req);
  if (!b.role || !b.page) return send(res, 400, { error: 'role and page required' });
  if (b.role === 'admin') return send(res, 400, { error: 'admin always has full access' });
  const vis = b.visible ? 1 : 0;
  await db.prepare(`INSERT INTO role_perms (role,page,visible) VALUES (?,?,?)
    ON CONFLICT(role,page) DO UPDATE SET visible=excluded.visible`).run(b.role, b.page, vis);
  send(res, 200, { ok: true });
};
// Any signed-in user gets the list of sections hidden for THEIR role (admin: none)
// The old per-role section switches are now rights (carried over once in
// db.js). A phone still on the old app asks for this; nothing is hidden by it
// any more — the menu follows the person's rights instead.
api['GET /api/my-permissions'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  send(res, 200, { hidden: [] });
};

// ================= ACCESS RIGHTS (per person, per app) =================
// The apps, levels and role presets, for the rights screen and the menu.
api['GET /api/rights/meta'] = async (req, res) => send(res, 200, rights.meta());
// One person's rights: what they have, and how that differs from their role.
api['GET /api/users/:id/rights'] = async (req, res, user, url, params) => {
  const u = await db.prepare('SELECT id,name,role,rights FROM users WHERE id=?').get(params.id);
  if (!u) return send(res, 404, { error: 'not found' });
  send(res, 200, { user_id: u.id, name: u.name, role: u.role, custom: !!u.rights, rights: rights.effectiveRights(u), preset: rights.presetFor(u.role) });
};
// Set one person's rights. { reset: true } goes back to the role's preset.
// Only levels that differ from the preset are stored, so a later change to a
// preset still reaches everyone who was never changed by hand.
api['PUT /api/users/:id/rights'] = async (req, res, user, url, params) => {
  const b = await readBody(req);
  const u = await db.prepare('SELECT id,name,role,rights FROM users WHERE id=?').get(params.id);
  if (!u) return send(res, 404, { error: 'not found' });
  if (u.role === 'admin') return send(res, 400, { error: 'An admin always has every right.' });
  let stored = null;
  if (!b.reset) {
    const want = rights.cleanRights({ apps: b.apps || {}, clients: b.clients, money: b.money }, u.role);
    const preset = rights.presetFor(u.role);
    const diff = { apps: {} };
    for (const [a, lv] of Object.entries(want.apps)) if (a !== 'me' && lv !== preset.apps[a]) diff.apps[a] = lv;
    if (want.clients !== preset.clients) diff.clients = want.clients;
    if (want.money !== preset.money) diff.money = want.money;
    if (Object.keys(diff.apps).length || 'clients' in diff || 'money' in diff) stored = JSON.stringify(diff);
  }
  if (stored === (u.rights || null)) return send(res, 200, { ok: true, changed: false });
  // A set-password link already sent was made for her old rights: someone who
  // could make it then may not be allowed to manage her now, so it stops working.
  await db.prepare('UPDATE users SET rights=?,invite_token=NULL,invite_expires=NULL WHERE id=?').run(stored, u.id);
  await db.prepare('INSERT INTO rights_log (user_id,changed_by,old_rights,new_rights) VALUES (?,?,?,?)').run(u.id, user.id, u.rights || null, stored);
  // Rights are read on every request, so the change applies at the very next one.
  send(res, 200, { ok: true, changed: true, rights: rights.effectiveRights({ role: u.role, rights: stored }) });
};
// Who changed whose rights, newest first.
api['GET /api/rights/log'] = async (req, res, user, url) => {
  const uid = url.searchParams.get('user_id');
  const rows = await db.prepare(`SELECT l.*, u.name AS user_name, c.name AS changed_by_name
    FROM rights_log l LEFT JOIN users u ON u.id=l.user_id LEFT JOIN users c ON c.id=l.changed_by
    ${uid ? 'WHERE l.user_id=?' : ''} ORDER BY l.id DESC LIMIT 200`).all(...(uid ? [uid] : []));
  send(res, 200, rows);
};

// ================= CONFIGURATION (settings) =================
// What every signed-in screen reads from the settings: the studio's name and
// currency, the shift and how lateness is measured (check-in and the salary
// screens), and whether check-in needs the phone's location. The rest — the
// exact geofence, pay multipliers, payment details — is the settings app's.
const PUBLIC_SETTINGS = new Set(['academy_name', 'currency', 'work_days_per_month',
  'check_in_time', 'check_out_time', 'late_grace_min', 'geo_enabled', 'geo_lat']);
// Never sent to anybody: one-time markers the server leaves for itself
// (rights_from_role_perms, salary_dups_cleared, *_2026_10, shift_end_fixed),
// the role levels carried over from the old switches (role_rights: written
// through PUT /api/settings it would change what a whole role may do), and
// anything that looks like a credential.
function internalSetting(k) {
  return /key|token|secret|password/i.test(k) || /_\d{4}_\d{2}$/.test(k)
    || ['rights_from_role_perms', 'role_rights', 'email_verified_backfill', 'salary_dups_cleared', 'shift_end_fixed'].includes(k);
}
api['GET /api/settings'] = async (req, res, user) => {
  const all = can(user, 'settings', 'view');
  const rows = await db.prepare('SELECT key,value FROM settings').all();
  const out = {};
  rows.forEach((r) => {
    if (internalSetting(r.key)) return;
    if (all || PUBLIC_SETTINGS.has(r.key)) out[r.key] = r.value;
  });
  // The zone the timesheet is kept in, so the clock on the screen and the row it
  // writes cannot disagree — even on a phone set to somewhere else.
  out.studio_tz = STUDIO_TZ;
  send(res, 200, out);
};
api['PUT /api/settings'] = async (req, res, user) => {
  if (!need(user, res, 'settings', 'edit')) return;
  const b = await readBody(req);
  // one prepared statement, run per setting
  const up = db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  // The server's own markers are not the screen's to change.
  for (const [k, v] of Object.entries(b || {})) if (!internalSetting(k)) await up.run(k, v == null ? '' : String(v));
  send(res, 200, { ok: true });
};

// ================= WHERE THE DATA LIVES =================
// A volume that is mounted but not pointed at is the same as no volume at all,
// and the difference is invisible until a redeploy has already taken the data.
// The app says which of the two it is, rather than the studio having to read it
// off a hosting dashboard.
// ================= THE STUDIO PIN FROM A SHORT LINK =================
// Sharing a place from the Google Maps app gives a maps.app.goo.gl link, which
// carries an identifier and no coordinates — those only appear in the address it
// redirects to. The browser cannot look: Google answers it without the header
// that would let another site read the reply. The server has no such limit, so
// the expanding happens here.
//
// Only Google's own shorteners are followed, and only to Google, so this cannot
// be pointed at anything else.
const SHORTENERS = new Set(['maps.app.goo.gl', 'goo.gl', 'g.co', 'maps.google.com']);
const GOOGLE_HOST = /(^|\.)google\.[a-z.]+$|(^|\.)goo\.gl$|(^|\.)g\.co$/i;

// Follow redirects and hand back the address they end at, plus the first slice
// of the page — a place link sometimes carries its coordinates only in the body.
function followLink(start, hops = 6) {
  const https = require('node:https');
  return new Promise((resolve, reject) => {
    let url;
    try { url = new URL(start); } catch (e) { return reject(new Error('That is not a link.')); }
    if (url.protocol !== 'https:' || !GOOGLE_HOST.test(url.hostname)) {
      return reject(new Error('Only Google Maps links can be opened here.'));
    }
    const req2 = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en' } }, (r) => {
      const next = r.headers.location;
      if (next && r.statusCode >= 300 && r.statusCode < 400) {
        r.resume(); // drop the body, we only wanted the header
        if (!hops) return reject(new Error('This link redirects too many times.'));
        return resolve(followLink(new URL(next, url).toString(), hops - 1));
      }
      // Enough of the page to find a coordinate, and not a byte more. A place
      // page runs to several hundred kilobytes and states its position well in,
      // so the ceiling has to clear that while still being a ceiling.
      const CAP = 1024 * 1024;
      let body = '';
      r.on('data', (c) => { body += c; if (body.length > CAP) { body = body.slice(0, CAP); r.destroy(); } });
      r.on('close', () => resolve({ url: url.toString(), body }));
      r.on('error', () => resolve({ url: url.toString(), body }));
    });
    req2.setTimeout(10000, () => { req2.destroy(); reject(new Error('Google did not answer in time.')); });
    req2.on('error', () => reject(new Error('Could not reach Google Maps.')));
  });
}

// The same patterns the Configuration screen reads a long link with.
function latLngIn(text) {
  const N = '(-?\\d{1,3}(?:\\.\\d+)?)';
  const pats = [
    new RegExp('!3d' + N + '.*?!4d' + N),
    new RegExp('@' + N + ',' + N),
    new RegExp('[?&](?:q|ll|sll|daddr|center|destination)=' + N + '(?:,|%2C)\\s*' + N, 'i'),
    new RegExp('\\[null,null,' + N + ',' + N + '\\]'), // how a place page states it in its own data
  ];
  for (const p of pats) {
    const m = String(text || '').match(p);
    if (!m) continue;
    const la = parseFloat(m[1]), ln = parseFloat(m[2]);
    if (isFinite(la) && isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180) {
      return { lat: la.toFixed(6), lng: ln.toFixed(6) };
    }
  }
  return null;
}

// Part of setting the studio's pin on the Configuration screen.
api['POST /api/geo/resolve'] = async (req, res, user) => {
  if (!need(user, res, 'settings', 'edit')) return;
  const b = await readBody(req);
  const link = String((b && b.link) || '').trim();
  let host = '';
  try { host = new URL(link).hostname; } catch (e) { return send(res, 400, { error: 'That is not a link.' }); }
  if (!SHORTENERS.has(host) && !GOOGLE_HOST.test(host)) {
    return send(res, 400, { error: 'That is not a Google Maps link.' });
  }
  let page;
  try { page = await followLink(link); }
  catch (e) { return send(res, 502, { error: e.message }); }
  const hit = latLngIn(page.url) || latLngIn(page.body);
  if (!hit) {
    return send(res, 404, { error: 'That link opened, but it carries no pin. Long-press the exact spot on the map, then Share → Copy link.' });
  }
  send(res, 200, hit);
};

api['GET /api/storage'] = async (req, res, user) => {
  if (!need(user, res, 'settings', 'full')) return;
  const appDir = path.resolve(__dirname);
  const dataDir = path.resolve(path.dirname(DB_PATH));
  // Inside the app's own folder means it ships with the code and is replaced
  // along with it on every deploy.
  const inApp = dataDir === path.join(appDir, 'data') || dataDir.startsWith(appDir + path.sep);
  const uploadsInApp = path.resolve(UPLOAD_DIR).startsWith(appDir + path.sep);
  const photos = listUploads();
  send(res, 200, {
    data_dir: dataDir,
    upload_dir: path.resolve(UPLOAD_DIR),
    data_dir_set: !!process.env.DATA_DIR,
    upload_dir_set: !!process.env.UPLOAD_DIR,
    persistent: !inApp,
    uploads_persistent: !uploadsInApp,
    // What a photo download would contain. On blob storage the photos are
    // already at addresses of their own and there is nothing here to pack.
    photos: store.BLOB ? null : photos.length,
    photos_bytes: store.BLOB ? null : photos.reduce((n, f) => n + f.size, 0),
  });
};

// Every file sitting in UPLOAD_DIR, newest last. Not the database's idea of
// which photos exist — the disk's, so nothing is left behind.
function listUploads() {
  try {
    return fs.readdirSync(UPLOAD_DIR)
      .map((name) => {
        const full = path.join(UPLOAD_DIR, name);
        try { const s = fs.statSync(full); return s.isFile() ? { full, size: s.size } : null; }
        catch (e) { return null; }
      })
      .filter(Boolean);
  } catch (e) { return []; }
}

// ================= BACKUP =================
// Hosting without a persistent volume keeps the database inside the container,
// where a redeploy resets it. Until there is a volume, the studio's copy of its
// own data is whatever it has downloaded, so both formats are one tap away.
function backupName(ext) {
  const d = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '');
  return `daliessa-backup-${d}.${ext}`;
}
// The real thing: the SQLite file, restored by putting it back in DATA_DIR.
api['GET /api/backup'] = async (req, res, user) => {
  if (!need(user, res, 'settings', 'full')) return;
  // WAL mode keeps recent writes beside the database; fold them in so the copy
  // is not missing today's work.
  try { await db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch (e) { /* nothing to fold */ }
  // A hosted database is not a file on this machine, so there is nothing to copy:
  // the JSON backup is the one that works everywhere, and restores the same way.
  if (process.env.TURSO_DATABASE_URL) {
    return send(res, 400, { error: 'This copy keeps its data in a hosted database. Use "Readable copy (JSON)" — Restore takes it back.' });
  }
  let data; try { data = fs.readFileSync(DB_PATH); } catch (e) { return send(res, 500, { error: 'Could not read the database' }); }
  send(res, 200, data, {
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${backupName('db')}"`,
    'Content-Length': data.length,
  });
};
// The readable one: every table as JSON, so the data can still be read by a
// person (or another program) with no SQLite tooling at hand.
api['GET /api/backup.json'] = async (req, res, user) => {
  if (!need(user, res, 'settings', 'full')) return;
  const tables = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
  const out = { exported_at: new Date().toISOString(), tables: {} };
  // Sign-in material is not studio data: an open session or a login code in a
  // file would let whoever holds the file walk straight in.
  const SECRET = new Set(['sessions', 'otps', 'webauthn_challenges', 'auth_throttle']);
  for (const { name } of tables) {
    if (SECRET.has(name)) continue;
    const rows = await db.prepare(`SELECT * FROM ${name}`).all();
    // Password hashes are not the studio's data to carry around in a plain file.
    if (name === 'users') rows.forEach((r) => { delete r.password_hash; delete r.invite_token; });
    out.tables[name] = rows;
  }
  send(res, 200, JSON.stringify(out, null, 2), {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="${backupName('json')}"`,
  });
};

// The photos. A backup holds the studio's records; these are the fabric shots,
// the fittings and the receipts, and they live as files rather than rows — so
// leaving a host without them means losing them. One archive, one download.
api['GET /api/uploads.zip'] = async (req, res, user) => {
  if (!need(user, res, 'settings', 'full')) return;
  if (store.BLOB) {
    return send(res, 400, { error: 'The photos are on blob storage, each at an address of its own, so there is nothing here to pack.' });
  }
  const files = listUploads();
  if (!files.length) return send(res, 404, { error: 'There are no photos on this copy yet.' });
  res.writeHead(200, {
    'Content-Type': 'application/zip',
    'Content-Disposition': `attachment; filename="${backupName('zip').replace('backup', 'photos')}"`,
  });
  try { await writeZip(res, files.map((f) => f.full)); }
  catch (e) { res.destroy(); } // headers are already out; the truncated file is the error
};

// Putting a backup back from the phone. Hosting without a volume means a
// redeploy starts the app on an empty database, and the studio has no terminal
// to run the restore script on — so the file goes back in the same way it came
// out. Rows whose id is taken are skipped, so this cannot overwrite work done
// since the backup, and running it twice changes nothing the second time.
api['POST /api/restore'] = async (req, res, user) => {
  if (!need(user, res, 'settings', 'full')) return;
  const b = await readBody(req);
  const payload = b && b.backup ? b.backup : b;
  if (!payload || typeof payload !== 'object' || !Object.keys(payload).length) {
    return send(res, 400, { error: 'That file does not look like a backup.' });
  }
  try {
    const r = await restore(payload, { replace: !!b.replace, by: user.id });
    if (!r.written && !r.skipped) return send(res, 400, { error: 'Nothing in that file matches this app.' });
    // A backup taken before the clock was put right carries shifts recorded in
    // UTC. They come back unmarked, so correct them now rather than at the next
    // restart — the person is standing here looking at the result.
    let tz = null;
    try { tz = await fixAttendanceTz(db, STUDIO_TZ); } catch (e) { /* the timesheet is still there */ }
    send(res, 200, { ...r, attendanceCorrected: tz ? tz.corrected : 0 });
  } catch (e) {
    send(res, 500, { error: 'Restore failed, nothing was written: ' + e.message });
  }
};

// ================= STAFF HR: ABSENCES / ADVANCES / SALARY =================
api['GET /api/absences'] = async (req, res, user, url) => {
  // HR reads everybody's (or one person's); anyone else only her own — and only
  // an employee has absences (who she is, so the role says it).
  const all = can(user, 'hr', 'view');
  if (!all && !requireEmployee(user, res)) return;
  const uid = all ? url.searchParams.get('user_id') : user.id;
  const q = uid ? 'SELECT a.*,u.name user_name FROM absences a JOIN users u ON u.id=a.user_id WHERE a.user_id=? ORDER BY date DESC'
    : 'SELECT a.*,u.name user_name FROM absences a JOIN users u ON u.id=a.user_id ORDER BY date DESC';
  send(res, 200, uid ? await db.prepare(q).all(uid) : await db.prepare(q).all());
};
api['POST /api/absences'] = async (req, res, user) => {
  // Whoever may confirm absences writes one down for anyone, already confirmed.
  // Everyone else reports her own, pending until it is confirmed — and only an
  // employee has a day to miss.
  const decides = can(user, 'hr', 'approve');
  if (!decides && !requireEmployee(user, res)) return;
  const b = await readBody(req);
  const uid = decides ? b.user_id : user.id;
  if (!uid || !b.date) return send(res, 400, { error: 'date required' });
  const status = decides ? 'confirmed' : 'pending';
  const r = await db.prepare('INSERT INTO absences (user_id,date,reason,status) VALUES (?,?,?,?)').run(uid, b.date, b.reason || null, status);
  if (!decides) await notifyRoles('admin', { type: 'absence', title: `${user.name} reported an absence`, body: `${b.date}${b.reason ? ' · ' + b.reason : ''}`, link_page: 'staff', actor_name: user.name }, user.id);
  send(res, 200, { id: r.lastInsertRowid });
};
// Confirming is what makes the day cost her pay: HR Approve.
api['PUT /api/absences/:id/confirm'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'hr', 'approve')) return;
  const ab = await db.prepare('SELECT * FROM absences WHERE id=?').get(params.id);
  await db.prepare("UPDATE absences SET status='confirmed' WHERE id=?").run(params.id);
  if (ab) await notify(ab.user_id, { type: 'absence', title: 'Absence confirmed', body: `${ab.date}`, link_page: 'myrequests', actor_name: user.name });
  send(res, 200, { ok: true });
};
// Removing somebody's absence outright, rather than deciding it: HR in full.
api['DELETE /api/absences/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'hr', 'full')) return; await db.prepare('DELETE FROM absences WHERE id=?').run(params.id); send(res, 200, { ok: true }); };

// manual salary adjustments (bonus / deduction) per month
api['GET /api/adjustments'] = async (req, res, user, url) => {
  if (!need(user, res, 'payroll', 'view')) return;
  const uid = url.searchParams.get('user_id');
  const q = uid ? 'SELECT * FROM salary_adjustments WHERE user_id=? ORDER BY created_at DESC'
    : 'SELECT a.*,u.name user_name FROM salary_adjustments a JOIN users u ON u.id=a.user_id ORDER BY created_at DESC';
  send(res, 200, uid ? await db.prepare(q).all(uid) : await db.prepare(q).all());
};
api['POST /api/adjustments'] = async (req, res, user) => {
  if (!need(user, res, 'payroll', 'edit')) return;
  const b = await readBody(req);
  if (!b.user_id || !b.amount) return send(res, 400, { error: 'staff and amount required' });
  const type = b.type === 'deduction' ? 'deduction' : 'bonus';
  const r = await db.prepare('INSERT INTO salary_adjustments (user_id,month,amount,type,note) VALUES (?,?,?,?,?)').run(b.user_id, b.month || null, b.amount, type, b.note || null);
  await notify(b.user_id, { type: 'salary', title: type === 'bonus' ? `Bonus ${money0(b.amount)} 🎉` : `Deduction ${money0(b.amount)}`, body: b.note || '', link_page: 'mysalary', actor_name: user.name });
  send(res, 200, { id: r.lastInsertRowid });
};
// Taking back a bonus or deduction already given: payroll in full.
api['DELETE /api/adjustments/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'payroll', 'full')) return; await db.prepare('DELETE FROM salary_adjustments WHERE id=?').run(params.id); send(res, 200, { ok: true }); };

/* YYYY-MM plus n months. Done on the numbers, because a Date would drag a
   timezone into something that is only ever a year and a month. */
function addMonths(ym, n) {
  const [y, m] = String(ym).split('-').map(Number);
  const t = (y * 12) + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

/* An advance and its instalments come back as one thing: the plan, with the
   months under it, how many have come off a salary, and whether that is all of
   them. A plain one-off advance has no instalments and is its own plan. */
function advanceShape(parent, kids) {
  const parts = kids.slice().sort((a, b) => String(a.month || '').localeCompare(String(b.month || '')));
  const paid = parts.filter((p) => p.paid).length;
  const total = parts.length ? parts.reduce((a, p) => a + (p.amount || 0), 0) : (parent.amount || 0);
  return {
    ...parent,
    total,
    instalments: parts.length || 1,
    paid_count: parts.length ? paid : (parent.paid ? 1 : 0),
    paid_amount: parts.length ? parts.filter((p) => p.paid).reduce((a, p) => a + (p.amount || 0), 0) : (parent.paid ? parent.amount : 0),
    complete: parts.length ? (paid === parts.length) : !!parent.paid,
    parts,
  };
}
api['GET /api/advances'] = async (req, res, user, url) => {
  // Everybody's (or one person's) for payroll View, whose business advances
  // are, and for HR Approve, who decides them. HR View alone follows attendance
  // and leave, not what colleagues borrowed: she gets only her own.
  const all = can(user, 'payroll', 'view') || can(user, 'hr', 'approve');
  // Asking for a colleague's (a staff page opened with HR View) gets nothing,
  // rather than her own advances shown under the colleague's name.
  const asked = url.searchParams.get('user_id');
  if (!all && asked && String(asked) !== String(user.id)) return send(res, 200, []);
  if (!all && !requireEmployee(user, res)) return;
  const uid = all ? asked : user.id;
  const q = uid ? 'SELECT a.*,u.name user_name FROM advances a JOIN users u ON u.id=a.user_id WHERE a.user_id=? ORDER BY a.created_at DESC, a.id DESC'
    : 'SELECT a.*,u.name user_name FROM advances a JOIN users u ON u.id=a.user_id ORDER BY a.created_at DESC, a.id DESC';
  const rows = uid ? await db.prepare(q).all(uid) : await db.prepare(q).all();
  const kids = {};
  rows.forEach((r) => { if (r.parent_id) (kids[r.parent_id] = kids[r.parent_id] || []).push(r); });
  send(res, 200, rows.filter((r) => !r.parent_id).map((r) => advanceShape(r, kids[r.id] || [])));
};
api['POST /api/advances'] = async (req, res, user) => {
  // Whoever may approve advances grants one to anyone, already approved and
  // split however she likes. Everyone else asks for her own — and only an
  // employee has a salary for it to come off.
  const decides = can(user, 'hr', 'approve');
  if (!decides && !requireEmployee(user, res)) return;
  const b = await readBody(req);
  const uid = decides ? b.user_id : user.id;
  if (!uid || !b.amount) return send(res, 400, { error: 'amount required' });
  // granted advances are approved; requests are pending (deduct from current month once approved)
  const status = decides ? (b.status || 'approved') : 'pending';
  // the studio's month, not the world clock's: just after midnight on the 1st in
  // Cairo it is still the previous month in UTC
  const month = decides ? (b.month || null) : studioNow().date.slice(0, 7);
  // Split over several months: one plan, and a row per month for the salary to
  // find. The division is to the piastre and whatever is left over rides on the
  // last instalment, so the parts always add back up to what was handed over.
  const n = Math.max(1, Math.min(36, Number(b.instalments) || 1));
  if (n > 1 && decides) {
    const total = Number(b.amount) || 0;
    const each = Math.round((total / n) * 100) / 100;
    const start = /^\d{4}-\d{2}$/.test(String(b.month || '')) ? String(b.month) : studioNow().date.slice(0, 7);
    const p = await db.prepare('INSERT INTO advances (user_id,amount,month,note,status,instalments) VALUES (?,?,NULL,?,?,?)')
      .run(uid, total, b.note || null, status, n);
    const pid = p.lastInsertRowid;
    let placed = 0;
    for (let i = 0; i < n; i++) {
      const amt = i === n - 1 ? Math.round((total - placed) * 100) / 100 : each;
      placed = Math.round((placed + amt) * 100) / 100;
      await db.prepare('INSERT INTO advances (user_id,amount,month,note,status,parent_id) VALUES (?,?,?,?,?,?)')
        .run(uid, amt, addMonths(start, i), b.note || null, status, pid);
    }
    await notify(uid, { type: 'advance', title: `An advance of ${money0(total)} over ${n} month(s)`, body: `${money0(each)} a month from ${addMonths(start, 0)}`, link_page: 'me', actor_name: user.name });
    return send(res, 200, { id: pid, instalments: n });
  }
  const r = await db.prepare('INSERT INTO advances (user_id,amount,month,note,status) VALUES (?,?,?,?,?)').run(uid, b.amount, month, b.note || null, status);
  if (!decides) await notifyRoles('admin', { type: 'advance', title: `Advance request from ${user.name}`, body: money0(b.amount), link_page: 'staff', actor_name: user.name }, user.id);
  send(res, 200, { id: r.lastInsertRowid });
};
// Approving or rejecting somebody's advance: HR Approve.
api['PUT /api/advances/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'hr', 'approve')) return;
  const b = await readBody(req);
  const adv = await db.prepare('SELECT * FROM advances WHERE id=?').get(params.id);
  if (!adv) return send(res, 404, { error: 'not found' });
  const st = b.status === 'approved' ? 'approved' : 'rejected';
  await db.prepare('UPDATE advances SET status=? WHERE id=?').run(st, params.id);
  // A plan's monthly instalments are what the salary reads, so they follow the
  // plan: rejecting it used to leave every month still being deducted.
  await db.prepare('UPDATE advances SET status=? WHERE parent_id=?').run(st, params.id);
  // Approved late, for a month whose salary has already gone out: it comes off
  // the month now running instead of a payslip that is already settled.
  if (st === 'approved' && adv.month && !adv.parent_id && !adv.instalments) {
    const settled = await db.prepare('SELECT 1 FROM salary_payments WHERE user_id=? AND month=?').get(adv.user_id, adv.month);
    const now = studioNow().date.slice(0, 7);
    if (settled && adv.month < now) await db.prepare('UPDATE advances SET month=? WHERE id=?').run(now, adv.id);
  }
  if (adv) await notify(adv.user_id, { type: 'advance', title: `Advance request ${st === 'approved' ? 'approved ✅' : 'rejected ❌'}`, body: money0(adv.amount), link_page: 'myrequests', actor_name: user.name });
  send(res, 200, { ok: true });
};
/* Ticking an instalment off by hand, for a month whose salary was handed over
   without being recorded here. */
api['PUT /api/advances/:id/paid'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'payroll', 'edit')) return;
  const b = await readBody(req);
  await db.prepare('UPDATE advances SET paid=? WHERE id=?').run(b.paid ? 1 : 0, params.id);
  send(res, 200, { ok: true });
};
/* Deleting a plan takes its instalments with it — they are not advances of their
   own and leaving them behind would keep deducting for something that is gone.
   Removing somebody's advance outright: HR in full. */
api['DELETE /api/advances/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'hr', 'full')) return;
  await db.prepare('DELETE FROM advances WHERE parent_id=?').run(params.id);
  await db.prepare('DELETE FROM advances WHERE id=?').run(params.id);
  send(res, 200, { ok: true });
};

/* What one hour of somebody's time costs the studio in a month: her salary over
   the hours that month asks of her. One place for it, so the payslip's overtime
   and a dress's labour cost can never disagree about what an hour is worth.
   u needs base_salary, off_days, unpaid_off_days, shift_start, shift_end; cfg is
   the settings as one object. hourlyBasis also hands back the pieces the
   payslip goes on to use; hourlyCost is just the rate. */
function hourlyBasis(u, month, cfg) {
  const base = Number(u.base_salary) || 0;
  // This person's hours if they have their own, the studio's otherwise. Both
  // lateness and overtime are measured from these, so somebody whose day starts
  // at eleven is neither late every morning nor paid overtime from eight.
  const shiftIn = u.shift_start || cfg.check_in_time || '09:00';
  const shiftOut = u.shift_end || cfg.check_out_time || '17:00';
  const inMin = hm2min(shiftIn);
  const outMin = hm2min(shiftOut);
  const grace = Number(cfg.late_grace_min) || 0;
  const otMult = Number(cfg.overtime_mult) || 1.5;
  // A shift that ends at or before it starts runs past midnight (20:00 to
  // 04:00 is eight hours, not none), so it wraps instead of falling to one hour
  // and making every hour worth a whole day's pay.
  const workHours = Math.max(1, ((outMin > inMin ? outMin : outMin + 1440) - inMin) / 60);
  const off = new Set((u.off_days || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
  // The weekly days that are hers but that the month does not pay for. A day
  // named as both is paid: the kinder reading wins, and the screen does not
  // offer both at once anyway.
  const unpaidOff = new Set((u.unpaid_off_days || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
  for (const d of off) unpaidOff.delete(d);

  // A month is read day by day rather than counted from the rows that happen to
  // exist. A day nobody recorded anything for is an absence — that is what the
  // studio means by one — and nothing has to be entered for it to count.
  const first = `${month}-01`;
  const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  // Two divisors, because two different questions are being asked.
  //
  // What a day is worth, for an absence: the salary spread over the whole month.
  // Sundays are paid and so is approved leave, so a month that pays for all
  // thirty of its days is valued over thirty, and a day missed costs a thirtieth.
  const wd = Number(cfg.work_days_per_month) || lastDay;
  const daily = wd ? base / wd : 0;
  //
  // What an hour is worth, for overtime: the salary over the hours actually owed
  // — the days somebody is expected in, times the length of their day. September
  // asks for twenty-six days of nine hours, so an hour is a two-hundred-and-
  // thirty-fourth of the month, which is what the studio's own timesheet pays.
  // A day the month does not pay for is not a day it asks for either, so an
  // unpaid weekly day off is left out of this the same way a paid one is.
  let owedDays = 0;
  for (let d = 1; d <= lastDay; d++) {
    const w = weekdayOf(`${month}-${String(d).padStart(2, '0')}`);
    if (!off.has(w) && !unpaidOff.has(w)) owedDays++;
  }
  if (!owedDays) owedDays = wd;
  const hourly = base / (owedDays * workHours);
  return { base, shiftIn, shiftOut, inMin, outMin, grace, otMult, workHours, off, unpaidOff, lastDay, wd, daily, owedDays, hourly };
}
function hourlyCost(u, month, cfg) { return hourlyBasis(u, month, cfg).hourly; }

// Auto salary breakdown for a staff member in a given month (YYYY-MM). Admin, or the staff themselves.
/* One month of somebody's pay, worked out day by day. Pulled out of its own
   endpoint so that a settlement can ask the same question of several months and
   get the same answer the sheet gives — there is one salary arithmetic here,
   not two. Returns null when there is no such person. */
async function salaryFor(id, month) {
  const u = await db.prepare('SELECT id,name,base_salary,off_days,unpaid_off_days,shift_start,shift_end,left_on FROM users WHERE id=?').get(id);
  if (!u) return null;
  const cfg = {}; (await db.prepare('SELECT key,value FROM settings').all()).forEach((r) => { cfg[r.key] = r.value; });
  // the hour (and the day) this month is worth, shared with dress costing
  const { base, shiftIn, shiftOut, inMin, outMin, grace, otMult, workHours, off, unpaidOff, lastDay, wd, daily, owedDays, hourly } = hourlyBasis(u, month, cfg);
  // Nobody is absent on a day that has not happened. This is what makes the
  // figure move with each check-in rather than only at the end of the month.
  const today = studioNow().date;
  const stop = `${month}-${String(lastDay).padStart(2, '0')}` <= today
    ? `${month}-${String(lastDay).padStart(2, '0')}` : today;

  const att = {};
  for (const a of await db.prepare('SELECT date,check_in,check_out,extra_hours,extra_note FROM attendance WHERE user_id=? AND substr(date,1,7)=?').all(id, month)) att[a.date] = a;
  const marked = new Set((await db.prepare("SELECT date FROM absences WHERE user_id=? AND substr(date,1,7)=? AND (status IS NULL OR status='confirmed')").all(id, month)).map((a) => a.date));
  // Approved leave. Annual and sick are paid and cost nothing; unpaid is a day
  // off that is still a day unpaid, so it is deducted like an absence.
  const leave = {};
  for (const l of await db.prepare("SELECT from_date,to_date,type FROM leaves WHERE user_id=? AND (status IS NULL OR status='approved')").all(id)) {
    for (let d = 1; d <= lastDay; d++) {
      const iso = `${month}-${String(d).padStart(2, '0')}`;
      if (iso >= String(l.from_date).slice(0, 10) && iso <= String(l.to_date).slice(0, 10)) leave[iso] = l.type || 'annual';
    }
  }

  const days = [];
  let absDays = 0, presentDays = 0, offDays = 0, paidLeaveDays = 0, lateMin = 0, otMin = 0, extraHours = 0;
  // The overtime that came from days off worked, kept apart from the hours that
  // simply ran late: a month's total of seventy hours should say which it was.
  let otOffMin = 0, offWorkedDays = 0;
  // Her last day here, if she has one. Everything after it belongs to nobody.
  const leftOn = u.left_on ? String(u.left_on).slice(0, 10) : null;
  let goneDays = 0, unpaidOffDays = 0;
  for (let d = 1; d <= lastDay; d++) {
    const date = `${month}-${String(d).padStart(2, '0')}`;
    const a = att[date];
    const row = { date, weekday: weekdayOf(date), check_in: (a && a.check_in) || null, check_out: (a && a.check_out) || null, late_min: 0, ot_min: 0 };
    if (date > stop) { row.status = 'future'; days.push(row); continue; }
    // She does not work here any more. A day after her last one is not an
    // absence — she owes nothing for it — and it is not a paid day off either.
    // It is simply not hers, so it costs nothing and earns nothing.
    if (leftOn && date > leftOn) { row.status = 'gone'; goneDays++; days.push(row); continue; }
    // Work done away from the studio counts whatever the day itself turned out
    // to be — it is paid for the hours, not for being here.
    if (a && Number(a.extra_hours) > 0) {
      row.extra_hours = Number(a.extra_hours);
      row.extra_note = a.extra_note || null;
      extraHours += row.extra_hours;
    }

    if (a && a.check_in) {
      row.status = 'present'; presentDays++;
      const late = hm2min(a.check_in) - inMin;
      // However late the morning, it is minutes: what she owed and did not
      // give, counted from her own start and charged at the rate overtime pays.
      // Not on a day that was hers to take, paid or unpaid: she was not owed
      // the morning at all, so she cannot be late for it.
      if (!off.has(row.weekday) && !unpaidOff.has(row.weekday) && late > grace) { row.late_min = late - grace; lateMin += row.late_min; }
      if (a.check_out) {
        if (off.has(row.weekday)) {
          // Her day off, and she came in anyway. The day was already paid for
          // whether she came or not, so every hour of it was given rather than
          // owed — the whole of it counts as overtime, not just what ran past
          // the usual going-home time.
          const worked = hm2min(a.check_out) - hm2min(a.check_in);
          if (worked > 0) { row.ot_min = worked; row.off_day_worked = true; otMin += worked; otOffMin += worked; offWorkedDays++; }
        } else {
          // Never more overtime than there were minutes in the day. Somebody who
          // forgot to check in and tapped once on her way out is written down as
          // arriving and leaving at the same minute: nine hours of work, nothing
          // on the sheet — and an hour and a half of overtime for it, because the
          // going-home time had passed. The hours worked are the ceiling, so a
          // day that was never worked cannot be paid as one that ran late.
          const worked = Math.max(0, hm2min(a.check_out) - hm2min(a.check_in));
          const ot = Math.min(hm2min(a.check_out) - outMin, worked);
          if (ot > 0) { row.ot_min = ot; otMin += ot; }
        }
      }
    } else if (off.has(row.weekday)) {
      row.status = 'off'; offDays++;
    } else if (unpaidOff.has(row.weekday)) {
      // Her own day, and the month does not pay for it. Not an absence: she is
      // not in the wrong and nothing is marked against her. It is simply a day
      // the salary was never for, so it is kept apart from the days she missed.
      row.status = 'unpaid_off'; unpaidOffDays++;
    } else if (leave[date] && leave[date] !== 'unpaid') {
      row.status = 'paid_leave'; row.leave_type = leave[date]; paidLeaveDays++;
    } else if (leave[date] === 'unpaid') {
      row.status = 'unpaid_leave'; absDays++;
    } else if (date === today) {
      // Today is not over. Somebody who has not checked in yet has not missed
      // anything — the day decides itself this evening, and until then it is
      // neither absent nor paid. A day off or a day of leave is known whatever
      // the hour, so those are settled above and this only catches a working day
      // still in progress.
      row.status = 'today';
    } else {
      // Marked by hand or simply never turned up — the same thing on the sheet.
      row.status = 'absent'; row.recorded = marked.has(date); absDays++;
    }
    days.push(row);
  }

  const advTotal = (await db.prepare("SELECT COALESCE(SUM(amount),0) s FROM advances WHERE user_id=? AND month=? AND (status IS NULL OR status='approved')").get(id, month)).s;
  const bonus = (await db.prepare("SELECT COALESCE(SUM(amount),0) s FROM salary_adjustments WHERE user_id=? AND month=? AND type='bonus'").get(id, month)).s;
  const deductions = (await db.prepare("SELECT COALESCE(SUM(amount),0) s FROM salary_adjustments WHERE user_id=? AND month=? AND type='deduction'").get(id, month)).s;
  const r2 = (x) => Math.round(x * 100) / 100;
  const absenceDeduction = r2(daily * absDays);
  // Lateness comes off exactly the way overtime goes on — the same multiplier,
  // in the other direction. An hour not given back is worth what an hour given
  // is worth, and the studio would rather the two read as one rule than as two.
  const lateDeduction = r2((lateMin / 60) * otMult * hourly);
  const overtimePay = r2((otMin / 60) * otMult * hourly);
  // At the plain rate: the studio's sheet keeps this on a line of its own, apart
  // from the overtime it pays at one and a half.
  const extraTaskPay = r2(extraHours * hourly);
  // The weekly days the month was never for. A whole-month figure starts from a
  // salary that assumes all thirty days, so these have to come off it by name —
  // kept on a line of their own rather than folded in with the days she missed,
  // because they are not the same thing and she is not in the wrong for them.
  const unpaidOffDeduction = r2(daily * unpaidOffDays);
  const fullNet = r2(base + bonus + overtimePay + extraTaskPay - absenceDeduction - unpaidOffDeduction - lateDeduction - advTotal - deductions);
  // What the month is worth so far: the days already paid for, rather than the
  // whole salary with the missing days taken back off it. Same arithmetic at the
  // end of the month, but it reads correctly in the middle of one.
  const paidDays = presentDays + offDays + paidLeaveDays;
  const earnedToDate = r2(daily * paidDays + bonus + overtimePay + extraTaskPay - lateDeduction - advTotal - deductions);
  // A part month, because she left inside it. She is owed the days she worked,
  // not a whole salary with the rest of the month deducted as absence — the two
  // only come to the same thing when the month was hers all the way through.
  const monthEndIso = `${month}-${String(lastDay).padStart(2, '0')}`;
  const partMonth = !!(leftOn && leftOn < monthEndIso);
  const net = partMonth ? earnedToDate : fullNet;

  return {
    user: u.name, month, base, work_days: wd, days_in_month: lastDay, owed_days: owedDays,
    daily: r2(daily), hourly: r2(hourly), work_hours: workHours,
    shift_start: shiftIn, shift_end: shiftOut, shift_is_own: !!(u.shift_start || u.shift_end),
    absent_days: absDays, absence_deduction: absenceDeduction,
    present_days: presentDays, off_days: offDays, paid_leave_days: paidLeaveDays,
    unpaid_off_days: unpaidOffDays, unpaid_off_deduction: unpaidOffDeduction,
    late_minutes: lateMin, late_deduction: lateDeduction, late_mult: otMult,
    overtime_minutes: otMin, overtime_pay: overtimePay, overtime_mult: otMult,
    overtime_off_day_minutes: otOffMin, off_days_worked: offWorkedDays,
    extra_hours: r2(extraHours), extra_task_pay: extraTaskPay,
    bonus, deductions, advances: advTotal, net,
    left_on: leftOn, gone_days: goneDays, part_month: partMonth,
    as_of: stop, earned_to_date: earnedToDate, paid_days: paidDays, days,
    // what the days that were hers come to on their own, before anything is
    // added to them or taken off — the line a part month is read from
    earned_for_days: r2(daily * paidDays),
    // the month's pay before any advance comes off it, which is what a
    // settlement needs: it takes the whole outstanding balance off once itself
    pay_before_advances: r2((partMonth ? earnedToDate : fullNet) + advTotal),
  };
}
api['GET /api/staff/:id/salary'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  // Her own month is always hers to read; anybody else's is payroll's.
  if (user.id !== Number(params.id) && !need(user, res, 'payroll', 'view')) return;
  const month = url.searchParams.get('month') || studioNow().date.slice(0, 7);
  const out = await salaryFor(params.id, month);
  if (!out) return send(res, 404, { error: 'not found' });
  send(res, 200, out);
};

/* Settling up with somebody who has gone.
   Three things decide what changes hands, and each has to be counted exactly
   once:
     · the months she worked and was never paid for, her last one included;
     · whatever is still standing on her advance, all of it, because there are
       no more salaries for the rest of it to come off;
     · nothing at all for the days after she left.
   A month's own sheet already takes that month's advance instalment off, so
   this works from pay_before_advances and takes the whole outstanding balance
   off once at the end. The answer can be negative, and that is not an error:
   it means she owes the studio rather than the studio owing her. */
api['GET /api/staff/:id/settlement'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'payroll', 'view')) return;
  const u = await db.prepare('SELECT id,name,base_salary,hire_date,left_on FROM users WHERE id=?').get(params.id);
  if (!u) return send(res, 404, { error: 'not found' });
  const r2 = (x) => Math.round(x * 100) / 100;
  const today = studioNow().date;
  const leftOn = u.left_on ? String(u.left_on).slice(0, 10) : null;
  // Back as far as there is anything to look at: her first day here, or a year,
  // whichever is the shorter. Her last month is the one she left in.
  const lastMonth = (leftOn || today).slice(0, 7);
  const from = u.hire_date ? String(u.hire_date).slice(0, 7) : addMonths(lastMonth, -11);
  const start = from > addMonths(lastMonth, -11) ? from : addMonths(lastMonth, -11);
  const months = [];
  for (let m = start; m <= lastMonth; m = addMonths(m, 1)) months.push(m);

  // What was actually handed over, month by month.
  const sent = {};
  for (const p of await db.prepare("SELECT month,COALESCE(SUM(amount),0) s FROM salary_payments WHERE user_id=? GROUP BY month").all(params.id)) sent[p.month] = p.s;

  const rows = [];
  for (const m of months) {
    const s = await salaryFor(params.id, m);
    if (!s) continue;
    const owed = r2(s.pay_before_advances);
    const paid = r2(sent[m] || 0);
    // A month she did not work at all is not an unpaid month, it is no month.
    if (!s.paid_days && !owed) continue;
    rows.push({ month: m, owed, paid, outstanding: r2(owed - paid), paid_days: s.paid_days, part_month: s.part_month });
  }
  const unpaid = rows.filter((r) => r.outstanding > 0.5);
  const payDue = r2(unpaid.reduce((t, r) => t + r.outstanding, 0));

  // Her advances, whole. Instalments still to come are part of it: there is no
  // salary left for them to come off.
  const all = await db.prepare('SELECT * FROM advances WHERE user_id=?').all(params.id);
  const kids = {};
  all.forEach((r) => { if (r.parent_id) (kids[r.parent_id] = kids[r.parent_id] || []).push(r); });
  const shaped = all.filter((r) => !r.parent_id && (r.status || 'approved') === 'approved').map((r) => advanceShape(r, kids[r.id] || []));
  const advOutstanding = r2(shaped.reduce((t, a) => t + Math.max(0, (a.total || 0) - (a.paid_amount || 0)), 0));

  send(res, 200, {
    user: u.name, left_on: leftOn, base: Number(u.base_salary) || 0,
    months: rows, unpaid_months: unpaid.map((r) => r.month),
    pay_due: payDue,
    advance_total: r2(shaped.reduce((t, a) => t + (a.total || 0), 0)),
    advance_recovered: r2(shaped.reduce((t, a) => t + (a.paid_amount || 0), 0)),
    advance_outstanding: advOutstanding,
    advances: shaped,
    settlement: r2(payDue - advOutstanding),
  });
};

/* Writing down that the settling-up actually happened.
   Until this is recorded she goes on reading as owed for months he has already
   handed over, and her advance goes on standing against somebody who is not
   coming back. It writes what the screen showed and nothing else: one salary
   payment per unpaid month, and every instalment still standing ticked off.
   Each of those rows can be deleted on its own afterwards, so nothing here is
   a door that only opens one way. Signing off somebody's leaving pay and
   closing her advances is payroll Approve. */
api['POST /api/staff/:id/settlement'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'payroll', 'approve')) return;
  const u = await db.prepare('SELECT id,name,left_on FROM users WHERE id=?').get(params.id);
  if (!u) return send(res, 404, { error: 'not found' });
  if (!u.left_on) return send(res, 400, { error: 'Write down her last day first — a settlement is only for somebody who has left.' });
  const b = await readBody(req);
  const months = Array.isArray(b.months) ? b.months.filter((m) => /^\d{4}-\d{2}$/.test(String(m))) : [];
  const note = String(b.note || '').trim() || 'Settled on leaving';

  const sent = {};
  for (const r of await db.prepare('SELECT month,COALESCE(SUM(amount),0) s FROM salary_payments WHERE user_id=? GROUP BY month').all(params.id)) sent[r.month] = r.s;
  const r2 = (x) => Math.round(x * 100) / 100;
  const wrote = [];
  for (const m of months) {
    const s = await salaryFor(params.id, m);
    if (!s) continue;
    const owed = r2(s.pay_before_advances - (sent[m] || 0));
    if (owed <= 0.5) continue;   // already handed over; nothing to write
    await db.prepare('INSERT INTO salary_payments (user_id,month,amount,note) VALUES (?,?,?,?)').run(params.id, m, owed, note);
    wrote.push({ month: m, amount: owed });
  }

  // Every instalment still standing, ticked off: there are no more salaries for
  // it to come off, so it is settled here or not at all.
  const all = await db.prepare('SELECT * FROM advances WHERE user_id=?').all(params.id);
  const parents = all.filter((r) => !r.parent_id && (r.status || 'approved') === 'approved');
  let ticked = 0;
  for (const parent of parents) {
    const kids = all.filter((r) => r.parent_id === parent.id);
    for (const row of (kids.length ? kids : [parent])) {
      if (!row.paid) { await db.prepare('UPDATE advances SET paid=1 WHERE id=?').run(row.id); ticked++; }
    }
  }
  await notify(Number(params.id), { type: 'salary', title: 'Your record has been settled', body: note, link_page: 'mysalary', actor_name: user.name });
  send(res, 200, { ok: true, salary_payments: wrote, instalments_settled: ticked });
};

// ================= DRESS MATERIAL PURCHASES (invoices + dress-linked lines) =================
// The dress a material line went on is known by its client's name. Whoever is
// not shown clients gets the dress number instead: the line still says where
// the material went, without saying whose dress it is.
function dressLabels(user, lines) {
  if (seesClients(user)) return lines;
  for (const l of lines) if (l.dress_id) l.dress_name = 'Dress #' + l.dress_id;
  return lines;
}
api['GET /api/purchases'] = async (req, res, user) => {
  if (!need(user, res, 'purchases', 'view')) return;
  const invs = await db.prepare(`SELECT pi.*, (SELECT name FROM vendors WHERE id=pi.vendor_id) vendor_name,
    (SELECT name FROM users WHERE id=pi.paid_by) paid_by_name FROM purchase_invoices pi ORDER BY pi.id DESC`).all();
  for (const inv of invs) {
    inv.lines = dressLabels(user, await db.prepare(`SELECT l.*, (SELECT customer_name FROM dresses WHERE id=l.dress_id) dress_name, si.name stock_item_name, si.variant stock_item_variant, si.unit FROM purchase_lines l LEFT JOIN stock_items si ON si.id=l.stock_item_id WHERE l.invoice_id=?`).all(inv.id));
    inv.total = inv.lines.reduce((a, x) => a + (x.amount || 0), 0);
  }
  send(res, 200, invs);
};
api['POST /api/purchases'] = async (req, res, user) => {
  if (!need(user, res, 'purchases', 'edit')) return;
  const b = await readBody(req);
  // every invoice carries who it is from; without it the spending belongs to
  // nobody and never reaches a vendor's report
  const shopName = String(b.shop || '').trim();
  if (!b.vendor_id && !shopName) return send(res, 400, { error: 'a vendor or a shop name is required' });
  // Lines are checked before anything is written: one bad "To stock" line and
  // nothing at all is filed. A stock line's amount is qty × unit price.
  const asked = [];
  for (const li of (Array.isArray(b.lines) ? b.lines : [])) {
    if (li && li.to === 'stock') {
      const l = await purchaseLineAsked(li);
      if (l.error) return send(res, 400, { error: l.error });
      asked.push(l);
    } else if (li && (li.dress_id || li.amount)) asked.push(await purchaseLineAsked(li));
  }
  const img = await maybeImage(b.image);
  const vid = b.vendor_id || await vendorIdForShop(b.shop); // a typed shop that is already a supplier
  // The invoice, its lines and the stock they put on the shelf: one transaction.
  return stockSend(res, async () => {
    const invId = await stockTx(async (tx) => {
      const r = await tx.prepare('INSERT INTO purchase_invoices (shop,vendor_id,image,note,invoice_date,created_by,paid_by) VALUES (?,?,?,?,?,?,?)').run(b.shop || null, vid, img, b.note || null, b.invoice_date || null, user.id, b.paid_by || null);
      const id = r.lastInsertRowid;
      for (const l of asked) {
        if (l.stock) await writeStockLine(tx, id, l, invoiceDay(b.invoice_date), user);
        else await tx.prepare('INSERT INTO purchase_lines (invoice_id,dress_id,item,amount) VALUES (?,?,?,?)').run(id, l.dress_id || null, l.item || null, l.amount);
      }
      return id;
    });
    send(res, 200, { id: invId });
  });
};
api['PUT /api/purchases/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'purchases', 'edit')) return;
  const b = await readBody(req); const c = await db.prepare('SELECT * FROM purchase_invoices WHERE id=?').get(params.id);
  if (!c) return send(res, 404, {});
  const img = (b.image && b.image.startsWith('data:')) ? await maybeImage(b.image) : (b.image ?? c.image);
  const shop = b.shop ?? c.shop;
  const vendorId = b.vendor_id !== undefined ? b.vendor_id : (c.vendor_id || await vendorIdForShop(shop));
  await db.prepare('UPDATE purchase_invoices SET shop=?,vendor_id=?,note=?,invoice_date=?,image=?,paid_by=? WHERE id=?').run(shop, vendorId, b.note ?? c.note, b.invoice_date ?? c.invoice_date, img, b.paid_by !== undefined ? b.paid_by : c.paid_by, params.id);
  send(res, 200, { ok: true });
};
// Move a mis-filed item to the dress it really belongs to (or off a dress entirely)
api['PUT /api/purchase-lines/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'purchases', 'edit')) return;
  const b = await readBody(req);
  const line = await db.prepare('SELECT * FROM purchase_lines WHERE id=?').get(params.id);
  if (!line) return send(res, 404, { error: 'not found' });
  const toStock = b.to === 'stock';
  const stockEdit = line.stock_item_id && (b.qty !== undefined || b.unit_price !== undefined || b.stock_item_id !== undefined);
  const toDress = line.stock_item_id && (b.to === 'dress' || (b.dress_id !== undefined && b.dress_id !== null));
  if (!line.stock_item_id && !toStock) {
    // a dress (or general) line: exactly as it always was
    await db.prepare('UPDATE purchase_lines SET dress_id=?,item=?,amount=? WHERE id=?')
      // money is kept to the piastre, so a split later adds back up exactly
      .run(b.dress_id === null ? null : (b.dress_id ?? line.dress_id), b.item ?? line.item, b.amount == null ? line.amount : cents(b.amount), params.id);
    return send(res, 200, { ok: true });
  }
  if (line.stock_item_id && !toDress && !stockEdit && !toStock) {
    // only the words on a stock line
    if (b.item !== undefined) await db.prepare('UPDATE purchase_lines SET item=? WHERE id=?').run(b.item || line.item, line.id);
    return send(res, 200, { ok: true });
  }
  const inv = await db.prepare('SELECT invoice_date FROM purchase_invoices WHERE id=?').get(line.invoice_id);
  let l = null;
  if (!toDress) {
    // the stock line as it will be: what was sent over what it was
    // What was paid stays what it was unless a new amount is sent — or a new
    // price per unit, which is a new amount (qty × price). Turning a dress
    // line into a stock line moves money already spent, so a price that does
    // not add up to that line's amount is refused rather than quietly
    // changing vendor spend, the float and the books.
    const amountSent = b.amount !== undefined && b.amount !== null && b.amount !== '';
    const amountAsk = amountSent ? b.amount : (b.unit_price !== undefined ? undefined : line.amount);
    l = await purchaseLineAsked({
      to: 'stock', stock_item_id: b.stock_item_id ?? line.stock_item_id,
      qty: b.qty ?? line.qty, unit_price: b.unit_price ?? line.unit_price, amount: amountAsk,
      item: b.item !== undefined ? b.item : (line.stock_item_id && (b.stock_item_id == null || Number(b.stock_item_id) === line.stock_item_id) ? line.item : null),
    });
    if (l.error) return send(res, 400, { error: l.error });
    if (!line.stock_item_id && !amountSent && Math.abs(l.amount - cents(line.amount)) >= 0.005) {
      return send(res, 400, { error: `Quantity × price makes ${l.amount}, but this line paid ${cents(line.amount)} — send what was paid (amount) instead` });
    }
  }
  return stockSend(res, async () => {
    await stockTx(async (tx) => {
      const cur = await tx.prepare('SELECT * FROM purchase_lines WHERE id=?').get(line.id);
      if (!cur) throw new StockErr(404, { error: 'not found' });
      if (cur.stock_item_id) await unstockLine(tx, cur, user); // the old 'in' comes back off the shelf first
      if (toDress) {
        await tx.prepare('UPDATE purchase_lines SET dress_id=?, item=?, amount=?, stock_item_id=NULL, qty=NULL, unit_price=NULL, stock_move_id=NULL WHERE id=?')
          .run(b.dress_id || null, b.item ?? cur.item, b.amount == null ? cur.amount : cents(b.amount), cur.id);
      } else {
        await writeStockLine(tx, cur.invoice_id, l, invoiceDay(inv && inv.invoice_date), user, cur.id);
      }
    });
    send(res, 200, { ok: true });
  });
};
// Items are added to and taken off an invoice after the fact — a forgotten roll
// of tulle, a line entered twice. The invoice total is the sum of its lines, so
// both keep it honest without the total being stored anywhere.
api['POST /api/purchases/:id/lines'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'purchases', 'edit')) return;
  const b = await readBody(req);
  const inv = await db.prepare('SELECT id, invoice_date FROM purchase_invoices WHERE id=?').get(params.id);
  if (!inv) return send(res, 404, { error: 'not found' });
  if (b.to === 'stock') {
    const l = await purchaseLineAsked(b);
    if (l.error) return send(res, 400, { error: l.error });
    return stockSend(res, async () => {
      const id = await stockTx((tx) => writeStockLine(tx, inv.id, l, invoiceDay(inv.invoice_date), user));
      send(res, 200, { id });
    });
  }
  const r = await db.prepare('INSERT INTO purchase_lines (invoice_id,dress_id,item,amount) VALUES (?,?,?,?)')
    .run(params.id, b.dress_id || null, b.item || null, cents(b.amount));
  send(res, 200, { id: r.lastInsertRowid });
};
// A stock line takes its stock back off the shelf with it — refused (and
// nothing deleted) when some of it may already have been used.
api['DELETE /api/purchase-lines/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'purchases', 'edit')) return;
  const line = await db.prepare('SELECT * FROM purchase_lines WHERE id=?').get(params.id);
  if (!line || !line.stock_item_id) {
    await db.prepare('DELETE FROM purchase_lines WHERE id=?').run(params.id);
    return send(res, 200, { ok: true });
  }
  return stockSend(res, async () => {
    await stockTx(async (tx) => {
      const cur = await tx.prepare('SELECT * FROM purchase_lines WHERE id=?').get(line.id);
      if (!cur) return;
      await unstockLine(tx, cur, user);
      await tx.prepare('DELETE FROM purchase_lines WHERE id=?').run(cur.id);
    });
    send(res, 200, { ok: true });
  });
};
api['DELETE /api/purchases/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'purchases', 'edit')) return;
  const hasStock = (await db.prepare('SELECT COUNT(*) c FROM purchase_lines WHERE invoice_id=? AND stock_item_id IS NOT NULL').get(params.id)).c;
  if (!hasStock) {
    await db.prepare('DELETE FROM purchase_lines WHERE invoice_id=?').run(params.id);
    await db.prepare('DELETE FROM purchase_invoices WHERE id=?').run(params.id);
    return send(res, 200, { ok: true });
  }
  return stockSend(res, async () => {
    await stockTx(async (tx) => {
      for (const l of await tx.prepare('SELECT * FROM purchase_lines WHERE invoice_id=? AND stock_item_id IS NOT NULL ORDER BY id DESC').all(params.id)) await unstockLine(tx, l, user);
      await tx.prepare('DELETE FROM purchase_lines WHERE invoice_id=?').run(params.id);
      await tx.prepare('DELETE FROM purchase_invoices WHERE id=?').run(params.id);
    });
    send(res, 200, { ok: true });
  });
};

// ================= STOCK (a shelf between the shop and the dress) =================
// The accounting, in one place:
// - Buying into stock is money out the day it is bought. The invoice line
//   keeps its `amount` (= qty × unit price, worked out here), so vendor spend
//   (vendorPurchases), the float (floatFor, through purchase_invoices.paid_by)
//   and the cash statement of GET /api/books (materials per month = invoice
//   lines) count it exactly as before, with no change there. It is NOT a
//   dress cost.
// - A dress's materials = purchase lines put on it (as before) + stock USED on
//   it. A use is priced at the item's weighted average cost at that moment
//   (value ÷ qty on the shelf) and that price is stored on the move, so later
//   buys at other prices never rewrite what an earlier dress cost.
// - What is still on the shelf (qty × average = stock_items.value) is an
//   asset, shown on the Stock screen; it is not a cost of anything yet.
// - A count fix that takes stock away (waste, lost, returned to shop, counted
//   wrong) is a studio cost, not a dress cost; one that adds (found extra) is
//   a gain (a negative cost). It shows under Studio costs (GET
//   /api/stock/writeoffs) and in the books' "worth" view. It is never written
//   into `expenses`: that would count the same money twice in the cash
//   statement and move nobody's float. Stock used on a dress that was later
//   deleted is treated the same way (the material was cut and is gone).
// - Opening counts move no money (it was paid for before the app kept stock);
//   their value becomes a dress cost when used.
// So every piastre spent into stock is, in the worth view, in exactly one
// place: on a dress, written off as a studio cost, or still on the shelf:
//   opening + bought − used − written_off == on hand   (per item and in total)
// and stock_items.qty/value always equal the sum of that item's moves.
//
// Moves are never edited or deleted. A mistake is reversed by an 'undo' move
// (qty and value exactly opposite) and the reversed move is marked
// undone_by_move; "live" = not undone and not itself an undo.
//
// Every write runs in ONE write transaction with a compare-and-set on the
// item row (UPDATE … WHERE qty = what was just read), and, inside this
// process, one at a time (stockTx), so two people at once can never take more
// than is left.
const STOCK_UNITS = ['m', 'piece', 'kg', 'spool', 'roll', 'yard'];
const STOCK_WHOLE = new Set(['piece', 'spool', 'roll']);
const STOCK_CATS = ['fabric', 'lace', 'tulle', 'beads', 'thread', 'notions', 'other'];
const STOCK_REASONS = ['waste', 'lost', 'returned', 'counted_wrong', 'found_extra'];
const STOCK_EPS = 0.0005;
const q3 = (x) => Math.round((Number(x) || 0) * 1000) / 1000;
const r4 = (x) => Math.round((Number(x) || 0) * 10000) / 10000;
const isEmployee = (u) => !!u && EMPLOYEE_ROLES.includes(u.role);
// Who sees the shelf (quantities, names, who and when): the workroom.
const seesStock = (u) => can(u, 'dresses', 'view') || can(u, 'purchases', 'view');
// Who sees what it is worth: buyers, whoever has the money flag, and admin and
// managers who see the shelf (user decision 2026-12-07: managers see stock
// values even when Purchases or the money flag is off for them). Staff never do.
const seesStockMoney = (u) => can(u, 'purchases', 'view') || seesMoney(u)
  || (!!u && ['admin', 'manager'].includes(u.role) && seesStock(u));
// Who runs the shelf: items, opening counts, count fixes, any undo — admin
// and managers (decision): a buyer (purchases Edit), or someone who runs the
// dresses (dresses Edit: managers have it, staff do not). Kept apart from
// Purchases on purpose: a studio that hides Purchases from its managers still
// lets them fix counts and add materials. BUYING into stock is a purchase and
// stays on purchases Edit (POST /api/purchases).
const managesStock = (u) => can(u, 'purchases', 'edit') || (isEmployee(u) && can(u, 'dresses', 'edit'));
const STOCK_MONEY_KEYS = ['unit_cost', 'value', 'value_after', 'avg_cost', 'amount', 'cost', 'unit_price'];
// Without stock money, every figure in EGP goes; quantities stay.
function stockView(user, o) {
  if (seesStockMoney(user)) return o;
  const strip = (x) => {
    if (Array.isArray(x)) return x.map(strip);
    if (x && typeof x === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(x)) if (!STOCK_MONEY_KEYS.includes(k)) out[k] = strip(v);
      return out;
    }
    return x;
  };
  return strip(o);
}
class StockErr extends Error {
  constructor(code, body) { super(body.error || 'stock'); this.code = code; this.body = body; }
}
const STOCK_RACE = 'STOCK_RACE';
// One stock write at a time in this process (writers would otherwise wait on
// SQLite's lock synchronously); a race with another process is caught by the
// compare-and-set and retried with a fresh read.
let stockChain = Promise.resolve();
function stockTx(fn) {
  const run = stockChain.then(async () => {
    for (let attempt = 0; attempt < 6; attempt++) {
      try { return await db.transaction(fn); }
      catch (e) {
        const busy = e && (e.message === STOCK_RACE || /SQLITE_BUSY|database is locked/i.test(String(e.code || '') + ' ' + String(e.message || '')));
        if (!busy) throw e;
        await new Promise((r) => setTimeout(r, 20 + Math.random() * 60 * (attempt + 1)));
      }
    }
    throw new StockErr(409, { error: 'Somebody changed this item at the same moment — try again' });
  });
  stockChain = run.catch(() => {});
  return run;
}
// Answers a StockErr as itself; anything else is a real failure.
async function stockSend(res, fn) {
  try { return await fn(); }
  catch (e) { if (e instanceof StockErr) return send(res, e.code, e.body); throw e; }
}
// Upper limits: nothing a studio buys or counts comes near them, and they keep
// every product (qty × price) a finite number of piastres.
const STOCK_MAX_QTY = 100000;
const STOCK_MAX_PRICE = 10000000;
const STOCK_MAX_AMOUNT = 1000000000;
// A number as sent: a JSON number or a numeric string — never true, [2] or {}.
function numIn(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  if (typeof raw === 'string' && /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(raw)) return Number(raw);
  return NaN;
}
// A price per unit (or cost per unit): zero or more, at most STOCK_MAX_PRICE.
function stockPrice(raw) {
  const p = numIn(raw);
  if (!Number.isFinite(p) || p < 0 || p > STOCK_MAX_PRICE) return null;
  return p;
}
// A note on a move: text only, at most 300 characters.
const stockNote = (x) => (typeof x === 'string' ? x.trim().slice(0, 300) || null : null);
// An id as sent: a whole number above zero, else null.
const stockId = (x) => { const n = typeof x === 'number' || typeof x === 'string' ? Number(x) : NaN; return Number.isInteger(n) && n > 0 ? n : null; };
const unitWord = (u, q) => (u === 'm' ? 'm' : u === 'piece' ? (Math.abs(q) === 1 ? 'piece' : 'pieces') : u === 'kg' ? 'kg' : u === 'yard' ? (Math.abs(q) === 1 ? 'yard' : 'yards') : (Math.abs(q) === 1 ? u : u + 's'));
// A quantity as typed, checked against the item's unit.
function stockQty(raw, unit, { zero = false } = {}) {
  const n = numIn(raw);
  if (!Number.isFinite(n)) return { error: 'Enter a quantity' };
  if (Math.abs(n) > STOCK_MAX_QTY) return { error: `At most ${STOCK_MAX_QTY.toLocaleString('en-US')} at a time` };
  const q = q3(n);
  if (zero ? q < 0 : !(q > 0)) return { error: zero ? 'The count cannot be below zero' : 'The quantity must be above zero' };
  if (STOCK_WHOLE.has(unit) && Math.abs(q - Math.round(q)) > STOCK_EPS) return { error: 'Whole pieces only' };
  return { q };
}
// What taking q out of this item costs: its weighted average, and the whole
// remaining value when it empties the shelf (no piastre left on an empty shelf).
function stockOut(item, q) {
  const qty = Number(item.qty) || 0, value = Number(item.value) || 0;
  const unit_cost = qty > 0 ? r4(value / qty) : null;
  if (Math.abs(q - qty) < STOCK_EPS) return { cost: cents(value), unit_cost };
  return { cost: cents(qty > 0 ? (q * value) / qty : 0), unit_cost };
}
const LIVE = "undone_by_move IS NULL AND kind <> 'undo'";
async function readItem(q, id) {
  return q.prepare('SELECT * FROM stock_items WHERE id=?').get(id);
}
// The one guarded write: item row (compare-and-set on the qty just read) and
// its move, inside the caller's transaction. m.qty / m.value are signed.
async function stockMove(tx, item, m, user) {
  // an archived item holds nothing: stock never goes back onto it (an undo
  // of a use, a count, a purchase) until it is brought back
  if (m.qty > 0 && !item.active) throw new StockErr(409, { error: 'This material is archived — bring it back first' });
  let newQty = q3((Number(item.qty) || 0) + m.qty);
  let value = cents(m.value);
  if (newQty < -STOCK_EPS) throw new StockErr(409, { error: `Only ${q3(item.qty)} ${unitWord(item.unit, item.qty)} left`, left: q3(item.qty), unit: item.unit });
  if (Math.abs(newQty) < STOCK_EPS) { newQty = 0; value = cents(-(Number(item.value) || 0)); }
  const newValue = newQty === 0 ? 0 : cents((Number(item.value) || 0) + value);
  const r = await tx.prepare("UPDATE stock_items SET qty=?, value=?, updated_at=datetime('now') WHERE id=? AND qty=?")
    .run(newQty, newValue, item.id, item.qty);
  if (r.changes !== 1) throw new Error(STOCK_RACE);
  const ins = await tx.prepare(`INSERT INTO stock_moves (item_id,kind,qty,value,unit_cost,qty_after,value_after,dress_id,purchase_line_id,reason,note,date,day,undo_of,created_by)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(item.id, m.kind, q3(m.qty), value, m.unit_cost ?? null, newQty, newValue,
    m.dress_id || null, m.purchase_line_id || null, m.reason || null, m.note || null, m.date || studioNow().date, studioNow().date, m.undo_of || null, user.id);
  item.qty = newQty; item.value = newValue; // later moves in the same transaction see this
  return { move_id: ins.lastInsertRowid, qty_after: newQty, value_after: newValue, value };
}
// Can this person reverse this move? null = yes, else why not. The same
// function feeds can_undo on every screen and the undo endpoint, so the button
// and the server never disagree. `later` = the item's moves (any order).
function undoProblem(user, m, later, item, today = studioNow().date) {
  if (m.kind === 'undo') return { code: 400, error: 'An undo cannot be undone — do the thing again instead' };
  if (m.undone_by_move) return { code: 409, error: 'This was already undone' };
  if (m.kind === 'in') return { code: 409, error: 'This came from a purchase — change the purchase instead' };
  if (m.kind === 'use') {
    if (!managesStock(user)) {
      if (!isEmployee(user) || m.created_by !== user.id) return { code: 403, error: 'Only your own — ask Dalia or a manager' };
      if (m.day !== today) return { code: 403, error: 'Only the same day — ask Dalia or a manager' };
    }
  } else if (!managesStock(user)) return { code: 403, error: 'Only Dalia or a manager can undo this' };
  if (m.qty < 0 && item && item.active !== undefined && !item.active) return { code: 409, error: 'This material is archived — bring it back first' };
  if (m.qty > 0) {
    const used = (later || []).some((x) => x.item_id === m.item_id && x.id > m.id && (x.kind === 'use' || x.kind === 'adjust') && !x.undone_by_move);
    if (used || (item && q3(item.qty - m.qty) < -STOCK_EPS)) return { code: 409, error: 'Some of it has been used since — fix the count instead' };
  }
  return null;
}
// Reverse one move exactly (inside the caller's transaction): the stock and
// the value it moved go back to the piastre, so a dress loses exactly what it
// got. `force` skips the person's rights (a purchase edit has its own).
async function reverseMove(tx, moveId, user, note, { force = false } = {}) {
  const m = await tx.prepare('SELECT * FROM stock_moves WHERE id=?').get(moveId);
  if (!m) throw new StockErr(404, { error: 'not found' });
  const item = await readItem(tx, m.item_id);
  const later = m.qty > 0 ? await tx.prepare(`SELECT id,item_id,kind,undone_by_move FROM stock_moves WHERE item_id=? AND id>? AND kind IN ('use','adjust') AND undone_by_move IS NULL`).all(m.item_id, m.id) : [];
  const p = undoProblem(force ? { role: 'admin', _rights: rights.presetFor('admin') } : user, force && m.kind === 'in' ? { ...m, kind: 'opening' } : m, later, item);
  if (p) throw new StockErr(p.code, { error: p.error });
  const out = await stockMove(tx, item, { kind: 'undo', qty: -m.qty, value: -m.value, unit_cost: m.unit_cost, dress_id: m.dress_id, purchase_line_id: m.purchase_line_id, note: note || null, date: studioNow().date, undo_of: m.id }, user);
  const r = await tx.prepare("UPDATE stock_moves SET undone_by_move=?, undone_at=datetime('now'), undone_by=? WHERE id=? AND undone_by_move IS NULL").run(out.move_id, user.id, m.id);
  if (r.changes !== 1) throw new Error(STOCK_RACE);
  return { undo_move_id: out.move_id, qty_after: out.qty_after, value_after: out.value_after };
}
// A date someone picked for a move: a real day, not one still to come.
function stockDate(raw, { maxBack = null } = {}) {
  const today = studioNow().date;
  if (raw == null || raw === '') return { date: today };
  if (!isDay(raw)) return { error: 'Pick a real date' };
  if (raw > today) return { error: 'Not a day still to come' };
  if (maxBack != null) {
    const back = new Date(Date.parse(today + 'T00:00:00Z') - maxBack * 86400000).toISOString().slice(0, 10);
    if (raw < back) return { error: `Only the last ${maxBack} days — ask Dalia or a manager for an older one` };
  }
  return { date: raw };
}
// Item fields as sent, checked. `cur` = the item being edited (null = new).
function stockItemFields(b, cur) {
  const out = {};
  if (!cur || b.name !== undefined) {
    const name = String(b.name ?? '').trim();
    if (!name || name.length > 80) return { error: 'A name of 1 to 80 characters' };
    out.name = name;
  }
  if (b.variant !== undefined) {
    const v = b.variant == null ? '' : String(b.variant).trim();
    if (v.length > 60) return { error: 'The colour / kind is at most 60 characters' };
    out.variant = v || null;
  }
  if (!cur || b.category !== undefined) {
    if (!STOCK_CATS.includes(b.category)) return { error: 'Pick a category' };
    out.category = b.category;
  }
  if (!cur || b.unit !== undefined) {
    if (!STOCK_UNITS.includes(b.unit)) return { error: 'Pick a unit: ' + STOCK_UNITS.join(', ') };
    out.unit = b.unit;
  }
  if (b.warn_level !== undefined) {
    if (b.warn_level === null || b.warn_level === '') out.warn_level = null;
    else {
      const w = numIn(b.warn_level);
      if (!Number.isFinite(w) || w < 0 || w > STOCK_MAX_QTY) return { error: 'The warn level is a number, zero or more' };
      out.warn_level = q3(w);
    }
  }
  if (b.note !== undefined) out.note = b.note == null ? null : String(b.note).slice(0, 500);
  return { fields: out };
}
// Per-item figures from the live moves, for the list and the item page.
async function stockFigures(ids) {
  const fig = {};
  if (!ids.length) return fig;
  const rows = await db.prepare(`SELECT item_id,
      SUM(CASE WHEN kind IN ('opening','in') THEN qty ELSE 0 END) bought_qty,
      -SUM(CASE WHEN kind='use' THEN qty ELSE 0 END) used_qty,
      -SUM(CASE WHEN kind='adjust' THEN qty ELSE 0 END) written_off_qty,
      COUNT(DISTINCT CASE WHEN kind='use' THEN dress_id END) used_on_dresses
    FROM stock_moves WHERE ${LIVE} AND item_id IN (${ids.map(() => '?').join(',')}) GROUP BY item_id`).all(...ids);
  for (const r of rows) fig[r.item_id] = r;
  return fig;
}
function itemShape(i, f) {
  const qty = q3(i.qty);
  return {
    id: i.id, name: i.name, variant: i.variant, category: i.category, unit: i.unit, photo: i.photo, note: i.note,
    warn_level: i.warn_level, active: i.active ? 1 : 0, qty,
    low: i.warn_level != null && qty <= Number(i.warn_level) + STOCK_EPS,
    bought_qty: q3(f ? f.bought_qty : 0), used_qty: q3(f ? f.used_qty : 0), written_off_qty: q3(f ? f.written_off_qty : 0),
    used_on_dresses: f ? Number(f.used_on_dresses) || 0 : 0,
    avg_cost: qty > 0 ? cents(i.value / qty) : null, value: cents(i.value),
  };
}

api['GET /api/stock'] = async (req, res, user, url) => {
  if (!seesStock(user)) return send(res, 403, { error: 'forbidden' });
  const where = [];
  const a = [];
  if (url.searchParams.get('archived') !== '1') where.push('active=1');
  const cat = url.searchParams.get('category');
  if (cat) { where.push('category=?'); a.push(cat); }
  const q = String(url.searchParams.get('q') || '').trim();
  if (q) { where.push("(name LIKE ? OR COALESCE(variant,'') LIKE ? OR COALESCE(note,'') LIKE ?)"); a.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const rows = await db.prepare(`SELECT * FROM stock_items ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`).all(...a);
  const fig = await stockFigures(rows.map((r) => r.id));
  const items = rows.map((r) => itemShape(r, fig[r.id]))
    .sort((x, y) => (y.low - x.low) || (x.name < y.name ? -1 : x.name > y.name ? 1 : x.id - y.id));
  const totals = { value: cents(items.reduce((s, i) => s + i.value, 0)), low_count: items.filter((i) => i.low && i.active).length, count: items.length };
  send(res, 200, stockView(user, { items, totals }));
};
api['GET /api/stock/low'] = async (req, res, user) => {
  if (!seesStock(user)) return send(res, 403, { error: 'forbidden' });
  const items = await db.prepare(`SELECT id, name, variant, qty, unit, warn_level FROM stock_items
    WHERE active=1 AND warn_level IS NOT NULL AND qty <= warn_level + ${STOCK_EPS} ORDER BY qty / NULLIF(warn_level,0), name`).all();
  for (const i of items) i.qty = q3(i.qty);
  send(res, 200, { count: items.length, items });
};
api['GET /api/stock/items/:id'] = async (req, res, user, url, params) => {
  if (!seesStock(user)) return send(res, 403, { error: 'forbidden' });
  const i = await readItem(db, params.id);
  if (!i) return send(res, 404, { error: 'not found' });
  const fig = await stockFigures([i.id]);
  const moves = await db.prepare(`SELECT m.*, u.name by_name, d.customer_name, d.delivery_date
    FROM stock_moves m LEFT JOIN users u ON u.id=m.created_by LEFT JOIN dresses d ON d.id=m.dress_id
    WHERE m.item_id=? ORDER BY m.id DESC`).all(i.id);
  const today = studioNow().date;
  const out = itemShape(i, fig[i.id]);
  out.moves = moves.map((m) => ({
    id: m.id, kind: m.kind, qty: q3(m.qty), value: cents(m.value), unit_cost: m.unit_cost, qty_after: m.qty_after, value_after: m.value_after,
    dress_id: m.dress_id, dress_label: m.dress_id ? dressTag(user, { id: m.dress_id, customer_name: m.customer_name, delivery_date: m.delivery_date }, { due: false }) : (m.kind === 'use' ? 'A removed dress' : null),
    purchase_line_id: m.purchase_line_id, reason: m.reason, note: m.note, date: m.date, day: m.day, by_name: m.by_name || 'Removed person',
    undone: !!m.undone_by_move, undo_of: m.undo_of, can_undo: !undoProblem(user, m, moves, i, today),
  }));
  send(res, 200, stockView(user, out));
};
api['POST /api/stock/items'] = async (req, res, user) => {
  if (!managesStock(user)) return send(res, 403, { error: 'forbidden' });
  const b = await readBody(req);
  const c = stockItemFields(b, null);
  if (c.error) return send(res, 400, { error: c.error });
  let opening = null;
  if (b.opening) {
    const qq = stockQty(b.opening.qty, c.fields.unit);
    if (qq.error) return send(res, 400, { error: qq.error });
    const p = stockPrice(b.opening.unit_cost);
    if (p == null) return send(res, 400, { error: 'The opening cost per unit is a number, zero or more' });
    const d = stockDate(b.opening.date);
    if (d.error) return send(res, 400, { error: d.error });
    opening = { q: qq.q, p, date: d.date, note: stockNote(b.opening.note) };
  }
  const photo = b.photo ? await maybeImage(b.photo) : null;
  const f = c.fields;
  return stockSend(res, async () => {
    const out = await stockTx(async (tx) => {
      const r = await tx.prepare('INSERT INTO stock_items (name,variant,category,unit,warn_level,photo,note,created_by) VALUES (?,?,?,?,?,?,?,?)')
        .run(f.name, f.variant ?? null, f.category, f.unit, f.warn_level ?? null, photo, f.note ?? null, user.id);
      const id = r.lastInsertRowid;
      if (opening) {
        const item = await readItem(tx, id);
        await stockMove(tx, item, { kind: 'opening', qty: opening.q, value: cents(opening.q * opening.p), unit_cost: opening.p, date: opening.date, note: opening.note }, user);
      }
      return { id };
    });
    send(res, 200, out);
  });
};
api['PUT /api/stock/items/:id'] = async (req, res, user, url, params) => {
  if (!managesStock(user)) return send(res, 403, { error: 'forbidden' });
  const cur = await readItem(db, params.id);
  if (!cur) return send(res, 404, { error: 'not found' });
  const b = await readBody(req);
  const c = stockItemFields(b, cur);
  if (c.error) return send(res, 400, { error: c.error });
  const f = c.fields;
  if (f.unit && f.unit !== cur.unit) {
    const any = await db.prepare('SELECT COUNT(*) c FROM stock_moves WHERE item_id=?').get(cur.id);
    if (any.c) return send(res, 400, { error: 'The unit is fixed once the item has a history' });
  }
  if (b.active !== undefined) {
    f.active = b.active ? 1 : 0;
    if (!f.active && Math.abs(Number(cur.qty)) > STOCK_EPS) return send(res, 409, { error: 'Fix the count to 0 first' });
  }
  if (b.photo !== undefined) f.photo = b.photo ? ((String(b.photo).startsWith('data:')) ? await maybeImage(b.photo) : cur.photo) : null;
  const keys = Object.keys(f);
  if (!keys.length) return send(res, 200, { ok: true });
  // inside the stock lock, on a fresh read: an item is archived only while it
  // really holds nothing (a purchase or an undo at the same moment waits)
  return stockSend(res, async () => {
    await stockTx(async (tx) => {
      if (f.active === 0) {
        const it = await readItem(tx, cur.id);
        if (!it || Math.abs(Number(it.qty)) > STOCK_EPS) throw new StockErr(409, { error: 'Fix the count to 0 first' });
      }
      await tx.prepare(`UPDATE stock_items SET ${keys.map((k) => k + '=?').join(',')}, updated_at=datetime('now') WHERE id=?`).run(...keys.map((k) => f[k]), cur.id);
    });
    send(res, 200, { ok: true });
  });
};
api['DELETE /api/stock/items/:id'] = async (req, res, user, url, params) => {
  if (!managesStock(user)) return send(res, 403, { error: 'forbidden' });
  const cur = await readItem(db, params.id);
  if (!cur) return send(res, 404, { error: 'not found' });
  const n = (await db.prepare('SELECT COUNT(*) c FROM stock_moves WHERE item_id=?').get(cur.id)).c
    + (await db.prepare('SELECT COUNT(*) c FROM purchase_lines WHERE stock_item_id=?').get(cur.id)).c;
  if (n) return send(res, 409, { error: 'It has history — archive it instead' });
  await db.prepare('DELETE FROM stock_items WHERE id=?').run(cur.id);
  send(res, 200, { ok: true });
};
// The one opening count of a new item: what was already on the shelf when the
// app started keeping stock, at a cost per unit the studio enters. No money
// moves (it was paid for before).
api['POST /api/stock/items/:id/opening'] = async (req, res, user, url, params) => {
  if (!managesStock(user)) return send(res, 403, { error: 'forbidden' });
  const b = await readBody(req);
  const cur = await readItem(db, params.id);
  if (!cur) return send(res, 404, { error: 'not found' });
  if (!cur.active) return send(res, 400, { error: 'This item is archived' });
  const qq = stockQty(b.qty, cur.unit);
  if (qq.error) return send(res, 400, { error: qq.error });
  const p = stockPrice(b.unit_cost);
  if (p == null) return send(res, 400, { error: 'The cost per unit is a number, zero or more' });
  const d = stockDate(b.date);
  if (d.error) return send(res, 400, { error: d.error });
  return stockSend(res, async () => {
    const out = await stockTx(async (tx) => {
      const live = await tx.prepare(`SELECT COUNT(*) c FROM stock_moves WHERE item_id=? AND ${LIVE}`).get(cur.id);
      if (live.c) throw new StockErr(409, { error: 'Opening count is only for a new item — use Fix count' });
      const item = await readItem(tx, cur.id);
      const m = await stockMove(tx, item, { kind: 'opening', qty: qq.q, value: cents(qq.q * p), unit_cost: p, date: d.date, note: stockNote(b.note) }, user);
      return { move_id: m.move_id, qty: m.qty_after, value: m.value_after };
    });
    send(res, 200, stockView(user, out));
  });
};
// "The app says X, I counted Y." The difference is an adjust move: out at the
// average (a studio cost), or in (found extra) at the average — or, on an
// empty shelf, at the last price the item had.
api['POST /api/stock/items/:id/count'] = async (req, res, user, url, params) => {
  if (!managesStock(user)) return send(res, 403, { error: 'forbidden' });
  const b = await readBody(req);
  const cur = await readItem(db, params.id);
  if (!cur) return send(res, 404, { error: 'not found' });
  if (!cur.active) return send(res, 400, { error: 'This item is archived' });
  const cq = stockQty(b.counted, cur.unit, { zero: true });
  if (cq.error) return send(res, 400, { error: cq.error });
  if (!Number.isFinite(numIn(b.expected_qty))) return send(res, 400, { error: 'Say what the app showed (expected_qty)' });
  if (!STOCK_REASONS.includes(b.reason)) return send(res, 400, { error: 'Pick a reason' });
  const d = stockDate(b.date);
  if (d.error) return send(res, 400, { error: d.error });
  return stockSend(res, async () => {
    const out = await stockTx(async (tx) => {
      const item = await readItem(tx, cur.id);
      if (Math.abs(q3(item.qty) - q3(b.expected_qty)) > STOCK_EPS) throw new StockErr(409, { error: `Someone changed it while you counted: the app now says ${q3(item.qty)} ${unitWord(item.unit, item.qty)}`, qty: q3(item.qty) });
      const diff = q3(cq.q - item.qty);
      if (Math.abs(diff) < STOCK_EPS) throw new StockErr(400, { error: 'Nothing to fix — the count matches' });
      if (diff > 0 && !['found_extra', 'counted_wrong'].includes(b.reason)) throw new StockErr(400, { error: 'More than the app says: "Found extra" or "Counted wrong before"' });
      if (diff < 0 && b.reason === 'found_extra') throw new StockErr(400, { error: 'Less than the app says: pick why it is gone' });
      let value, unit_cost;
      if (diff < 0) { const o = stockOut(item, -diff); value = -o.cost; unit_cost = o.unit_cost; }
      else {
        if (item.qty > STOCK_EPS) unit_cost = r4(item.value / item.qty);
        else {
          const last = await tx.prepare('SELECT unit_cost FROM stock_moves WHERE item_id=? AND unit_cost IS NOT NULL ORDER BY id DESC LIMIT 1').get(item.id);
          unit_cost = last ? Number(last.unit_cost) || 0 : 0;
        }
        value = item.qty > STOCK_EPS ? cents((diff * item.value) / item.qty) : cents(diff * unit_cost);
      }
      const m = await stockMove(tx, item, { kind: 'adjust', qty: diff, value, unit_cost, reason: b.reason, note: stockNote(b.note), date: d.date }, user);
      return { move_id: m.move_id, qty_after: m.qty_after, value: m.value, unit_cost };
    });
    send(res, 200, stockView(user, out));
  });
};
// Take stock onto a dress. Anyone who works here and sees the dress book. A
// DELIVERED dress is allowed too (late alterations: the dress comes back and
// is let out, so the material goes on her cost after delivery); a removed
// dress is gone (404) and a written-off one is closed. The dress's cost is
// qty × the average at this moment, stored on the move.
api['POST /api/dresses/:id/stock-uses'] = async (req, res, user, url, params) => {
  if (!isEmployee(user) || !seesStock(user)) return send(res, 403, { error: 'forbidden' });
  const b = await readBody(req);
  const dress = await db.prepare('SELECT id, status, written_off FROM dresses WHERE id=?').get(params.id);
  if (!dress) return send(res, 404, { error: 'not found' });
  if (dress.written_off) return send(res, 400, { error: 'This dress was written off — stock cannot go on it' });
  const sid = stockId(b.stock_item_id);
  const cur = sid ? await readItem(db, sid) : null;
  if (!cur) return send(res, 400, { error: 'Pick a material' });
  if (!cur.active) return send(res, 400, { error: 'This material is archived' });
  const qq = stockQty(b.qty, cur.unit);
  if (qq.error) return send(res, 400, { error: qq.error });
  const d = stockDate(b.date, { maxBack: managesStock(user) ? null : 7 });
  if (d.error) return send(res, 400, { error: d.error });
  return stockSend(res, async () => {
    const out = await stockTx(async (tx) => {
      const item = await readItem(tx, cur.id);
      if (qq.q > q3(item.qty) + STOCK_EPS) throw new StockErr(409, { error: `Only ${q3(item.qty)} ${unitWord(item.unit, item.qty)} left`, left: q3(item.qty), unit: item.unit });
      const o = stockOut(item, qq.q);
      const m = await stockMove(tx, item, { kind: 'use', qty: -qq.q, value: -o.cost, unit_cost: o.unit_cost, dress_id: dress.id, date: d.date, note: stockNote(b.note) }, user);
      return { move_id: m.move_id, qty_after: m.qty_after, unit: item.unit, cost: o.cost, unit_cost: o.unit_cost };
    });
    send(res, 200, stockView(user, out));
  });
};
api['GET /api/dresses/:id/stock-uses'] = async (req, res, user, url, params) => {
  if (!seesStock(user)) return send(res, 403, { error: 'forbidden' });
  const rows = await db.prepare(`SELECT m.*, i.name, i.variant, i.unit, i.active item_active, i.qty item_qty, u.name by_name FROM stock_moves m
    JOIN stock_items i ON i.id=m.item_id LEFT JOIN users u ON u.id=m.created_by
    WHERE m.dress_id=? AND m.kind='use' ORDER BY m.date DESC, m.id DESC`).all(params.id);
  const today = studioNow().date;
  send(res, 200, stockView(user, rows.map((m) => ({
    move_id: m.id, item_id: m.item_id, name: m.name, variant: m.variant, unit: m.unit, qty: q3(-m.qty), date: m.date, day: m.day,
    by_name: m.by_name || 'Removed person', cost: cents(-m.value), unit_cost: m.unit_cost, note: m.note,
    undone: !!m.undone_by_move, can_undo: !undoProblem(user, m, [], { active: m.item_active, qty: m.item_qty }, today),
  }))));
};
api['POST /api/stock/moves/:id/undo'] = async (req, res, user, url, params) => {
  if (!seesStock(user)) return send(res, 403, { error: 'forbidden' });
  const b = await readBody(req);
  const m = await db.prepare('SELECT * FROM stock_moves WHERE id=?').get(params.id);
  if (!m) return send(res, 404, { error: 'not found' });
  // the rights part first, outside the lock, so a refusal is quick and clear
  const p = undoProblem(user, m, [], null);
  if (p) return send(res, p.code, { error: p.error });
  return stockSend(res, async () => {
    const out = await stockTx((tx) => reverseMove(tx, m.id, user, stockNote(b.note)));
    send(res, 200, stockView(user, out));
  });
};
// Stock written off = a studio cost (finance). Live count fixes (sign
// flipped: positive = a cost, found extra negative) and live uses on dresses
// that were later deleted.
api['GET /api/stock/writeoffs'] = async (req, res, user, url) => {
  if (!need(user, res, 'finance', 'view')) return;
  const month = url.searchParams.get('month');
  if (month && !/^\d{4}-\d{2}$/.test(month)) return send(res, 400, { error: 'month is YYYY-MM' });
  const rows = await db.prepare(`SELECT m.id move_id, i.name item, i.variant, i.unit, -m.qty qty, -m.value value, m.reason, m.note, m.date,
      u.name by_name, CASE WHEN m.kind='adjust' THEN 'adjust' ELSE 'removed_dress' END kind
    FROM stock_moves m JOIN stock_items i ON i.id=m.item_id LEFT JOIN users u ON u.id=m.created_by
    WHERE m.undone_by_move IS NULL AND (m.kind='adjust' OR (m.kind='use' AND m.dress_id IS NULL))
      ${month ? 'AND substr(m.date,1,7)=?' : ''}
    ORDER BY m.date DESC, m.id DESC`).all(...(month ? [month] : []));
  for (const r of rows) { r.qty = q3(r.qty); r.value = cents(r.value); }
  send(res, 200, { rows, total: cents(rows.reduce((s, r) => s + r.value, 0)) });
};
// The stock part of the books (GET /api/books): what went on the shelf, off
// it and what is still there, from the live moves.
async function stockBooks() {
  const r = await db.prepare(`SELECT
      COALESCE(SUM(CASE WHEN kind='opening' THEN value END),0) opening,
      COALESCE(SUM(CASE WHEN kind='in' THEN value END),0) bought,
      COALESCE(-SUM(CASE WHEN kind='use' THEN value END),0) used,
      COALESCE(-SUM(CASE WHEN kind='use' AND dress_id IS NOT NULL THEN value END),0) used_on_dresses,
      COALESCE(-SUM(CASE WHEN kind='use' AND dress_id IS NULL THEN value END),0) used_on_removed,
      COALESCE(-SUM(CASE WHEN kind='adjust' THEN value END),0) written_off
    FROM stock_moves WHERE ${LIVE}`).get();
  const onHand = (await db.prepare('SELECT COALESCE(SUM(value),0) v FROM stock_items').get()).v;
  const out = {};
  for (const k of Object.keys(r)) out[k] = cents(r[k]);
  out.on_hand = cents(onHand);
  return out;
}
// ---- purchase lines that go "To stock" ----
// A line as sent: the old shape {dress_id?, item?, amount} or
// {to:'stock', stock_item_id, qty, unit_price, item?}. Checked before anything
// is written; the stock item itself is read again inside the transaction.
async function purchaseLineAsked(li) {
  if (!li || li.to !== 'stock') return { dress: true, dress_id: li && li.dress_id ? li.dress_id : null, item: (li && li.item) || null, amount: cents(li && li.amount) };
  const sid = stockId(li.stock_item_id);
  const it = sid ? await readItem(db, sid) : null;
  if (!it) return { error: 'Pick the stock material for every "To stock" line' };
  if (!it.active) return { error: `${it.name} is archived — it cannot be bought into stock` };
  const qq = stockQty(li.qty, it.unit);
  if (qq.error) return { error: `${it.name}: ${qq.error}` };
  // What was PAID is the truth when it is sent (`amount`): 7 m for 1,000 is
  // 1,000.00, and the price per unit is 1,000 / 7 kept unrounded on the line
  // and the 'in' move. Only a price sent alone makes the amount qty × price.
  // The amount is what vendor spend, the payer's float and the books read.
  let p, amount;
  if (li.amount !== undefined && li.amount !== null && li.amount !== '') {
    const a = numIn(li.amount);
    if (!Number.isFinite(a) || a < 0 || a > STOCK_MAX_AMOUNT) return { error: `${it.name}: what was paid is a number, zero or more` };
    amount = cents(a);
    p = amount / qq.q;
  } else {
    p = stockPrice(li.unit_price);
    if (p == null) return { error: `${it.name}: the price per ${it.unit} is a number, zero or more` };
    amount = cents(qq.q * p);
    if (!Number.isFinite(amount) || amount > STOCK_MAX_AMOUNT) return { error: `${it.name}: that comes to too much — check the quantity and price` };
  }
  const label = typeof li.item === 'string' && li.item.trim() ? li.item.trim().slice(0, 200) : null;
  return { stock: true, stock_item_id: it.id, qty: qq.q, unit_price: p, amount, item: label || (it.variant ? `${it.name} · ${it.variant}` : it.name) };
}
// Write one stock line and its 'in' move (inside the caller's transaction).
async function writeStockLine(tx, invoiceId, l, date, user, lineId = null) {
  const item = await readItem(tx, l.stock_item_id);
  if (!item || !item.active) throw new StockErr(400, { error: 'That stock material is gone or archived' });
  let id = lineId;
  if (id) await tx.prepare('UPDATE purchase_lines SET dress_id=NULL, item=?, amount=?, stock_item_id=?, qty=?, unit_price=? WHERE id=?').run(l.item, l.amount, l.stock_item_id, l.qty, l.unit_price, id);
  else id = (await tx.prepare('INSERT INTO purchase_lines (invoice_id,dress_id,item,amount,stock_item_id,qty,unit_price) VALUES (?,?,?,?,?,?,?)').run(invoiceId, null, l.item, l.amount, l.stock_item_id, l.qty, l.unit_price)).lastInsertRowid;
  const m = await stockMove(tx, item, { kind: 'in', qty: l.qty, value: l.amount, unit_cost: l.unit_price, purchase_line_id: id, date }, user);
  await tx.prepare('UPDATE purchase_lines SET stock_move_id=? WHERE id=?').run(m.move_id, id);
  return id;
}
// Take a stock line's 'in' back off the shelf (editing or deleting the line).
// Refused when some of it may already have been used (section above).
async function unstockLine(tx, line, user) {
  if (!line.stock_move_id) return;
  const m = await tx.prepare('SELECT * FROM stock_moves WHERE id=?').get(line.stock_move_id);
  if (!m || m.undone_by_move) return;
  try { await reverseMove(tx, m.id, user, 'purchase line changed', { force: true }); }
  catch (e) {
    if (e instanceof StockErr && e.code === 409) throw new StockErr(409, { error: 'Some of this stock has been used since — fix the count instead of changing the purchase' });
    throw e;
  }
}
const invoiceDay = (d) => (isDay(d) ? String(d) : studioNow().date);

// ================= SALARY DISBURSEMENTS (admin sends, staff confirms) =================
api['GET /api/salary-payments'] = async (req, res, user, url) => {
  // Payroll reads everybody's (or one person's); an employee only her own.
  const all = can(user, 'payroll', 'view');
  if (!all && !requireEmployee(user, res)) return;
  const uid = all ? url.searchParams.get('user_id') : user.id;
  const q = uid ? 'SELECT s.*,u.name user_name FROM salary_payments s JOIN users u ON u.id=s.user_id WHERE s.user_id=? ORDER BY s.created_at DESC'
    : 'SELECT s.*,u.name user_name FROM salary_payments s JOIN users u ON u.id=s.user_id ORDER BY s.created_at DESC';
  send(res, 200, uid ? await db.prepare(q).all(uid) : await db.prepare(q).all());
};
/* A salary that has gone out, written into the studio costs where it belongs.
   It is dated to the month it is FOR, not the day it was sent: a September wage
   paid in October is September's cost, or every month's figure reads wrong.
   paid_by is left empty — wages go from the bank, never from somebody's float. */
async function addSalaryCost(payId, userId, month, amount) {
  const who = await db.prepare('SELECT name FROM users WHERE id=?').get(userId);
  const m = String(month || '').slice(0, 7);
  const date = /^\d{4}-\d{2}$/.test(m)
    ? new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).toISOString().slice(0, 10)
    : studioNow().date;
  await db.prepare('INSERT INTO expenses (type,amount,date,note,salary_payment_id) VALUES (?,?,?,?,?)')
    .run('Salaries', amount || 0, date, `${(who && who.name) || 'Staff'}${m ? ' · ' + m : ''} salary`, payId);
}
api['POST /api/salary-payments'] = async (req, res, user) => {
  if (!need(user, res, 'payroll', 'edit')) return;
  const b = await readBody(req);
  if (!b.user_id) return send(res, 400, { error: 'staff required' });
  // one shape for a month, always — a month written the other way round is
  // recognised by nothing afterwards
  const month = normMonth(b.month);
  // The same salary sent twice is the same money counted twice, in her record
  // and in the studio costs both. It is refused until the first one is dealt
  // with, or until somebody says plainly that a second payment is meant.
  if (month && !b.force) {
    const dup = await db.prepare('SELECT id,amount FROM salary_payments WHERE user_id=? AND month=?').get(b.user_id, month);
    if (dup) {
      const who = await db.prepare('SELECT name FROM users WHERE id=?').get(b.user_id);
      return send(res, 409, {
        error: `${(who && who.name) || 'She'} was already sent ${money0(dup.amount)} for ${monthName(month)}. Delete that one first, or send this as a second payment for the same month.`,
        duplicate: { id: dup.id, amount: dup.amount, month },
      });
    }
  }
  const img = await maybeImage(b.image);
  const r = await db.prepare('INSERT INTO salary_payments (user_id,month,amount,image,note) VALUES (?,?,?,?,?)').run(b.user_id, month, b.amount || 0, img, b.note || null);
  // That month's salary has gone out, and this month's instalment came off it —
  // so it is paid, without anybody having to remember to say so.
  if (month) await db.prepare('UPDATE advances SET paid=1 WHERE user_id=? AND month=? AND paid=0').run(b.user_id, month);
  // Wages are a studio cost like any other, and always go from the bank — so the
  // payment writes its own cost rather than waiting to be typed in twice.
  await addSalaryCost(r.lastInsertRowid, b.user_id, month, b.amount || 0);
  // The month it is for, and the payment itself, so tapping the notification
  // opens her salary on that month rather than on whichever one it happens to be
  // today — a salary for September read in October shows an empty screen.
  await notify(b.user_id, {
    type: 'salary',
    title: `Your ${monthName(month)} salary · ${money0(b.amount)} 💵`,
    body: 'Tap to open it and confirm you received it',
    link_page: 'mysalary', link_id: r.lastInsertRowid, actor_name: user.name,
  });
  send(res, 200, { id: r.lastInsertRowid });
};
// The employee confirms her own receipt; payroll Approve may confirm it for her.
api['PUT /api/salary-payments/:id/confirm'] = async (req, res, user, url, params) => {
  const signs = can(user, 'payroll', 'approve');
  if (!signs && !requireEmployee(user, res)) return;
  const p = await db.prepare('SELECT * FROM salary_payments WHERE id=?').get(params.id);
  if (!p) return send(res, 404, { error: 'not found' });
  if (!signs && p.user_id !== user.id) return send(res, 403, { error: 'forbidden' });
  await db.prepare("UPDATE salary_payments SET status='confirmed', confirmed_at=datetime('now') WHERE id=?").run(params.id);
  if (!signs) await notifyRoles('admin', { type: 'salary', title: `${user.name} confirmed salary receipt ✅`, body: money0(p.amount), link_page: 'staff', actor_name: user.name }, user.id);
  send(res, 200, { ok: true });
};
// Undoing a salary already sent (and the cost it wrote): payroll in full.
api['DELETE /api/salary-payments/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'payroll', 'full')) return;
  await db.prepare('DELETE FROM salary_payments WHERE id=?').run(params.id);
  // the cost it wrote goes with it — a wage that was never paid is not a cost
  await db.prepare('DELETE FROM expenses WHERE salary_payment_id=?').run(params.id);
  send(res, 200, { ok: true });
};

// ================= THE BOOKS (money in against money out) =================
// One statement for the whole place: the two houses on the income side, the
// materials and the studio's own costs on the other, and what is left.
//
// Month by month it is counted the way a studio counts — on the money that
// moved: a payment belongs to the month it came in, an invoice and a cost to
// the month they are dated. That is the only basis the records can carry
// honestly, because a dress is not earned on any one day.
//
// Beside it, what everything is WORTH: the full price of every dress and every
// course fee, whether or not it has been paid for yet, less the same costs. The
// two answer different questions and are never mixed into one number.
api['GET /api/books'] = async (req, res, user) => {
  if (!need(user, res, 'finance', 'view')) return;
  const m = (d) => String(d || '').slice(0, 7);
  const bucket = {};
  const at = (k) => (bucket[k] = bucket[k] || { dresses: 0, courses: 0, materials: 0, studio: 0 });
  const add = (rows, field) => rows.forEach((r) => { const k = m(r.d); if (/^\d{4}-\d{2}$/.test(k)) at(k)[field] += Number(r.v) || 0; });

  add(await db.prepare('SELECT amount v, COALESCE(paid_at,created_at) d FROM dress_payments').all(), 'dresses');
  add(await db.prepare('SELECT amount v, COALESCE(paid_at,created_at) d FROM payments').all(), 'courses');
  add(await db.prepare(`SELECT COALESCE(i.invoice_date,i.created_at) d,
    (SELECT COALESCE(SUM(amount),0) FROM purchase_lines WHERE invoice_id=i.id) v FROM purchase_invoices i`).all(), 'materials');
  add(await db.prepare('SELECT amount v, COALESCE(date,created_at) d FROM expenses').all(), 'studio');
  // the part of each month's materials that went on the shelf (information
  // only: it is already inside `materials`, the cash that went out)
  const stockIn = {};
  for (const r of await db.prepare(`SELECT COALESCE(i.invoice_date,i.created_at) d, l.amount v FROM purchase_lines l
    JOIN purchase_invoices i ON i.id=l.invoice_id WHERE l.stock_item_id IS NOT NULL`).all()) {
    const k = m(r.d); if (/^\d{4}-\d{2}$/.test(k)) stockIn[k] = (stockIn[k] || 0) + (Number(r.v) || 0);
  }

  // Stock, month by month, on the day of each live move (information beside
  // the cash: no money moves when stock is used or written off):
  //   stock_used       what was taken onto dresses that month, at the average
  //                    cost stored on each use — what a dress really cost in
  //                    materials, opening-count stock included;
  //   stock_written_off what count fixes took away (found extra comes off it)
  //                    plus uses on dresses since deleted — a studio cost.
  // The Finance card works out the dress materials from these: cash for
  // materials − what went on the shelf + what came off it onto dresses.
  const stockUsed = {}, stockOff = {};
  for (const r of await db.prepare(`SELECT date d, kind, dress_id, value v FROM stock_moves
    WHERE ${LIVE} AND (kind='adjust' OR kind='use')`).all()) {
    const k = m(r.d); if (!/^\d{4}-\d{2}$/.test(k)) continue;
    at(k);
    const v = -(Number(r.v) || 0);
    if (r.kind === 'use' && r.dress_id) stockUsed[k] = (stockUsed[k] || 0) + v;
    else stockOff[k] = (stockOff[k] || 0) + v;
  }
  for (const k of Object.keys(stockIn)) at(k);

  const shape = (b) => {
    const income = b.dresses + b.courses;
    const cost = b.materials + b.studio;
    return { ...b, income, cost, net: income - cost, margin: income ? (income - cost) / income : 0 };
  };
  const months = Object.keys(bucket).sort().reverse();
  const by = {};
  for (const k of months) by[k] = { ...shape(bucket[k]), stock_in: cents(stockIn[k] || 0), stock_used: cents(stockUsed[k] || 0), stock_written_off: cents(stockOff[k] || 0) };
  const stockInAll = months.reduce((a, k) => a + (stockIn[k] || 0), 0);
  const stockUsedAll = months.reduce((a, k) => a + (stockUsed[k] || 0), 0);
  const stockOffAll = months.reduce((a, k) => a + (stockOff[k] || 0), 0);
  const sum = months.reduce((a, k) => {
    for (const f of ['dresses', 'courses', 'materials', 'studio']) a[f] += bucket[k][f];
    return a;
  }, { dresses: 0, courses: 0, materials: 0, studio: 0 });

  // What is still owed is worked out per dress and per student: somebody who
  // overpaid must not cancel out somebody who has not paid at all.
  const dressRows = await db.prepare(`SELECT COALESCE(d.price,0) price, COALESCE(d.written_off,0) written_off,
    COALESCE((SELECT SUM(amount) FROM dress_payments WHERE dress_id=d.id),0) paid FROM dresses d`).all();
  const courseRows = await db.prepare(`SELECT COALESCE(e.total_fee,0) fee,
    COALESCE((SELECT SUM(amount) FROM payments p WHERE p.user_id=u.id),0) paid
    FROM users u LEFT JOIN enrollments e ON e.user_id=u.id WHERE u.role='trainee'`).all();
  // a dress written off really sold for what came in, and owes nothing more
  const dressValue = dressRows.reduce((a, r) => a + (r.written_off ? r.paid : r.price), 0);
  const dueDresses = dressRows.reduce((a, r) => a + (r.written_off ? 0 : Math.max(0, r.price - r.paid)), 0);
  const courseFees = courseRows.reduce((a, r) => a + r.fee, 0);
  const dueCourses = courseRows.reduce((a, r) => a + Math.max(0, r.fee - r.paid), 0);
  const worthIncome = dressValue + courseFees;
  // What everything is worth counts material when it is USED, not when it is
  // bought into stock: the cash for a stock buy (inside sum.materials) comes
  // out, and what was taken onto dresses goes in. Stock written off and stock
  // used on dresses since deleted are studio costs. What is still on the shelf
  // is in neither — it is worth.stock.on_hand. With no stock at all every
  // figure is exactly what it was before.
  const st = await stockBooks();
  const worthMaterials = sum.materials - stockInAll + st.used_on_dresses;
  const worthStudio = sum.studio + st.written_off + st.used_on_removed;
  const worthCost = worthMaterials + worthStudio;

  send(res, 200, {
    months, by, all: { ...shape(sum), stock_in: cents(stockInAll), stock_used: cents(stockUsedAll), stock_written_off: cents(stockOffAll) },
    worth: {
      dresses: dressValue, courses: courseFees, dueDresses, dueCourses,
      income: worthIncome, materials: worthMaterials, studio: worthStudio, cost: worthCost,
      net: worthIncome - worthCost, margin: worthIncome ? (worthIncome - worthCost) / worthIncome : 0,
      stock: { opening: st.opening, bought: st.bought, used: st.used, used_on_dresses: st.used_on_dresses, used_on_removed: st.used_on_removed, written_off: st.written_off, on_hand: st.on_hand },
    },
  });
};

// ================= EXPENSES (vendors, types, entries) =================
// Each vendor carries its unified spend = material purchases + general expenses.
// An invoice belongs to a vendor either because it was picked from the list, or
// because the shop was typed by hand and the name is that vendor's. Only counting
// the first left real spending sitting at zero on the vendor it belonged to.
const VENDOR_MATCH = "(pi.vendor_id = ? OR (pi.vendor_id IS NULL AND TRIM(pi.shop) = TRIM(?)))";
async function vendorPurchases(vendorId, name) {
  return (await db.prepare(`SELECT COALESCE(SUM(l.amount),0) s FROM purchase_lines l
    JOIN purchase_invoices pi ON pi.id = l.invoice_id WHERE ${VENDOR_MATCH}`).get(vendorId, name || '\u0000')).s;
}
// Typing a shop that is already a supplier links the invoice to it, so the books
// tidy themselves instead of drifting further apart with every invoice.
async function vendorIdForShop(shop) {
  const s = String(shop || '').trim();
  if (!s) return null;
  const v = await db.prepare('SELECT id FROM vendors WHERE TRIM(name) = ?').get(s);
  return v ? v.id : null;
}

/* The supplier register is part of purchases, but it has always been the
   owner's alone — a manager buys materials without running the suppliers — so
   it sits above Edit. What the studio spends with a supplier on its own costs
   is finance's, and is left out for anybody who cannot read finance. */
api['GET /api/vendors'] = async (req, res, user) => {
  if (!need(user, res, 'purchases', 'approve')) return;
  const costs = can(user, 'finance', 'view');
  const rows = await db.prepare('SELECT * FROM vendors ORDER BY name').all();
  for (const v of rows) {
    v.purchases_total = await vendorPurchases(v.id, v.name);
    v.expenses_total = costs ? (await db.prepare('SELECT COALESCE(SUM(amount),0) s FROM expenses WHERE vendor_id=?').get(v.id)).s : 0;
    v.total = v.purchases_total + v.expenses_total;
  }
  send(res, 200, rows);
};
// Full per-vendor report: every material invoice + every expense from that vendor, with totals.
api['GET /api/vendors/:id/report'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'purchases', 'approve')) return;
  const vendor = await db.prepare('SELECT * FROM vendors WHERE id=?').get(params.id);
  if (!vendor) return send(res, 404, { error: 'not found' });
  const purchases = await db.prepare(`SELECT pi.* FROM purchase_invoices pi WHERE ${VENDOR_MATCH}
    ORDER BY COALESCE(pi.invoice_date,pi.created_at) DESC, pi.id DESC`).all(vendor.id, vendor.name || '\u0000');
  for (const inv of purchases) {
    inv.lines = dressLabels(user, await db.prepare(`SELECT l.*, (SELECT customer_name FROM dresses WHERE id=l.dress_id) dress_name, si.name stock_item_name, si.variant stock_item_variant, si.unit FROM purchase_lines l LEFT JOIN stock_items si ON si.id=l.stock_item_id WHERE l.invoice_id=?`).all(inv.id));
    inv.total = inv.lines.reduce((a, x) => a + (x.amount || 0), 0);
  }
  // the studio's own costs with this supplier are finance's (see GET /api/vendors)
  const expenses = can(user, 'finance', 'view')
    ? await db.prepare('SELECT * FROM expenses WHERE vendor_id=? ORDER BY COALESCE(date,created_at) DESC, id DESC').all(params.id) : [];
  const pTotal = purchases.reduce((a, p) => a + p.total, 0);
  const eTotal = expenses.reduce((a, e) => a + (e.amount || 0), 0);
  send(res, 200, { vendor, purchases, expenses, totals: { purchases: pTotal, expenses: eTotal, grand: pTotal + eTotal } });
};
// Shops typed onto invoices that are not suppliers yet. They hold real spending
// that shows on no vendor, so the Suppliers screen offers them for adding.
api['GET /api/vendors/unlinked-shops'] = async (req, res, user) => {
  if (!need(user, res, 'purchases', 'approve')) return;
  send(res, 200, await db.prepare(`SELECT TRIM(pi.shop) shop, COALESCE(SUM(l.amount),0) total, COUNT(DISTINCT pi.id) invoices
    FROM purchase_invoices pi LEFT JOIN purchase_lines l ON l.invoice_id = pi.id
    WHERE pi.vendor_id IS NULL AND TRIM(COALESCE(pi.shop,'')) <> ''
      AND TRIM(pi.shop) NOT IN (SELECT TRIM(name) FROM vendors)
    GROUP BY TRIM(pi.shop) ORDER BY total DESC`).all());
};
/* The same shop typed two ways is two shops as far as the invoices know. This
   says they are one: every invoice still carrying the loose name joins the
   vendor, and its spending is on that vendor's report from then on. The typed
   name on the invoice is left as it was written — it is what the paper says. */
api['POST /api/vendors/link-shop'] = async (req, res, user) => {
  if (!need(user, res, 'purchases', 'full')) return;
  const b = await readBody(req);
  const shop = String(b.shop || '').trim();
  const vendorId = Number(b.vendor_id);
  if (!shop || !vendorId) return send(res, 400, { error: 'which shop, and which vendor?' });
  const v = await db.prepare('SELECT id,name FROM vendors WHERE id=?').get(vendorId);
  if (!v) return send(res, 404, { error: 'no such vendor' });
  const r = await db.prepare('UPDATE purchase_invoices SET vendor_id=? WHERE vendor_id IS NULL AND TRIM(shop)=?').run(vendorId, shop);
  send(res, 200, { ok: true, moved: Number(r.changes || 0), vendor: v.name });
};

api['POST /api/vendors'] = async (req, res, user) => {
  if (!need(user, res, 'purchases', 'full')) return;
  const b = await readBody(req);
  if (!b.name) return send(res, 400, { error: 'name required' });
  const r = await db.prepare('INSERT INTO vendors (name,phone,email,address,specialty,note) VALUES (?,?,?,?,?,?)')
    .run(b.name, b.phone || null, b.email || null, b.address || null, b.specialty || null, b.note || null);
  send(res, 200, { id: r.lastInsertRowid });
};
api['PUT /api/vendors/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'purchases', 'full')) return;
  const b = await readBody(req);
  const c = await db.prepare('SELECT * FROM vendors WHERE id=?').get(params.id);
  if (!c) return send(res, 404, { error: 'not found' });
  await db.prepare('UPDATE vendors SET name=?,phone=?,email=?,address=?,specialty=?,note=? WHERE id=?').run(
    b.name || c.name, b.phone ?? c.phone, b.email ?? c.email, b.address ?? c.address,
    b.specialty ?? c.specialty, b.note ?? c.note, params.id);
  send(res, 200, { ok: true });
};
api['DELETE /api/vendors/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'purchases', 'full')) return; await db.prepare('DELETE FROM vendors WHERE id=?').run(params.id); send(res, 200, { ok: true }); };

api['GET /api/expense-types'] = async (req, res, user) => { if (!need(user, res, 'finance', 'view')) return; send(res, 200, await db.prepare('SELECT * FROM expense_types ORDER BY name').all()); };
api['POST /api/expense-types'] = async (req, res, user) => {
  if (!need(user, res, 'finance', 'edit')) return;
  const b = await readBody(req);
  if (!b.name) return send(res, 400, { error: 'name required' });
  const r = await db.prepare('INSERT INTO expense_types (name) VALUES (?)').run(b.name);
  send(res, 200, { id: r.lastInsertRowid });
};
api['DELETE /api/expense-types/:id'] = async (req, res, user, url, params) => { if (!need(user, res, 'finance', 'full')) return; await db.prepare('DELETE FROM expense_types WHERE id=?').run(params.id); send(res, 200, { ok: true }); };

// ================= FLOATS (عهدة) =================
// Cash handed to somebody to keep at the studio and spend from. What she still
// holds is what was handed to her, less what she has given back, less what she
// has spent — so the figure is worked out from the movements and the spending
// marked against her, never stored and kept in step by hand.
async function floatFor(userId) {
  const row = async (sql, ...a) => Number(((await db.prepare(sql).get(...a)) || {}).t || 0);
  const handed = await row("SELECT SUM(amount) t FROM float_moves WHERE user_id=? AND kind='in'", userId);
  const back = await row("SELECT SUM(amount) t FROM float_moves WHERE user_id=? AND kind='out'", userId);
  const costs = await row('SELECT SUM(amount) t FROM expenses WHERE paid_by=?', userId);
  const invoices = await row(`SELECT SUM(l.amount) t FROM purchase_lines l
    JOIN purchase_invoices i ON i.id = l.invoice_id WHERE i.paid_by=?`, userId);
  const spent = costs + invoices;
  return { handed, back, costs, invoices, spent, balance: handed - back - spent };
}

/* Everyone currently holding a float, and everyone who could be given one */
api['GET /api/floats'] = async (req, res, user) => {
  if (!need(user, res, 'finance', 'view')) return;
  const staff = await db.prepare("SELECT id,name,role,job_title FROM users WHERE role IN ('staff','manager','admin') ORDER BY name").all();
  const held = await db.prepare('SELECT DISTINCT user_id FROM float_moves').all();
  const ids = new Set(held.map((r) => r.user_id));
  const rows = [];
  for (const s of staff) {
    if (!ids.has(s.id)) continue;
    rows.push({ ...s, ...(await floatFor(s.id)) });
  }
  rows.sort((a, b) => b.balance - a.balance);
  send(res, 200, { rows, staff });
};

/* One person's float: the cash movements and everything spent out of it, as one
   list in date order — which is how somebody checks a float against the money
   actually in the drawer. */
/* Whoever reads finance, or the person holding it. Somebody carrying the
   studio's cash should be able to see what she is carrying without having to ask. */
api['GET /api/floats/:id'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  if (!can(user, 'finance', 'view') && user.id !== Number(params.id)) return send(res, 403, { error: 'forbidden' });
  const id = Number(params.id);
  const who = await db.prepare('SELECT id,name,role,job_title FROM users WHERE id=?').get(id);
  if (!who) return send(res, 404, {});
  const moves = await db.prepare('SELECT * FROM float_moves WHERE user_id=? ORDER BY date DESC, id DESC').all(id);
  // a seamstress settling her float sees which dress, by number — never whose
  // it is (see dressLabels)
  const dressName = seesClients(user) ? 'd.customer_name' : "'Dress #' || d.id";
  const costs = await db.prepare(`SELECT e.*, (SELECT name FROM vendors WHERE id=e.vendor_id) vendor_name
    FROM expenses e WHERE e.paid_by=? ORDER BY e.date DESC, e.id DESC`).all(id);
  const invoices = await db.prepare(`SELECT i.*, (SELECT SUM(amount) FROM purchase_lines WHERE invoice_id=i.id) total,
    (SELECT name FROM vendors WHERE id=i.vendor_id) vendor_name,
    (SELECT GROUP_CONCAT(DISTINCT ${dressName}) FROM purchase_lines l
       JOIN dresses d ON d.id = l.dress_id WHERE l.invoice_id = i.id) dress_names
    FROM purchase_invoices i WHERE i.paid_by=? ORDER BY i.invoice_date DESC, i.id DESC`).all(id);
  const when = (d) => String(d || '').slice(0, 10);
  // which dress each of her costs went on (named as her dress list names it)
  const shareOf = {};
  if (costs.length) {
    const sh = await db.prepare(`SELECT s.expense_id, s.dress_id, s.amount, d.customer_name, d.delivery_date FROM expense_dresses s
      JOIN expenses e ON e.id=s.expense_id LEFT JOIN dresses d ON d.id=s.dress_id WHERE e.paid_by=? ORDER BY s.id`).all(id);
    for (const x of sh) (shareOf[x.expense_id] = shareOf[x.expense_id] || []).push({ dress_id: x.dress_id, amount: x.amount, label: dressTag(user, { id: x.dress_id, customer_name: x.customer_name, delivery_date: x.delivery_date }) });
  }
  const entries = [
    ...moves.map((m) => ({ kind: m.kind === 'out' ? 'back' : 'handed', id: m.id, amount: m.amount, date: when(m.date || m.created_at), note: m.note })),
    ...costs.map((e) => ({ kind: 'cost', id: e.id, amount: e.amount, date: when(e.date || e.created_at),
      note: [e.type, e.vendor_name, e.note].filter(Boolean).join(' · '), image: e.image,
      dresses: shareOf[e.id] || [],
      // hers to take back only while it is still the day she wrote it down
      mine: e.recorded_by === id && e.paid_by === id,
      can_remove: e.recorded_by === id && e.paid_by === id
        && String(e.created_at || '').slice(0, 10) === new Date().toISOString().slice(0, 10) })),
    // which dress the materials went on is the thing somebody checking a float
    // actually wants to read, so it leads the line
    ...invoices.map((i) => ({ kind: 'invoice', id: i.id, amount: i.total || 0, date: when(i.invoice_date || i.created_at), image: i.image,
      note: [i.dress_names ? '👗 ' + i.dress_names : null, i.vendor_name || i.shop, i.note].filter(Boolean).join(' · ') })),
  ].sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id);
  // The two lists below are for settling a float. Anyone signed in, a
  // visitor who just signed up included, may ask for her own page, so they go
  // only to someone who has really been handed cash (or keeps the books).
  const holds = can(user, 'finance', 'view') || moves.length > 0;
  // the headings a cost can be filed under, so she can settle hers without
  // being able to read or change the list itself
  const types = holds ? (await db.prepare('SELECT name FROM expense_types ORDER BY name').all()).map((t) => t.name) : [];
  // and the suppliers the studio deals with, so she can name the shop she
  // bought from instead of writing it out — names only, nothing of what the
  // studio spends with them
  const vendors = holds ? await db.prepare('SELECT id,name FROM vendors ORDER BY name').all() : [];
  send(res, 200, { user: who, ...(await floatFor(id)), entries, types, vendors, can_spend: user.id === id });
};

/* The woman holding the float settles it herself: what she bought, what it
   cost, and a photo of the invoice. It is filed as a studio cost against HER
   float — paid_by is always the person signed in and never anything the form
   sends, so nobody can spend out of somebody else's cash. The owner is told as
   soon as it is written down. */
api['POST /api/floats/spend'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  const f = await floatFor(user.id);
  if (!f.handed) return send(res, 403, { error: 'You are not holding any of the studio\'s cash' });
  const b = await readBody(req);
  const amount = Number(b.amount) || 0;
  if (!(amount > 0)) return send(res, 400, { error: 'How much did it cost?' });
  const type = String(b.type || '').trim().slice(0, 60);
  if (!type) return send(res, 400, { error: 'What was it for?' });
  const img = await maybeImage(b.image);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || '')) ? b.date : studioNow().date;
  // a supplier she names has to be one the studio already deals with; a shop
  // that is not on the list is written in the note and stays the owner's to add
  let vendorId = null;
  if (b.vendor_id) {
    const v = await db.prepare('SELECT id FROM vendors WHERE id=?').get(b.vendor_id);
    if (!v) return send(res, 400, { error: 'That supplier is not on the studio\'s list' });
    vendorId = v.id;
  }
  // which dress it was for, if any: she names dresses she can see in the book
  const asked = sharesAsked(b, amount);
  let shares = null;
  if (asked) {
    if (asked.length && !can(user, 'dresses', 'view')) return send(res, 403, { error: 'Putting a cost on a dress needs the Dresses app' });
    if (asked.length && isWage({ type })) return send(res, 400, { error: WAGE_ON_DRESS });
    const c = await cleanShares(asked, amount);
    if (c.error) return send(res, 400, { error: c.error });
    shares = c.shares;
  }
  const r = await db.transaction(async (tx) => {
    const ins = await tx.prepare('INSERT INTO expenses (vendor_id,type,amount,date,note,image,paid_by,recorded_by) VALUES (?,?,?,?,?,?,?,?)')
      .run(vendorId, type, amount, date, b.note || null, img, user.id, user.id);
    if (shares) await writeShares(tx, ins.lastInsertRowid, shares, user.id);
    return ins;
  });
  const after = await floatFor(user.id);
  await notifyRoles('admin', {
    type: 'float',
    title: `${user.name} spent ${money0(amount)} out of her float`,
    body: `${type}${vendorId ? ' · ' + ((await db.prepare('SELECT name FROM vendors WHERE id=?').get(vendorId)) || {}).name : ''}${b.note ? ' · ' + b.note : ''} · ${date}${img ? ' · invoice attached' : ' · no invoice'} · ${money0(after.balance)} left in her hand`,
    link_page: 'floatcost', link_id: r.lastInsertRowid, actor_name: user.name,
  }, user.id);
  send(res, 200, { id: r.lastInsertRowid, balance: after.balance });
};
/* A wrong figure typed a minute ago is hers to take back; anything older is the
   owner's to sort out, so a record cannot quietly lose a day's spending. */
api['DELETE /api/floats/spend/:id'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  const e = await db.prepare('SELECT * FROM expenses WHERE id=?').get(params.id);
  if (!e) return send(res, 404, { error: 'not found' });
  if (e.paid_by !== user.id || e.recorded_by !== user.id) return send(res, 403, { error: 'forbidden' });
  if (String(e.created_at || '').slice(0, 10) !== new Date().toISOString().slice(0, 10)) {
    return send(res, 400, { error: 'This was written down before today — ask Dalia to take it off.' });
  }
  await db.prepare('DELETE FROM expense_dresses WHERE expense_id=?').run(params.id);
  await db.prepare('DELETE FROM expenses WHERE id=?').run(params.id);
  send(res, 200, { ok: true, balance: (await floatFor(user.id)).balance });
};
api['POST /api/floats'] = async (req, res, user) => {
  if (!need(user, res, 'finance', 'edit')) return;
  const b = await readBody(req);
  const uid = Number(b.user_id);
  const amount = Number(b.amount);
  if (!uid || !(amount > 0)) return send(res, 400, { error: 'who and how much are both needed' });
  const kind = b.kind === 'out' ? 'out' : 'in';
  const who = await db.prepare("SELECT id,name,role FROM users WHERE id=?").get(uid);
  if (!who || !['staff', 'manager', 'admin'].includes(who.role)) return send(res, 400, { error: 'a float is held by somebody who works here' });
  const r = await db.prepare('INSERT INTO float_moves (user_id,kind,amount,date,note,created_by) VALUES (?,?,?,?,?,?)')
    .run(uid, kind, amount, b.date || null, b.note || null, user.id);
  // She should know what she is holding without having to be told
  await notify(uid, kind === 'in'
    ? { type: 'float', title: `You were given ${money0(amount)} to hold`, body: b.note || 'Cash float for studio spending', actor_name: user.name }
    : { type: 'float', title: `${money0(amount)} of your float was taken back`, body: b.note || '', actor_name: user.name });
  send(res, 200, { id: r.lastInsertRowid });
};

api['PUT /api/floats/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'finance', 'edit')) return;
  const b = await readBody(req);
  const c = await db.prepare('SELECT * FROM float_moves WHERE id=?').get(params.id);
  if (!c) return send(res, 404, {});
  const amount = b.amount != null ? Number(b.amount) : c.amount;
  if (!(amount > 0)) return send(res, 400, { error: 'how much?' });
  await db.prepare('UPDATE float_moves SET amount=?, date=?, note=?, kind=? WHERE id=?')
    .run(amount, b.date ?? c.date, b.note ?? c.note, b.kind === 'out' ? 'out' : (b.kind === 'in' ? 'in' : c.kind), params.id);
  send(res, 200, { ok: true });
};

api['DELETE /api/floats/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'finance', 'full')) return;
  await db.prepare('DELETE FROM float_moves WHERE id=?').run(params.id);
  send(res, 200, { ok: true });
};

api['GET /api/expenses'] = async (req, res, user) => {
  if (!need(user, res, 'finance', 'view')) return;
  const rows = await db.prepare(`SELECT e.*, (SELECT name FROM vendors WHERE id=e.vendor_id) vendor_name,
    (SELECT name FROM users WHERE id=e.paid_by) paid_by_name FROM expenses e ORDER BY date DESC, e.id DESC`).all();
  // which dresses each cost is on, and how much of it that is, so the form can
  // show and change it and "＋ Add" on a dress can offer what is left
  const shareRows = await db.prepare('SELECT expense_id, dress_id, amount FROM expense_dresses ORDER BY id').all();
  const sharesOf = {};
  for (const s of shareRows) (sharesOf[s.expense_id] = sharesOf[s.expense_id] || []).push({ dress_id: s.dress_id, amount: s.amount });
  for (const r of rows) {
    r.dress_shares = sharesOf[r.id] || [];
    r.dress_assigned = cents(r.dress_shares.reduce((a, s) => a + (Number(s.amount) || 0), 0));
  }
  if (can(user, 'payroll', 'view')) return send(res, 200, rows);
  // Each wage is a cost here, named after the person it paid. Whoever may not
  // see others' salaries gets one 'Salaries' line per date instead (each is
  // dated to its month), so the totals still add up but no one's pay is shown.
  const out = [], wages = {};
  for (const r of rows) {
    if (!r.salary_payment_id) { out.push(r); continue; }
    const w = wages[r.date];
    if (w) { w.amount += Number(r.amount) || 0; continue; }
    const line = { id: null, type: r.type, amount: Number(r.amount) || 0, date: r.date, created_at: r.created_at, note: 'Salaries', vendor_id: null, vendor_name: null, paid_by: null, paid_by_name: null, image: null, salaries_total: true, dress_shares: [], dress_assigned: 0 };
    wages[r.date] = line; out.push(line);
  }
  send(res, 200, out);
};
api['POST /api/expenses'] = async (req, res, user) => {
  if (!need(user, res, 'finance', 'edit')) return;
  const b = await readBody(req);
  if (!b.amount) return send(res, 400, { error: 'amount required' });
  // optionally for a dress (the whole amount) or split over several
  const asked = sharesAsked(b, Number(b.amount));
  let shares = null;
  if (asked) {
    if (asked.length && isWage({ type: b.type })) return send(res, 400, { error: WAGE_ON_DRESS });
    const c = await cleanShares(asked, Number(b.amount));
    if (c.error) return send(res, 400, { error: c.error });
    shares = c.shares;
  }
  const img = await maybeImage(b.image);
  const id = await db.transaction(async (tx) => {
    const r = await tx.prepare('INSERT INTO expenses (vendor_id,type,amount,date,note,image,paid_by) VALUES (?,?,?,?,?,?,?)').run(b.vendor_id || null, b.type || null, b.amount, b.date || null, b.note || null, img, b.paid_by || null);
    if (shares) await writeShares(tx, r.lastInsertRowid, shares, user.id);
    return r.lastInsertRowid;
  });
  send(res, 200, { id });
};
/* Putting a cost right — a figure typed wrong, the wrong heading, the wrong
   float. A wage's cost is not editable here: it is the wage, and it changes on
   the salary record or not at all. */
api['PUT /api/expenses/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'finance', 'edit')) return;
  const cur = await db.prepare('SELECT * FROM expenses WHERE id=?').get(params.id);
  if (!cur) return send(res, 404, { error: 'not found' });
  if (cur.salary_payment_id) return send(res, 400, { error: 'This is a salary that was sent. Change it on the staff member\'s salary record.' });
  const b = await readBody(req);
  const img = (b.image && String(b.image).startsWith('data:')) ? await maybeImage(b.image) : (b.image ?? cur.image);
  const amount = b.amount === undefined || b.amount === null || b.amount === '' ? cur.amount : Number(b.amount);
  if (!(amount > 0)) return send(res, 400, { error: 'amount required' });
  // The dress shares may come with the edit (set together, so a smaller
  // amount and smaller shares can be saved in one go). Otherwise the ones
  // already there stay, and the cost may not drop below what they add up to:
  // a dress would be charged for money that was never spent.
  let shares = null;
  // renamed to the Salaries heading, it becomes a wage and may sit on no dress
  const wage = isWage({ type: b.type === undefined ? cur.type : b.type });
  if (Array.isArray(b.shares)) {
    if (wage && b.shares.length) return send(res, 400, { error: WAGE_ON_DRESS });
    const c = await cleanShares(b.shares, amount);
    if (c.error) return send(res, 400, { error: c.error });
    shares = c.shares;
  } else {
    const onDresses = cents((await db.prepare('SELECT COALESCE(SUM(amount),0) t FROM expense_dresses WHERE expense_id=?').get(cur.id)).t);
    if (wage && onDresses > 0) return send(res, 400, { error: 'This cost is on dresses, and a salary never is — take it off the dresses first, then call it Salaries.' });
    if (amount < onDresses - 0.001) return send(res, 400, { error: `${money0(onDresses)} of this cost is on dresses — lower their shares first, then the amount.` });
  }
  await db.transaction(async (tx) => {
    await tx.prepare('UPDATE expenses SET vendor_id=?, type=?, amount=?, date=?, note=?, image=?, paid_by=? WHERE id=?')
      .run(b.vendor_id === undefined ? cur.vendor_id : (b.vendor_id || null),
        b.type === undefined ? cur.type : (b.type || null), amount,
        b.date === undefined ? cur.date : (b.date || null),
        b.note === undefined ? cur.note : (b.note || null), img,
        b.paid_by === undefined ? cur.paid_by : (b.paid_by || null), params.id);
    if (shares) await writeShares(tx, cur.id, shares, user.id);
  });
  send(res, 200, { ok: true });
};
api['DELETE /api/expenses/:id'] = async (req, res, user, url, params) => {
  if (!need(user, res, 'finance', 'full')) return;
  // a wage's cost is the wage: taking it off here alone would leave the salary
  // record saying it was paid and the books saying it never cost anything
  const e = await db.prepare('SELECT salary_payment_id FROM expenses WHERE id=?').get(params.id);
  if (e && e.salary_payment_id) return send(res, 400, { error: 'This is a salary that was sent. Remove it from the staff member\'s salary record and it comes off here too.' });
  // its shares on dresses go with it: the dresses no longer carry that cost
  await db.prepare('DELETE FROM expense_dresses WHERE expense_id=?').run(params.id);
  await db.prepare('DELETE FROM expenses WHERE id=?').run(params.id);
  send(res, 200, { ok: true });
};

// ================= NOTIFICATIONS =================
// Raw file upload — the body IS the file, so an HD video does not have to be
// base64'd into JSON (which adds a third to its size) before it can be sent.
const UPLOAD_MAX = 400 * 1024 * 1024;
const { EXT_OK } = store;
async function receiveUpload(req, res, user) {
  if (!requireAuth(user, res)) return;
  const url = new URL(req.url, 'http://x');
  const ext = EXT_OK[String(url.searchParams.get('ext') || '').toLowerCase().replace('.', '')];
  if (!ext) return send(res, 400, { error: 'Unsupported file type' });
  // The studio's own people post the course videos and the dress photos and
  // need the big limit: whoever puts media on the course pages (classroom View;
  // staff have always uploaded videos), works on the dresses (Edit) or writes
  // the feed. Everyone else — students, clients, visitors writing to customer
  // service — sends photos: 25 MB each and 60 an hour is plenty, and stops
  // anyone who signs up from filling the disk.
  const team = can(user, 'classroom', 'view') || can(user, 'dresses', 'edit') || can(user, 'feed', 'edit');
  const max = team ? UPLOAD_MAX : 25 * 1024 * 1024;
  const label = team ? '400 MB' : '25 MB';
  if (!team) {
    const k = 'upload:user:' + user.id;
    if (await throttled(k, 60, 60)) return send(res, 429, { error: 'Too many files in an hour. Try again later.' });
    await throttleHit(k, 60);
  }
  if (Number(req.headers['content-length'] || 0) > max) { req.resume(); return send(res, 413, { error: `File is too large (${label} max)` }); }
  // Watch the size as it arrives rather than after: a body over the limit
  // should be cut off, not stored and then rejected.
  let size = 0, tooBig = false;
  req.on('data', (c) => { size += c.length; if (size > max && !tooBig) { tooBig = true; req.destroy(); } });
  try {
    const ref = await store.saveStream(req, ext);
    if (tooBig) { await store.remove(ref); return send(res, 413, { error: `File is too large (${label} max)` }); }
    send(res, 200, { file: ref, size });
  } catch (e) {
    if (tooBig) return send(res, 413, { error: `File is too large (${label} max)` });
    send(res, 500, { error: 'Could not save the file' });
  }
}
// ---- Client invitations ----
function appOrigin(req) {
  const host = req.headers.host || '';
  // behind Railway the proxy tells us; locally there is no header and no TLS
  const fwd = (req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = fwd || (/^(localhost|127\.|\[::1\])/.test(host) ? 'http' : 'https');
  return `${proto}://${host}`;
}
async function makeInvite(userId) {
  const token = crypto.randomBytes(24).toString('hex');
  const expires = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  await db.prepare('UPDATE users SET invite_token=?,invite_expires=? WHERE id=?').run(token, expires, userId);
  return token;
}

// A fresh invite link for someone the studio added, to send her on WhatsApp or
// by email. Opening it lets her choose a password, so it is only ever made for
// accounts the caller is allowed to manage, and never for an admin.
api['POST /api/users/:id/invite-link'] = async (req, res, user, url, params) => {
  const target = await db.prepare('SELECT id,name,email,phone,role,active,invited,rights FROM users WHERE id=?').get(params.id);
  if (!target || !target.active) return send(res, 404, { error: 'not found' });
  if (target.role === 'admin') return send(res, 403, { error: 'forbidden' });
  // the link sets her password, so only someone who may manage her kind of account makes one
  if (!canManageRole(user, target.role)) return send(res, 403, { error: 'forbidden' });
  // ...and who holds at least every right she was given (outranks)
  if (outranks(target, user)) return send(res, 403, { error: 'This account has more rights than you. Ask the owner.' });
  if (!target.email) return send(res, 400, { error: 'Add an email for this person first — she signs in with it.' });
  if (!target.invited) return send(res, 409, { error: 'She has already chosen her password. To change it, use Reset password.' });
  const link = `${appOrigin(req)}/?invite=${await makeInvite(target.id)}`;
  send(res, 200, { link, name: target.name, phone: target.phone, email: target.email });
};

// Give the client of a dress her own way in: link (or create) her account and mint a link.
api['POST /api/dresses/:id/invite-client'] = async (req, res, user, url, params) => {
  // The front desk's job: it takes her email and puts her name on an account,
  // so it needs the clients flag as well as Dresses Edit (admin + manager today).
  if (!needDressDesk(user, res)) return;
  const b = await readBody(req);
  const email = String(b.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) return send(res, 400, { error: 'Enter a valid email' });
  const dress = await db.prepare('SELECT * FROM dresses WHERE id=?').get(params.id);
  if (!dress) return send(res, 404, { error: 'Dress not found' });

  let client = await db.prepare('SELECT * FROM users WHERE lower(email)=?').get(email);
  // Every check comes before anything is written, so a refused call leaves
  // no new account and no changed role behind.
  if (client && !['customer', 'visitor'].includes(client.role)) {
    // A link sets a new password for whoever owns the email. Handing one out for a
    // student's, an employee's or the admin's email would hand over that account.
    return send(res, 409, { error: 'This email belongs to a studio account that is not a client. Use the client\'s own email.' });
  }
  // Moving a dress that already has a client to someone else hands that person
  // its price, payments and thread: Approve, the same rule as PUT /api/dresses.
  // Inviting its own client, or a first client for the dress, stays the desk's.
  if (dress.customer_user_id && (!client || client.id !== dress.customer_user_id)
      && !need(user, res, 'dresses', 'approve')) return;
  // Anyone can sign up with an address she only typed. Until an account has
  // shown the email is hers (an invite link or a code mailed to it), the
  // dress is not handed to it: whoever made it may not be the client.
  if (client && !client.invited && !client.email_verified) {
    return send(res, 409, { error: 'An account with this email was made on the website, but it has not yet shown the email is hers. Ask the client to sign in once with a code sent to her email, then link the dress again.' });
  }
  if (!client) {
    const id = (await db.prepare('INSERT INTO users (name,email,password_hash,role,invited) VALUES (?,?,?,?,1)')
      .run(b.name || dress.customer_name, email, hashPassword(crypto.randomBytes(9).toString('hex')), 'customer')).lastInsertRowid;
    client = await db.prepare('SELECT * FROM users WHERE id=?').get(id);
  } else if (client.role === 'visitor') {
    // she is a client now, starting from the client's preset: extras given to
    // her as a visitor do not follow her, as with any other change of role
    await db.prepare("UPDATE users SET role='customer', rights=NULL WHERE id=?").run(client.id);
    if (client.rights) await db.prepare('INSERT INTO rights_log (user_id,changed_by,old_rights,new_rights) VALUES (?,?,?,NULL)').run(client.id, user.id, client.rights);
  }
  await db.prepare('UPDATE dresses SET customer_user_id=? WHERE id=?').run(client.id, dress.id);
  // She already signs in with her own password and has shown the email is
  // hers: the dress is simply hers now, and no link that could replace that
  // password is made.
  if (!client.invited) return send(res, 200, { link: null, emailed: false, has_account: true, client: { id: client.id, name: client.name, email } });

  const token = await makeInvite(client.id);
  const link = `${appOrigin(req)}/?invite=${token}`;
  let emailed = false, mailError = null;
  const gUser = process.env.GMAIL_USER, gPass = process.env.GMAIL_APP_PASSWORD;
  if (gUser && gPass) {
    try {
      await sendMail({ user: gUser, pass: gPass, to: email, subject: 'Dalia Bassel — your dress',
        text: `Dear ${client.name},\n\nYou can now follow your dress with us — the fittings, the photos and every update.\n\nOpen this link and choose a password:\n${link}\n\nThe link works for 14 days.\n\nDalia Bassel Couture` });
      emailed = true;
    } catch (e) { mailError = e.message; }
  }
  send(res, 200, { link, emailed, mail_error: mailError, client: { id: client.id, name: client.name, email } });
};

// She opens the link, picks a password, and is in. No auth needed — the token is the proof.
api['POST /api/invite/accept'] = async (req, res) => {
  const b = await readBody(req);
  const token = String(b.token || '').trim();
  const password = String(b.password || '');
  if (!token) return send(res, 400, { error: 'This link is not valid' });
  if (password.length < 8) return send(res, 400, { error: 'Choose a password of at least 8 characters' });
  const u = await db.prepare('SELECT * FROM users WHERE invite_token=?').get(token);
  if (!u || !u.active) return send(res, 400, { error: 'This link is not valid any more' });
  if (u.invite_expires && new Date(u.invite_expires) < new Date()) return send(res, 400, { error: 'This link has expired — ask the studio for a new one' });
  // the link reached her at that address, so the email is proven hers
  await db.prepare('UPDATE users SET password_hash=?,invited=0,email_verified=1,invite_token=NULL,invite_expires=NULL WHERE id=?').run(hashPassword(password), u.id);
  await endSessions(u.id); // a new password: any older sign-in ends here
  const cookie = await startSession(req, u.id);
  await markLogin(u.id);
  send(res, 200, { ok: true }, { 'Set-Cookie': cookie });
};
// Who is this link for? Shown on the set-a-password screen.
api['GET /api/invite/:token'] = async (req, res, user, url, params) => {
  const u = await db.prepare('SELECT name,email,role,invite_expires,active FROM users WHERE invite_token=?').get(params.token);
  if (!u || !u.active) return send(res, 404, { error: 'This link is not valid any more' });
  if (u.invite_expires && new Date(u.invite_expires) < new Date()) return send(res, 410, { error: 'This link has expired' });
  send(res, 200, { name: u.name, email: u.email, role: u.role });
};

// What is on offer — the only thing a visitor may read about the academy.
// Any signed-in person (access.js), as before.
api['GET /api/public/rounds'] = async (req, res, user) => {
  send(res, 200, await db.prepare("SELECT id,name,start_date,kind FROM rounds WHERE active=1 ORDER BY id DESC").all());
};

// ================= CUSTOMER SERVICE CHAT =================
const CHAT_TOPICS = ['dress', 'course', 'general'];
const topicWord = { dress: 'a dress', course: 'the courses', general: 'the studio' };
// The studio side of customer service: messages View reads every thread (the
// inbox); answering as the studio takes Edit. With only Own she has her own
// threads, as a student, a client or a visitor always had.
const readsAllChats = (u) => can(u, 'messages', 'view');
const answersChats = (u) => can(u, 'messages', 'edit');

// Who wrote in is kept from whoever may not know her (see stripClient): a
// client or a visitor without the clients flag, a student without academy
// View. Colleagues asking for help stay named.
function chatOwnerHidden(viewer, ownerRole) {
  if (seesClients(viewer)) return false;
  if (ownerRole === 'trainee') return !can(viewer, 'academy', 'view');
  return ownerRole === 'customer' || ownerRole === 'visitor';
}
const chatOwnerLabel = (ownerRole) => (ownerRole === 'trainee' ? 'Student' : 'Client');
// Takes the name and the account off a thread (and off her own lines in it).
function hideChatOwner(t, messages) {
  const owner = t.user_id;
  t.user_name = chatOwnerLabel(t.user_role); t.user_id = null;
  for (const m of messages || []) {
    if (m.user_id === owner && !m.from_studio) { m.author_name = t.user_name; m.user_id = null; }
  }
}

async function threadRow(t) {
  const last = await db.prepare('SELECT body,from_studio,created_at FROM chat_messages WHERE thread_id=? ORDER BY id DESC LIMIT 1').get(t.id);
  let brief = null; try { brief = t.brief ? JSON.parse(t.brief) : null; } catch (e) {}
  return { ...t, brief, brief_line: briefLine(brief),
    last_body: last ? last.body : null, last_from_studio: last ? last.from_studio : 0 };
}

// Tell the studio side about a new enquiry or a client's message: everyone who
// reads the inbox. Her name goes only to those who may know who she is.
async function notifyChatTeam(author, o, exceptId) {
  try {
    const rows = await db.prepare('SELECT id,role,rights FROM users WHERE active=1').all();
    for (const u of rows) {
      if (u.id === exceptId || !readsAllChats(u)) continue;
      const name = chatOwnerHidden(u, author.role) ? chatOwnerLabel(author.role) : author.name;
      await notify(u.id, { ...o, title: o.title(name), actor_name: name });
    }
  } catch (e) { /* never let a notification failure break the message */ }
}

// The inbox reads every thread; anyone else sees only their own.
api['GET /api/chats'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  if (readsAllChats(user)) {
    const rows = await db.prepare(`SELECT t.*, u.name user_name, u.role user_role,
        (SELECT COUNT(*) FROM chat_messages m WHERE m.thread_id=t.id AND m.from_studio=0 AND m.seen_by_studio=0) unread
      FROM chat_threads t JOIN users u ON u.id=t.user_id ORDER BY t.last_at DESC`).all();
    // threadRow reads the last message, so each one is a promise: wait for all
    // of them, or every thread goes out as an empty {}.
    const threads = await Promise.all(rows.map(threadRow));
    for (const t of threads) if (chatOwnerHidden(user, t.user_role)) hideChatOwner(t);
    return send(res, 200, { threads, studio: true });
  }
  const rows = await db.prepare(`SELECT t.*,
      (SELECT COUNT(*) FROM chat_messages m WHERE m.thread_id=t.id AND m.from_studio=1 AND m.seen_by_user=0) unread
    FROM chat_threads t WHERE t.user_id=? ORDER BY t.last_at DESC`).all(user.id);
  send(res, 200, { threads: await Promise.all(rows.map(threadRow)), studio: false });
};

// Start an enquiry. The first message goes with it.
// A one-line read of a dress brief, for the inbox and the notification
function briefLine(brief) {
  if (!brief) return '';
  if (brief.kind === 'course') {
    return [
      brief.round_name || 'Round not decided',
      { onsite: 'in the studio', online: 'online', either: 'either way' }[brief.mode],
      brief.start_from ? `from ${brief.start_from}` : null,
    ].filter(Boolean).join(' · ');
  }
  const bits = [
    { bridal: 'Bridal gown', evening: 'Evening gown' }[brief.garment],
    { first: 'first look', second: 'second look', both: 'both looks' }[brief.look],
    brief.event_date,
    { openair: 'open air', indoor: 'indoor venue' }[brief.venue],
    { day: 'daytime', night: 'evening' }[brief.daytime],
    brief.visit_date ? `wants ${brief.visit_date}${brief.visit_time ? ' ' + brief.visit_time : ''}` : null,
  ].filter(Boolean);
  return bits.join(' · ');
}
api['POST /api/chats'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  const b = await readBody(req);
  const topic = CHAT_TOPICS.includes(b.topic) ? b.topic : 'general';
  const body = (b.body || '').trim();
  const brief = b.brief && typeof b.brief === 'object' ? b.brief : null;
  if (!body && !brief) return send(res, 400, { error: 'Write your message first' });
  const media = (b.media || []).filter((m) => m && m.file).slice(0, 12);
  const tid = (await db.prepare('INSERT INTO chat_threads (user_id,topic,subject,brief) VALUES (?,?,?,?)')
    .run(user.id, topic, b.subject || null, brief ? JSON.stringify(brief) : null)).lastInsertRowid;
  await db.prepare('INSERT INTO chat_messages (thread_id,user_id,from_studio,body,image,media,seen_by_user) VALUES (?,?,0,?,?,?,1)')
    .run(tid, user.id, body || null, await maybeImage(b.image), media.length ? JSON.stringify(media) : null);
  const line = briefLine(brief);
  await notifyChatTeam(user, {
    type: 'chat', title: (name) => `${name} asks about ${topicWord[topic]}`,
    body: (line || body).slice(0, 90), link_page: 'chats', link_id: tid,
  }, user.id);
  send(res, 200, { id: tid });
};

// The conversation. Opening it marks the other side's messages as seen.
api['GET /api/chats/:id'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  const t = await db.prepare('SELECT t.*,u.name user_name,u.role user_role FROM chat_threads t JOIN users u ON u.id=t.user_id WHERE t.id=?').get(params.id);
  if (!t) return send(res, 404, { error: 'not found' });
  const studio = readsAllChats(user);
  if (!studio && t.user_id !== user.id) return send(res, 403, { error: 'forbidden' });
  if (studio) await db.prepare('UPDATE chat_messages SET seen_by_studio=1 WHERE thread_id=? AND from_studio=0').run(t.id);
  else await db.prepare('UPDATE chat_messages SET seen_by_user=1 WHERE thread_id=? AND from_studio=1').run(t.id);
  const messages = await db.prepare(`SELECT m.*, u.name author_name FROM chat_messages m JOIN users u ON u.id=m.user_id
    WHERE m.thread_id=? ORDER BY m.id`).all(t.id);
  messages.forEach((m) => { try { m.media = m.media ? JSON.parse(m.media) : []; } catch (e) { m.media = []; } });
  try { t.brief = t.brief ? JSON.parse(t.brief) : null; } catch (e) { t.brief = null; }
  if (studio && chatOwnerHidden(user, t.user_role)) hideChatOwner(t, messages);
  send(res, 200, { thread: t, messages, studio });
};

api['POST /api/chats/:id/messages'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  const t = await db.prepare('SELECT * FROM chat_threads WHERE id=?').get(params.id);
  if (!t) return send(res, 404, { error: 'not found' });
  // Answering as the studio takes messages Edit; anyone else writes only in
  // her own thread, as herself.
  const studio = answersChats(user);
  if (!studio && t.user_id !== user.id) return send(res, 403, { error: 'forbidden' });
  const b = await readBody(req);
  const body = (b.body || '').trim();
  const img = await maybeImage(b.image);
  if (!body && !img && !(b.media || []).length) return send(res, 400, { error: 'Write a message first' });
  const media = (b.media || []).filter((m) => m && m.file).slice(0, 12);
  await db.prepare('INSERT INTO chat_messages (thread_id,user_id,from_studio,body,image,media,seen_by_studio,seen_by_user) VALUES (?,?,?,?,?,?,?,?)')
    .run(t.id, user.id, studio ? 1 : 0, body || null, img, media.length ? JSON.stringify(media) : null, studio ? 1 : 0, studio ? 0 : 1);
  await db.prepare("UPDATE chat_threads SET last_at=datetime('now'), status='open' WHERE id=?").run(t.id);
  if (studio) {
    await notify(t.user_id, { type: 'chat', title: `Dalia Bassel replied`, body: (body || 'Sent a photo').slice(0, 90), link_page: 'help', link_id: t.id, actor_name: user.name });
  } else {
    await notifyChatTeam(user, {
      type: 'chat', title: (name) => `${name} · ${topicWord[t.topic]}`, body: (body || 'Sent a photo').slice(0, 90),
      link_page: 'chats', link_id: t.id,
    }, user.id);
  }
  send(res, 200, { ok: true });
};

// Marking a thread handled (or open again) is the studio's side: messages Edit,
// checked by the gate in access.js.
api['PUT /api/chats/:id'] = async (req, res, user, url, params) => {
  const b = await readBody(req);
  await db.prepare('UPDATE chat_threads SET status=? WHERE id=?').run(b.status === 'closed' ? 'closed' : 'open', params.id);
  send(res, 200, { ok: true });
};

api['GET /api/notifications'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  const items = await db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 80').all(user.id);
  const unread = (await db.prepare('SELECT COUNT(*) c FROM notifications WHERE user_id=? AND is_read=0').get(user.id)).c;
  send(res, 200, { items, unread });
};
// lightweight badge poll
api['GET /api/notifications/count'] = async (req, res, user) => {
  if (!user) return send(res, 200, { unread: 0 });
  send(res, 200, { unread: (await db.prepare('SELECT COUNT(*) c FROM notifications WHERE user_id=? AND is_read=0').get(user.id)).c });
};
api['POST /api/notifications/read-all'] = async (req, res, user) => {
  if (!requireAuth(user, res)) return;
  await db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=? AND is_read=0').run(user.id);
  send(res, 200, { ok: true });
};
api['POST /api/notifications/:id/read'] = async (req, res, user, url, params) => {
  if (!requireAuth(user, res)) return;
  await db.prepare('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?').run(params.id, user.id);
  send(res, 200, { ok: true });
};

// ================= DRESS UPDATE THREAD (two-way notes/photos) =================
function dressAccessible(user, d) {
  if (!d) return false;
  if (can(user, 'dresses', 'view')) return true; // the studio: any dress
  return can(user, 'dresses', 'own') && d.customer_user_id === user.id; // clients: only their own dress
}
api['GET /api/dresses/:id/updates'] = async (req, res, user, url, params) => {
  const d = await db.prepare('SELECT * FROM dresses WHERE id=?').get(params.id);
  if (!dressAccessible(user, d)) return send(res, 403, { error: 'forbidden' });
  // opening the thread clears the red dot for this viewer
  await db.prepare("UPDATE notifications SET is_read=1 WHERE user_id=? AND is_read=0 AND link_page='dress' AND link_id=?").run(user.id, Number(params.id));
  const rows = await db.prepare('SELECT * FROM dress_updates WHERE dress_id=? ORDER BY id').all(params.id);
  // The workroom works from her notes and photos but never learns who she is
  // (see stripClient): her lines come through as "Client", without her account.
  // She herself is not the workroom: on her own dress she sees her own name.
  const herOwn = d.customer_user_id && d.customer_user_id === user.id;
  if (!seesClients(user) && !herOwn) {
    for (const u of rows) {
      if (u.author_role === 'customer' || (d.customer_user_id && u.author_id === d.customer_user_id)) {
        u.author_name = 'Client'; u.author_id = null;
      }
    }
  }
  send(res, 200, rows);
};
api['POST /api/dresses/:id/updates'] = async (req, res, user, url, params) => {
  const d = await db.prepare('SELECT * FROM dresses WHERE id=?').get(params.id);
  if (!dressAccessible(user, d)) return send(res, 403, { error: 'forbidden' });
  // Own: she writes to the studio about her dress. On the studio side, writing
  // to a client takes Edit (reading the thread is only View).
  const fromClient = !can(user, 'dresses', 'view');
  // the whole studio side (View and up) may write to the client, as staff always could
  if (!fromClient && !need(user, res, 'dresses', 'view')) return;
  const b = await readBody(req);
  const img = await maybeImage(b.image);
  if (!b.body && !img) return send(res, 400, { error: 'Write a note or add a photo' });
  const r = await db.prepare('INSERT INTO dress_updates (dress_id,author_id,author_name,author_role,body,image) VALUES (?,?,?,?,?,?)')
    .run(params.id, user.id, user.name, user.role, b.body || null, img);
  const preview = (b.body || '📷 New photo').slice(0, 90);
  if (fromClient) {
    // client -> studio: red dot on the dress for every admin/manager
    // ...but only those who still read the dress book, and her name only for
    // whoever may see clients (as the dress list shows it to them)
    await notifyWho((u) => ['admin', 'manager'].includes(u.role) && can(u, 'dresses', 'view'), (u) => {
      const sees = seesClients(u);
      return { type: 'dress', title: sees ? `Client ${d.customer_name} sent a note` : `Dress #${d.id}: the client sent a note`, body: preview, link_page: 'dress', link_id: Number(params.id), actor_name: sees ? user.name : 'Client' };
    }, user.id);
  } else {
    // studio (admin/manager/staff) -> client, and keep admins in the loop for manager/staff posts
    await notify(d.customer_user_id, { type: 'dress', title: `Update on ${d.customer_name}'s dress`, body: preview, link_page: 'dress', link_id: Number(params.id), image: img, actor_name: user.name });
    if (user.role !== 'admin') await notifyRoles('admin', { type: 'dress', title: `${user.name} updated ${d.customer_name}'s dress`, body: preview, link_page: 'dress', link_id: Number(params.id), actor_name: user.name }, user.id);
  }
  send(res, 200, { id: r.lastInsertRowid });
};

// ---------- router ----------
const routes = Object.keys(api).map((key) => {
  const [method, pat] = key.split(' ');
  const parts = pat.split('/').filter(Boolean);
  return { method, parts, handler: api[key], key };
});
function match(method, pathname) {
  const segs = pathname.split('/').filter(Boolean);
  for (const r of routes) {
    if (r.method !== method || r.parts.length !== segs.length) continue;
    const params = {}; let ok = true;
    for (let i = 0; i < r.parts.length; i++) {
      if (r.parts[i].startsWith(':')) params[r.parts[i].slice(1)] = decodeURIComponent(segs[i]);
      else if (r.parts[i] !== segs[i]) { ok = false; break; }
    }
    if (ok) return { handler: r.handler, params, key: r.key };
  }
  return null;
}

// Uploaded files answer only to a signed-in person: a dress photo, a client's
// chat picture or a student's homework must not be readable by anyone who
// gets hold of the address. The exceptions are the files the public pages show
// before sign-in — the About page, the home cover, the feed's posts and media,
// and images kept in the settings (logo and the like). That list comes from the
// database and is kept for a minute, so a new cover is public within 60 s.
const PUBLIC_UPLOADS_TTL = 60 * 1000;
let publicUploads = { at: 0, names: null };
const MEDIA_FILE = /\.(jpe?g|png|webp|gif|mp4|mov|webm)$/i;
async function publicUploadNames() {
  if (publicUploads.names && Date.now() - publicUploads.at < PUBLIC_UPLOADS_TTL) return publicUploads.names;
  const names = new Set();
  // Blob URLs are served by Blob, not here; a disk-era value is a bare filename.
  const add = (v) => {
    if (!v || store.isUrl(v)) return;
    const n = path.basename(String(v).replace(/^\/?uploads\//, ''));
    if (n && n !== '.' && n !== '..') names.add(n);
  };
  const about = await db.prepare('SELECT image, home_image FROM about WHERE id=1').get();
  if (about) { add(about.image); add(about.home_image); }
  for (const p of await db.prepare('SELECT image FROM dalia_posts').all()) add(p.image);
  for (const m of await db.prepare('SELECT file, poster FROM dalia_media').all()) { add(m.file); add(m.poster); }
  for (const s of await db.prepare('SELECT value FROM settings').all()) if (MEDIA_FILE.test(String(s.value || '').trim())) add(String(s.value).trim());
  publicUploads = { at: Date.now(), names };
  return names;
}
// Is /uploads/<name> one of the public files above?
async function isPublicUpload(pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname.slice('/uploads/'.length)); } catch (e) { return false; }
  return (await publicUploadNames()).has(rel);
}

// `open` says an upload is one of the public files: shared caches may keep it.
// Anything else is the signed-in person's alone, so only her browser keeps it.
// The public site's addresses, and the file behind each.
//
// index.html is the house's shop window: a plain page a stranger can read
// without an account, and the one a search engine indexes. courses.html is the
// academy's own page beside it. The app's shell is app.html, which answers for
// /app and — through the fallback further down — for every address inside the
// app. Named this way round because the two hosts disagree about rewrites but
// both agree that "/" is index.html.
//
// `/next` is the rewritten app's own corner while it is being built screen by
// screen. It has its own front page, so asking for the folder must not fall
// through to the app in service and quietly serve the old one instead.
const PAGES = {
  '/': 'index.html',
  '/courses': 'courses.html',
  '/app': 'app.html',
  '/next': 'next/index.html',
};

function serveStatic(req, res, pathname, open = false) {
  const uploadCache = `${open ? 'public' : 'private'}, max-age=31536000, immutable`;
  let filePath, root;
  if (pathname.startsWith('/uploads/')) {
    root = UPLOAD_DIR;
    filePath = path.join(UPLOAD_DIR, pathname.slice('/uploads/'.length));
  } else {
    root = PUBLIC_DIR;
    // `/next` is the rewritten app's own corner while it is being built screen
    // by screen. It has its own front page, so asking for the folder must not
    // fall through to the app in service and quietly serve the old one instead.
    // An address in PAGES is a page, not a file, so the site reads /courses
    // rather than /courses.html. A trailing slash is the same address.
    const key = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    filePath = path.join(PUBLIC_DIR, PAGES[key] || pathname);
  }
  // inside the folder itself: "uploads2/…" also starts with "uploads"
  if (!path.resolve(filePath).startsWith(path.resolve(root) + path.sep)) return send(res, 403, { error: 'forbidden' });

  // Uploaded media is streamed, and honours Range — without this iOS will not
  // play a video inline, and a large file would be read wholly into memory.
  if (pathname.startsWith('/uploads/')) {
    return fs.stat(filePath, (err, st) => {
      if (err || !st.isFile()) return send(res, 404, { error: 'not found' });
      const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
      const base = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': uploadCache };
      const range = req.headers.range;
      const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (m) {
        let start = m[1] ? parseInt(m[1], 10) : null;
        let end = m[2] ? parseInt(m[2], 10) : null;
        if (start === null) { start = Math.max(0, st.size - (end || 0)); end = st.size - 1; }   // suffix range
        if (end === null || end >= st.size) end = st.size - 1;
        if (Number.isNaN(start) || start > end || start >= st.size) {
          return res.writeHead(416, { ...base, 'Content-Range': `bytes */${st.size}` }).end();
        }
        res.writeHead(206, { ...base, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
        if (req.method === 'HEAD') return res.end();
        return fs.createReadStream(filePath, { start, end }).on('error', () => res.end()).pipe(res);
      }
      res.writeHead(200, { ...base, 'Content-Length': st.size });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(filePath).on('error', () => res.end()).pipe(res);
    });
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      // SPA fallback — each app answers for its own addresses
      if (!pathname.startsWith('/api') && !pathname.startsWith('/uploads')) {
        const shell = pathname.startsWith('/next/') ? path.join(PUBLIC_DIR, 'next', 'index.html') : path.join(PUBLIC_DIR, 'app.html');
        return fs.readFile(shell, (e2, d2) => e2 ? send(res, 404, { error: 'not found' }) : res.writeHead(200, { 'Content-Type': MIME['.html'] }) & res.end(d2));
      }
      return send(res, 404, { error: 'not found' });
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
    // uploaded files have unique immutable names -> let the browser cache them forever
    if (pathname.startsWith('/uploads/')) headers['Cache-Control'] = uploadCache;
    res.writeHead(200, headers);
    res.end(data);
  });
}

// Does this person meet a route's need? (see access.js for the shapes)
function allowedBy(user, need) {
  if (need.public) return true;
  if (!user) return false;
  if (need.any) return need.any.some((n) => can(user, n.app, n.level));
  return can(user, need.app, need.level);
}
// Every route must be declared; say so loudly at start-up rather than at the
// first refused click.
{
  const missing = Object.keys(api).filter((k) => !ROUTES[k]);
  if (missing.length) console.warn('Routes with no right declared (they will be refused):\n  ' + missing.join('\n  '));
}

// One request. Vercel hands a function the same (req, res) Node gives a server,
// so this is the handler for both — exported for serverless, and wrapped in an
// http server below when the file is run directly.
// After the studio moved its app to another host, this copy stops taking new
// work (which it would then lose) and sends people to the new address. Set
// MOVED_TO only on the OLD host, e.g. MOVED_TO=https://new-address. Taking the
// variable away undoes it at once.
//   - opening a page shows "the app has moved" with the new address, and goes
//     there by itself; photos and files go to the same address there;
//   - nothing can be saved here any more: every change is refused with the new
//     address. Reading still works, so the admin can still sign in and download
//     the last backup: open the old address with ?old=1 to stay here.
const MOVED_TO = /^https:\/\/[^\s/]+(\/[^\s]*)?$/i.test(String(process.env.MOVED_TO || '').trim())
  ? String(process.env.MOVED_TO).trim().replace(/\/+$/, '') : '';
if (process.env.MOVED_TO && !MOVED_TO) console.warn('MOVED_TO is set but is not an https:// address, so it is ignored.');
const MOVED_HOST = MOVED_TO ? new URL(MOVED_TO).host.toLowerCase() : '';
// Signing in and out are allowed: they are how the admin gets to the backup.
const MOVED_OPEN = new Set(['POST /api/login', 'POST /api/logout']);

function movedPage(res, to) {
  const href = String(to).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<meta http-equiv="refresh" content="8;url=${href}"><title>The app has moved — Dalia Bassel</title>
<style>body{font:16px/1.6 system-ui,sans-serif;background:#f7f3fb;color:#2a1155;margin:0;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}
main{max-width:440px;background:#fff;border-radius:16px;padding:28px;box-shadow:0 10px 40px rgba(42,17,85,.12)}h1{font-size:22px;margin:0 0 8px}
a.b{display:block;text-align:center;background:#7c3aed;color:#fff;text-decoration:none;padding:14px;border-radius:12px;font-weight:600;margin:18px 0}
p{margin:8px 0}small{color:#6b5a86}</style></head><body><main>
<h1>The app has moved</h1>
<p>Dalia Bassel's studio app now lives at a new address. Your account, your password and everything in it are there.</p>
<a class="b" href="${href}">Open the new app</a>
<p><small>If you added the app to your home screen, open the new address and add it again (Share → Add to Home Screen on iPhone, or ⋮ → Install app on Android), then remove the old icon.</small></p>
<p><small>Going there by itself in a few seconds…</small></p>
</main></body></html>`);
}

async function handle(req, res) {
  try {
    // Never on the new host itself (a copied variable would send it round in circles).
    const here = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    if (MOVED_TO && here !== MOVED_HOST && !process.env.VERCEL) {
      const where = new URL(req.url, 'http://x');
      const p = where.pathname;
      if (p.startsWith('/api/') || p === '/api') {
        const key = `${req.method} ${p}`;
        if (req.method !== 'GET' && req.method !== 'HEAD' && !MOVED_OPEN.has(key)) {
          req.resume(); // let a big upload finish arriving, so the browser reads this answer
          return send(res, 410, { error: `The studio app has moved. Open it at ${MOVED_TO} and sign in there — nothing can be saved here any more.`, moved_to: MOVED_TO });
        }
        // reading, signing in and out: carry on below
      } else if (p.startsWith('/uploads/')) {
        // files are read as usual: the old pages still show them
      } else if (where.searchParams.get('old') === '1' || /(?:^|;\s*)stay_old=1/.test(req.headers.cookie || '')) {
        // the admin, on purpose, to download the last backup
        if (where.searchParams.get('old') === '1') res.setHeader('Set-Cookie', 'stay_old=1; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax; Secure');
      } else if (/\.(js|css|png|jpe?g|webp|svg|ico|woff2?|json|webmanifest|txt|xml)$/i.test(p) || p === '/sw.js') {
        // the app's own files: as usual, so an open app keeps working read-only
      } else {
        return movedPage(res, MOVED_TO + p + where.search);
      }
    }
    // The schema is built once per cold start, before anything reads. A failure
    // here is configuration, not a bad request, and saying so beats the browser's
    // generic connection error.
    try { await ready; }
    catch (e) { return send(res, 503, { error: 'The app is not connected to its database. ' + e.message }); }
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;
    if (pathname === '/api/upload' && req.method === 'POST') {
      return await receiveUpload(req, res, await getUser(req));
    }
    if (pathname.startsWith('/api/')) {
      const m = match(req.method, pathname);
      if (!m) return send(res, 404, { error: 'route not found' });
      const user = await getUser(req);
      // Every route says which right it needs (access.js). Checked here, once,
      // before any handler runs — and a route nobody has declared is refused, so
      // a new endpoint is closed until someone decides who may use it.
      const need = ROUTES[m.key];
      if (!need) { console.warn('No right declared for ' + m.key); return send(res, 403, { error: 'Not allowed' }); }
      if (!allowedBy(user, need)) {
        if (!user) return send(res, 401, { error: 'unauthorized' });
        return send(res, 403, { error: 'You do not have access to this part of the app. Ask the studio.' });
      }
      return await m.handler(req, res, user, url, m.params);
    }
    // An uploaded file needs a signed-in person unless a public page shows it
    // (see publicUploadNames).
    if (pathname.startsWith('/uploads/')) {
      const open = await isPublicUpload(pathname);
      if (!open && !(await getUser(req))) return send(res, 401, { error: 'unauthorized' });
      return serveStatic(req, res, pathname, open);
    }
    serveStatic(req, res, pathname);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: e.message });
  }
}

module.exports = handle;

// Run directly (npm start, and the maintenance scripts' sibling) — serve locally.
if (require.main === module) {
  http.createServer(handle).listen(PORT, () => console.log(`Daliessa Academy running on http://localhost:${PORT}`));
}
