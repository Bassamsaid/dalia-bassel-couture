'use strict';
// Daliessa Academy — database layer (libSQL: the same SQLite dialect, hosted).
//
// Serverless hosting gives a function no disk of its own, so the database cannot
// be a file beside the code. libSQL speaks SQLite over HTTP, which means every
// statement in this file and in server.js is the one that was already there —
// only the calls are awaited now. With no TURSO_DATABASE_URL it opens a local
// file instead, so development and the CLI scripts work unchanged.
const { createClient } = require('@libsql/client');
const path = require('node:path');
const crypto = require('node:crypto');
const fs = require('node:fs');

const TURSO = process.env.TURSO_DATABASE_URL;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
// Without a hosted database the data has to go on disk — and a serverless file
// system is read-only, so this fails at startup rather than on the first login
// with something that reads like a network problem.
let diskError = null;
if (!TURSO) {
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); }
  catch (e) { diskError = `No TURSO_DATABASE_URL is set, and ${DATA_DIR} cannot be written to (${e.code}). Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.`; }
}
const DB_PATH = path.join(DATA_DIR, 'daliessa.db');

const client = diskError ? null : createClient(TURSO
  ? { url: TURSO, authToken: process.env.TURSO_AUTH_TOKEN }
  : { url: 'file:' + DB_PATH });

// Bound parameters arrive as whatever the handlers happen to hold; libSQL wants
// them flat and JSON-ish, and hands integers back as BigInt.
const arg = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : typeof v === 'bigint' ? Number(v) : v);
const args = (a) => (a.length === 1 && Array.isArray(a[0]) ? a[0] : a).map(arg);
const plain = (row) => {
  if (!row) return row;
  const out = {};
  for (const k of Object.keys(row)) out[k] = typeof row[k] === 'bigint' ? Number(row[k]) : row[k];
  return out;
};

// The same shape the rest of the app already calls — db.prepare(sql).get(a, b) —
// so the 340-odd call sites needed an await in front and nothing else.
const db = {
  exec: (sql) => client.executeMultiple(sql),
  prepare: (sql) => ({
    get: async (...a) => plain((await client.execute({ sql, args: args(a) })).rows[0]),
    all: async (...a) => (await client.execute({ sql, args: args(a) })).rows.map(plain),
    run: async (...a) => {
      const r = await client.execute({ sql, args: args(a) });
      return { changes: Number(r.rowsAffected || 0), lastInsertRowid: Number(r.lastInsertRowid ?? 0) };
    },
  }),
};
// Over HTTP each statement is its own round trip, so a bare BEGIN would not hold
// anything: a transaction has to be an explicit object the statements run on.
db.transaction = async (fn) => {
  const tx = await client.transaction('write');
  const scoped = {
    prepare: (sql) => ({
      get: async (...a) => plain((await tx.execute({ sql, args: args(a) })).rows[0]),
      all: async (...a) => (await tx.execute({ sql, args: args(a) })).rows.map(plain),
      run: async (...a) => {
        const r = await tx.execute({ sql, args: args(a) });
        return { changes: Number(r.rowsAffected || 0), lastInsertRowid: Number(r.lastInsertRowid ?? 0) };
      },
    }),
  };
  try { const out = await fn(scoped); await tx.commit(); return out; }
  catch (e) { try { await tx.rollback(); } catch (_) {} throw e; }
};

// A migration that has already been applied throws; that is the signal it is done.
const tryExec = async (sql) => { try { await db.exec(sql); } catch (e) { /* already applied */ } };

// The old "hide a section from a role" switches (role_perms) become rights.
// Before, the studio had hidden Purchases from managers; now that is the
// managers' Purchases level, so the screen still matches what the studio
// chose. It is kept per role (settings 'role_rights') and laid on the role's
// preset, so a manager added later is kept out too, not only those here today.
// Only a page that IS its whole app becomes that app's None. The old Academy
// and Classroom screens stored their tabs, not the app: when every tab that
// role could open was hidden, the app was gone for them, so it becomes None.
// A single tab hidden out of an app they keep cannot: None would take the
// rest of the app with it. Each of those is named in the log, so nobody has to
// guess which switch did not come across.
// Run at start-up once, and again after a restore that put role_perms rows
// back (an old backup restored onto a fresh database would otherwise bring
// its hidden sections back). Levels only ever go down: what is already in
// role_rights is kept and the lower of the two wins.
async function carryRolePerms() {
  const { LEVELS, applyRoleOverrides } = require('./rights');
  const hidden = await db.prepare('SELECT role, page FROM role_perms WHERE visible = 0').all();
  const PAGE_APP = { purchases: 'purchases', expenses: 'finance', floats: 'finance', expsum: 'finance', staff: 'hr', dresses: 'dresses', academy: 'academy', classroom: 'classroom' };
  // the tabs each role could open on the old merged screens (HEAD app.js GROUPS)
  const GROUP_TABS = {
    academy: { manager: ['students', 'finance', 'rounds', 'courses'], staff: ['students', 'courses'] },
    classroom: { trainee: ['homework', 'quizzes', 'notes'] },
  };
  // still hidden, by the level the page now needs rather than by a switch
  const ALREADY = {
    finance: "the Payments page now needs Academy Approve, above the manager's Edit",
    vendors: "the supplier register needs Purchases Approve, above the manager's Edit",
    attreqs: 'manual-log requests need HR Approve',
  };
  const byRole = {};
  for (const h of hidden) (byRole[h.role] = byRole[h.role] || new Set()).add(h.page);
  let over = {};
  try {
    const rr = await db.prepare("SELECT value FROM settings WHERE key = 'role_rights'").get();
    if (rr && rr.value) over = JSON.parse(rr.value) || {};
  } catch (e) { over = {}; }
  const lower = (role, app) => {
    const cur = over[role] && over[role][app];
    if (cur && LEVELS.indexOf(cur) <= 0) return; // already None
    over[role] = { ...(over[role] || {}), [app]: 'none' };
  };
  for (const [role, pages] of Object.entries(byRole)) {
    if (role === 'admin') { console.log(`Rights: "${[...pages].join('", "')}" hidden from admins; an admin always sees everything, so it is not carried over.`); continue; }
    const done = new Set();
    for (const [app, roles] of Object.entries(GROUP_TABS)) {
      const tabs = roles[role];
      if (tabs && tabs.every((t) => pages.has(t))) {
        lower(role, app); tabs.forEach((t) => done.add(t));
        console.log(`Rights: every ${app} tab was hidden from ${role}s, so their ${app} level is set to None.`);
      }
    }
    for (const page of pages) {
      if (done.has(page)) continue;
      const app = PAGE_APP[page];
      if (app) {
        lower(role, app);
        console.log(`Rights: "${page}" was hidden from ${role}s, so their ${app} level is set to None.`);
      } else if (ALREADY[page]) {
        console.log(`Rights: "${page}" was hidden from ${role}s; it stays hidden because ${ALREADY[page]}.`);
      } else {
        console.warn(`Rights: "${page}" was hidden from ${role}s; NOT carried over (it is one screen of an app they keep). Lower that role's people on the rights screen if it must stay hidden.`);
      }
    }
  }
  if (Object.keys(over).length) {
    await db.prepare("INSERT INTO settings (key,value) VALUES ('role_rights',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(over));
    applyRoleOverrides(over); // lowers the live presets now, not only at the next start
  }
}

/* A month is YYYY-MM everywhere it is written, read or compared. Some rows carry
   it the other way round — 09-2026 — and nothing recognises those: the month is
   not named in the notification, the cost is dated to today instead of the month
   it is for, and her own salary screen cannot find it. Turning one round is
   never a guess: a four-digit part is the year, wherever it sits. */
function normMonth(v) {
  const s = String(v || '').trim();
  let m = /^(\d{4})-(\d{1,2})$/.exec(s);
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return `${m[1]}-${String(m[2]).padStart(2, '0')}`;
  m = /^(\d{1,2})-(\d{4})$/.exec(s);
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12) return `${m[2]}-${String(m[1]).padStart(2, '0')}`;
  m = /^(\d{4})[/](\d{1,2})$/.exec(s) || /^(\d{4})(\d{2})$/.exec(s);
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return `${m[1]}-${String(m[2]).padStart(2, '0')}`;
  // A month with a day stuck on the end — 09-2026-01, or 2026-09-15 — is still
  // that month. Only the first seven characters are tried, so this cannot turn
  // something unrelated into a month by accident.
  if (s.length > 7) return normMonth(s.slice(0, 7));
  return null;
}

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(pw, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(String(pw), salt, 32).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(test, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// The same check without holding up every other request while it works: scrypt
// is slow on purpose, and the sync version stops the whole server for each try.
function verifyPasswordAsync(pw, stored) {
  if (!stored || !stored.includes(':')) return Promise.resolve(false);
  const [salt, hash] = stored.split(':');
  return new Promise((resolve) => {
    crypto.scrypt(String(pw), salt, 32, (err, key) => {
      if (err) return resolve(false);
      const a = Buffer.from(hash, 'hex');
      resolve(a.length === key.length && crypto.timingSafeEqual(a, key));
    });
  });
}

// Schema, migrations and the first-run seed, in order.
const ready = (async () => {
  if (diskError) throw new Error(diskError);
  await db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    phone TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'trainee',      -- admin | trainee | staff | customer
    round_id INTEGER,
    group_id INTEGER,
    job_title TEXT,                            -- for staff
    base_salary REAL DEFAULT 0,                -- for staff
    hire_date TEXT,                            -- for staff
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS rounds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    number INTEGER,
    name TEXT NOT NULL,
    description TEXT,
    start_date TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    round_id INTEGER,
    name TEXT NOT NULL,
    day TEXT,                                  -- friday | saturday
    time_slot TEXT,                            -- '11-3' | '5-9'
    capacity INTEGER DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Course fee per trainee + payments (deposit / installments) with transfer screenshots
  CREATE TABLE IF NOT EXISTS enrollments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    round_id INTEGER,
    total_fee REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    kind TEXT DEFAULT 'installment',           -- deposit | installment
    image TEXT,                                -- transfer screenshot filename
    note TEXT,
    paid_at TEXT NOT NULL DEFAULT (datetime('now')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reminders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    due_date TEXT NOT NULL,
    amount REAL DEFAULT 0,
    note TEXT,
    done INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Short videos for the course (visible per round)
  CREATE TABLE IF NOT EXISTS videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    round_id INTEGER,                          -- null => all rounds
    title TEXT NOT NULL,
    description TEXT,
    url TEXT,                                  -- external link
    file TEXT,                                 -- uploaded file
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Homework: send measurements, trainee draws & uploads a pattern
  CREATE TABLE IF NOT EXISTS homeworks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    round_id INTEGER,
    title TEXT NOT NULL,
    measurements TEXT,                         -- the measurements sent
    instructions TEXT,
    due_date TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    homework_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    image TEXT,                                -- uploaded pattern drawing
    note TEXT,
    grade TEXT,
    feedback TEXT,
    submitted_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Quizzes with reference code, duration, public results
  CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    round_id INTEGER,
    title TEXT NOT NULL,
    ref_code TEXT,
    duration_min INTEGER DEFAULT 15,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS quiz_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    options TEXT NOT NULL,                     -- JSON array of strings
    correct_index INTEGER NOT NULL DEFAULT 0,
    points INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    answers TEXT,                              -- JSON
    score REAL DEFAULT 0,
    total REAL DEFAULT 0,
    started_at TEXT NOT NULL DEFAULT (datetime('now')),
    submitted_at TEXT
  );

  -- Notes / instructions pushed to trainees
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scope TEXT NOT NULL DEFAULT 'all',         -- all | round | user
    round_id INTEGER,
    user_id INTEGER,
    title TEXT NOT NULL,
    body TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- About the academy (singleton row id=1)
  CREATE TABLE IF NOT EXISTS about (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    title TEXT,
    body TEXT,
    image TEXT,
    home_image TEXT
  );

  -- Dalia posts page (photos + text + simple tables)
  CREATE TABLE IF NOT EXISTS dalia_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    body TEXT,
    image TEXT,
    table_data TEXT,                           -- JSON [{cols:[]},{rows:[[]]}]
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Dresses (فساتين): bookings, fittings, delivery, photos, customer access
  CREATE TABLE IF NOT EXISTS dresses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_name TEXT NOT NULL,
    customer_user_id INTEGER,                  -- optional linked customer account
    phone TEXT,
    delivery_date TEXT,
    status TEXT DEFAULT 'open',                -- open | in_progress | delivered
    note TEXT,
    cover_image TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS dress_fittings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dress_id INTEGER NOT NULL,
    fitting_date TEXT NOT NULL,
    note TEXT,
    done INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS dress_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dress_id INTEGER NOT NULL,
    image TEXT NOT NULL,
    caption TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Staff HR
  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    check_in TEXT,
    check_out TEXT,
    note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Manual attendance log requests (forgot to check in/out) — admin approves
  CREATE TABLE IF NOT EXISTS attendance_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    kind TEXT NOT NULL,                        -- in | out
    time TEXT,                                 -- HH:MM
    reason TEXT,
    status TEXT NOT NULL DEFAULT 'pending',    -- pending | approved | rejected
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    decided_at TEXT
  );

  CREATE TABLE IF NOT EXISTS salaries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    month TEXT NOT NULL,                        -- YYYY-MM
    base REAL DEFAULT 0,
    bonus REAL DEFAULT 0,
    deduction REAL DEFAULT 0,
    paid INTEGER NOT NULL DEFAULT 0,
    note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS leaves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    from_date TEXT NOT NULL,
    to_date TEXT NOT NULL,
    type TEXT DEFAULT 'annual',                -- annual | sick | unpaid
    reason TEXT,
    status TEXT DEFAULT 'pending',             -- pending | approved | rejected
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Which sections each ROLE can see. A missing (role,page) row means visible (default on).
  CREATE TABLE IF NOT EXISTS role_perms (
    role TEXT NOT NULL,                         -- trainee | staff | customer
    page TEXT NOT NULL,                         -- nav key, e.g. courses | quizzes | mypay ...
    visible INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (role, page)
  );

  -- Admin configuration (simple key/value store)
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  -- Staff absences (each row = one absent day, deducted from salary)
  CREATE TABLE IF NOT EXISTS absences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    reason TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Staff advances (سلف): an amount given to a staff member, deducted from a chosen month's salary
  CREATE TABLE IF NOT EXISTS advances (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    month TEXT,                                 -- YYYY-MM the deduction applies to
    note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- One-time login codes (passwordless email OTP)
  CREATE TABLE IF NOT EXISTS otps (
    email TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  -- Face ID / fingerprint sign-in. What is kept is a public key: it verifies a
  -- signature and can produce none, so it is of no use to anyone who takes it.
  -- The face and the private key never leave the phone.
  CREATE TABLE IF NOT EXISTS credentials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    cred_id TEXT NOT NULL UNIQUE,        -- what the device calls this key
    public_key TEXT NOT NULL,            -- JWK, as JSON
    sign_count INTEGER NOT NULL DEFAULT 0,
    label TEXT,                          -- "iPhone", so a lost device can be told apart
    rp_id TEXT,                          -- the domain it was made for; it works on no other
    created_at TEXT DEFAULT (datetime('now')),
    last_used TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_credentials_user ON credentials(user_id);

  -- A challenge is good for one attempt. Kept here rather than in memory
  -- because on serverless hosting the request that ends a sign-in is not
  -- handled by whatever started it.
  CREATE TABLE IF NOT EXISTS webauthn_challenges (
    challenge TEXT PRIMARY KEY,
    user_id INTEGER,
    kind TEXT NOT NULL,                  -- create | get
    expires_at TEXT NOT NULL
  );

  -- Manual salary adjustments per staff per month: bonus (adds) / deduction (subtracts)
  CREATE TABLE IF NOT EXISTS salary_adjustments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    month TEXT,
    amount REAL NOT NULL DEFAULT 0,
    type TEXT NOT NULL DEFAULT 'bonus',          -- bonus | deduction
    note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Expenses: vendors, expense types, and expense entries (for monthly spend analysis)
  CREATE TABLE IF NOT EXISTS vendors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS expense_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vendor_id INTEGER,
    type TEXT,
    amount REAL NOT NULL DEFAULT 0,
    date TEXT,
    note TEXT,
    image TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Notifications: one row per recipient. link_page/link_id tell the app where to jump on tap.
  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT,
    title TEXT,
    body TEXT,
    link_page TEXT,
    link_id INTEGER,
    image TEXT,
    actor_name TEXT,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);

  -- Dress update thread: two-way notes/photos between the studio (admin/manager) and the client
  CREATE TABLE IF NOT EXISTS dress_updates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dress_id INTEGER NOT NULL,
    author_id INTEGER,
    author_name TEXT,
    author_role TEXT,
    body TEXT,
    image TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_dressupd ON dress_updates(dress_id);

  -- Dress payments: client deposits / installments against a dress price
  CREATE TABLE IF NOT EXISTS dress_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dress_id INTEGER NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    method TEXT DEFAULT 'transfer',
    note TEXT,
    image TEXT,
    paid_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_dresspay ON dress_payments(dress_id);

  -- Dress material purchases: a shop invoice (with photo) whose line items are each linked to a dress
  CREATE TABLE IF NOT EXISTS purchase_invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop TEXT,
    image TEXT,
    note TEXT,
    invoice_date TEXT,
    created_by INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS purchase_lines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id INTEGER NOT NULL,
    dress_id INTEGER,
    item TEXT,
    amount REAL NOT NULL DEFAULT 0
  );

  -- Salary disbursements: admin sends salary (with transfer screenshot), staff confirms receipt
  CREATE TABLE IF NOT EXISTS salary_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    month TEXT,
    amount REAL DEFAULT 0,
    image TEXT,
    note TEXT,
    status TEXT DEFAULT 'sent',                 -- sent | confirmed
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    confirmed_at TEXT
  );
  `);

  // seed default configuration (only fills keys that don't exist yet)
  try {
    const setDefault = await db.prepare('INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)');
    setDefault.run('academy_name', 'Dalia Bassel Couture');
    setDefault.run('currency', 'EGP');
    setDefault.run('work_days_per_month', '30');
    setDefault.run('check_in_time', '09:00');
    setDefault.run('check_out_time', '17:00');
    setDefault.run('late_grace_min', '15');
    setDefault.run('overtime_mult', '1.5');
    // attendance geofence — default studio location (Dalia Bassel Couture, El Gamaliya, Cairo)
    setDefault.run('geo_enabled', '1');
    setDefault.run('geo_lat', '30.0464497');
    setDefault.run('geo_lng', '31.2673703');
    setDefault.run('geo_radius', '150');
    // default expense types (once, if none)
    if ((await db.prepare('SELECT COUNT(*) c FROM expense_types').get()).c === 0) {
      const et = await db.prepare('INSERT INTO expense_types (name) VALUES (?)');
      ['Fabric & materials', 'Rent', 'Utilities', 'Salaries', 'Marketing', 'Coffee corner', 'Cleaning', 'Supplies', 'Shipping', 'Other'].forEach((n) => et.run(n));
    }
  } catch (e) { /* ignore */ }

  // ---- password helpers (scrypt, no deps) ----

  // The first admin's password. This repository is public, so a fixed default
  // here would be a published password on every install that ever ran it: take
  // it from the environment, and otherwise generate one and print it once.
  // Either way reset-admin-password can set a new one later.
  const firstAdminPassword = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');

  // Seed a default admin (Dalia) if no users exist
  async function seed() {
    const count = (await db.prepare('SELECT COUNT(*) c FROM users').get()).c;
    if (count === 0) {
      await db.prepare(
        `INSERT INTO users (name,email,phone,password_hash,role) VALUES (?,?,?,?,'admin')`
      ).run('Dalia Bassel', 'admin@daliessa.com', '', hashPassword(firstAdminPassword));
      await db.prepare(`INSERT INTO about (id,title,body) VALUES (1,?,?)`).run(
        'Dalia Bassel Couture',
        'A couture academy specialized in teaching pattern-making and tailoring. Est. 2019.'
      );
      console.log(`Seeded admin: admin@daliessa.com / ${firstAdminPassword}`
        + (process.env.ADMIN_PASSWORD ? ' (from ADMIN_PASSWORD)' : ' — generated; change it or note it down now'));
    }
  }
  await seed();

  // lightweight migration for existing DBs
  await tryExec('ALTER TABLE about ADD COLUMN home_image TEXT');
  // How the studio photo sits in its frame: focal point, zoom and the shape of the frame.
  await tryExec("ALTER TABLE about ADD COLUMN img_pos TEXT");
  await tryExec("ALTER TABLE about ADD COLUMN img_zoom TEXT");
  await tryExec("ALTER TABLE about ADD COLUMN img_shape TEXT");
  await tryExec("ALTER TABLE videos ADD COLUMN kind TEXT DEFAULT 'online'"); // online | onsite (in-person)
  // Where a lesson sits in its course. A course is watched in the order it is
  // taught, which is not the order it happened to be uploaded in, and certainly
  // not the reverse of it. Blank for everything already there, so those keep
  // falling back to the order they went in.
  await tryExec('ALTER TABLE videos ADD COLUMN position INTEGER');
  await tryExec("ALTER TABLE payments ADD COLUMN method TEXT DEFAULT 'transfer'"); // transfer | cash
  // A student abroad pays in her own money. `amount` stays what landed in
  // Egyptian pounds — every total, balance and sheet already reads it and none
  // of them change — and these two record what she actually sent, so her
  // receipt can say "$150" and the books can still add up.
  await tryExec("ALTER TABLE payments ADD COLUMN currency TEXT DEFAULT 'EGP'");
  await tryExec('ALTER TABLE payments ADD COLUMN paid_amount REAL');
  await tryExec("ALTER TABLE rounds ADD COLUMN kind TEXT DEFAULT 'onsite'"); // online | onsite (in-person)
  await tryExec("ALTER TABLE advances ADD COLUMN status TEXT DEFAULT 'approved'"); // pending | approved | rejected
  await tryExec('ALTER TABLE dresses ADD COLUMN assigned_to INTEGER'); // staff responsible for the dress
  await tryExec('ALTER TABLE users ADD COLUMN governorate TEXT'); // student governorate (Egypt)
  // Online rounds are taken from anywhere, so where somebody is is a country
  // first and a governorate only if that country is Egypt.
  await tryExec('ALTER TABLE users ADD COLUMN country TEXT');
  await tryExec('ALTER TABLE dress_images ADD COLUMN position INTEGER DEFAULT 0'); // photo order (first = cover)
  await tryExec('ALTER TABLE dresses ADD COLUMN price REAL DEFAULT 0');        // selling price (admin only)
  await tryExec('ALTER TABLE dresses ADD COLUMN measurements TEXT');            // JSON of measurement fields
  await tryExec('ALTER TABLE dresses ADD COLUMN measure_note TEXT');
  await tryExec('ALTER TABLE dresses ADD COLUMN measure_image TEXT');           // reference photo
  await tryExec("ALTER TABLE absences ADD COLUMN status TEXT DEFAULT 'confirmed'"); // pending | confirmed (admin approves)
  await tryExec('ALTER TABLE users ADD COLUMN off_days TEXT'); // paid weekly off-days (comma weekday names)
  await tryExec("ALTER TABLE dalia_posts ADD COLUMN template TEXT DEFAULT 'below'"); // below | side | hero | text
  await tryExec('ALTER TABLE dalia_posts ADD COLUMN subtitle TEXT');
  // which house a post belongs to: studio (general news) | academy | couture
  await tryExec("ALTER TABLE dalia_posts ADD COLUMN section TEXT DEFAULT 'studio'");

  // Customer service: one thread per enquiry, filed under the part of the studio it is about.
  // topic: dress (couture) | course (academy) | general (visitors and everything else)
  await db.exec(`CREATE TABLE IF NOT EXISTS chat_threads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    topic TEXT NOT NULL DEFAULT 'general',
    subject TEXT,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await db.exec(`CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    thread_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    from_studio INTEGER NOT NULL DEFAULT 0,
    body TEXT,
    image TEXT,
    seen_by_studio INTEGER NOT NULL DEFAULT 0,
    seen_by_user INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await db.exec('CREATE INDEX IF NOT EXISTS idx_chat_thread ON chat_messages(thread_id, id)')
  await db.exec('CREATE INDEX IF NOT EXISTS idx_chat_topic ON chat_threads(topic, last_at)')

  // A post carries a gallery: several photos and videos you swipe through.
  // dalia_posts.image stays as the cover so older posts keep rendering.
  await db.exec(`CREATE TABLE IF NOT EXISTS dalia_media (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    file TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'image',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await db.exec('CREATE INDEX IF NOT EXISTS idx_dalia_media ON dalia_media(post_id, position)')
  // a still for a video, so it never opens as a black rectangle
  await tryExec('ALTER TABLE dalia_media ADD COLUMN poster TEXT');

  // A task can be aimed at one group inside a round, and says how it is taught.
  await tryExec('ALTER TABLE homeworks ADD COLUMN group_id INTEGER');
  await tryExec("ALTER TABLE homeworks ADD COLUMN mode TEXT DEFAULT 'onsite'"); // online | onsite

  // A dress enquiry carries a consultation brief (JSON) and its first message
  // can bring several inspiration photos.
  await tryExec('ALTER TABLE chat_threads ADD COLUMN brief TEXT');
  await tryExec('ALTER TABLE chat_messages ADD COLUMN media TEXT');

  // An invitation link: one token that lets a client set her own password and get in.
  await tryExec('ALTER TABLE users ADD COLUMN invite_token TEXT');
  await tryExec('ALTER TABLE users ADD COLUMN invite_expires TEXT');

  // The occasion a dress is being made for (JSON), same questions the client answers.
  await tryExec('ALTER TABLE dresses ADD COLUMN brief TEXT');

  // How often a client actually opens the app, and when she was last in.
  await tryExec('ALTER TABLE users ADD COLUMN login_count INTEGER NOT NULL DEFAULT 0');
  await tryExec('ALTER TABLE users ADD COLUMN first_login TEXT');
  await tryExec('ALTER TABLE users ADD COLUMN last_login TEXT');
  await tryExec('ALTER TABLE purchase_invoices ADD COLUMN vendor_id INTEGER'); // link a material invoice to a vendor (unified vendor spend)
  await tryExec('ALTER TABLE users ADD COLUMN avatar TEXT'); // profile photo (uploaded filename)
  // invited = the studio added this email but the person has not set a password yet.
  // Existing rows default to 0, so no live account can be claimed by someone else.
  await tryExec('ALTER TABLE users ADD COLUMN invited INTEGER NOT NULL DEFAULT 0');

  // A pattern is photographed page by page, so a submission holds many images.
  // submissions.image stays as the cover so older rows keep working.
  await db.exec(`CREATE TABLE IF NOT EXISTS submission_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    submission_id INTEGER NOT NULL,
    image TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await db.exec('CREATE INDEX IF NOT EXISTS idx_sub_images ON submission_images(submission_id, position)')
  await tryExec('ALTER TABLE videos ADD COLUMN group_id INTEGER'); // scope a video/photo to one group (null = whole round)
  await tryExec('ALTER TABLE dress_images ADD COLUMN video_url TEXT'); // a dress can carry a video link (Instagram, YouTube…) beside its photos
  // Where the cover sits inside the card's crop ("50% 30%"), so a face is not cut off
  await tryExec('ALTER TABLE dresses ADD COLUMN cover_pos TEXT');
  // What a vendor actually supplies — lace, tulle, beading — and how to reach them
  await tryExec('ALTER TABLE vendors ADD COLUMN specialty TEXT');
  await tryExec('ALTER TABLE vendors ADD COLUMN address TEXT');
  await tryExec('ALTER TABLE vendors ADD COLUMN email TEXT');
  // Set once a row's times are known to be on the studio's clock rather than
  // the machine's. Rows written before that distinction existed arrive at 0 and
  // are put right below — including rows restored later from an old backup.
  await tryExec('ALTER TABLE attendance ADD COLUMN tz_ok INTEGER DEFAULT 0');
  // Each person's own working hours. Lateness and overtime are measured from
  // these, so a supervisor who starts at eleven is not late every morning
  // against a studio-wide nine. Empty means the studio-wide hours still apply.
  await tryExec('ALTER TABLE users ADD COLUMN shift_start TEXT');
  await tryExec('ALTER TABLE users ADD COLUMN shift_end TEXT');
  // The last day somebody worked here. Without it a person who leaves goes on
  // being absent for ever: every working day after her last one is a day she
  // did not come in, and the sheet deducts for each of them. A last day stops
  // the month at the day she stopped, so what is owed is what she earned.
  await tryExec('ALTER TABLE users ADD COLUMN left_on TEXT');
  // A weekly day off that is hers to take but is not paid for. off_days are the
  // paid ones — the day costs her nothing and is counted as worked. Some people
  // here have both: a paid day and an unpaid one in the same week. An unpaid day
  // is not an absence, she owes nothing for it and nobody marks it; it simply is
  // not a day the month pays for.
  await tryExec('ALTER TABLE users ADD COLUMN unpaid_off_days TEXT');
  // Work done away from the studio and paid by the hour — a dress finished at
  // home, beading, pressing. It belongs to a day but is not part of it, so it is
  // neither lateness nor overtime: hours, at the plain rate.
  await tryExec('ALTER TABLE attendance ADD COLUMN extra_hours REAL');
  await tryExec('ALTER TABLE attendance ADD COLUMN extra_note TEXT');

  // An advance taken over several months. The salary deducts by month, so each
  // instalment stays a row of its own with its own month — that part was always
  // right, it was just being typed four times by hand. What was missing was
  // anything saying those four rows are one 6,500 advance over four months.
  //   parent_id  — the advance this instalment belongs to
  //   instalments— on the parent: how many it was split over (month stays NULL
  //                there, so the salary never counts the parent twice)
  //   paid       — this instalment has come off a salary
  await tryExec('ALTER TABLE advances ADD COLUMN parent_id INTEGER');
  await tryExec('ALTER TABLE advances ADD COLUMN instalments INTEGER');
  await tryExec('ALTER TABLE advances ADD COLUMN paid INTEGER DEFAULT 0');
  await tryExec('CREATE INDEX IF NOT EXISTS idx_advances_parent ON advances(parent_id)');

  // A float — عهدة — is cash handed to somebody to keep at the studio and spend
  // from. Two things are recorded against it: the cash itself moving (handed
  // over, or given back), and the spending that came out of it, which is just
  // an ordinary cost or invoice marked as paid from that person's float rather
  // than from the studio's own money.
  //   what she still holds = handed − given back − what she has spent
  await tryExec(`CREATE TABLE IF NOT EXISTS float_moves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    kind TEXT NOT NULL DEFAULT 'in',   -- 'in' handed to her · 'out' given back
    amount REAL NOT NULL DEFAULT 0,
    date TEXT,
    note TEXT,
    created_by INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await tryExec('CREATE INDEX IF NOT EXISTS idx_float_moves_user ON float_moves(user_id)');
  await tryExec('ALTER TABLE expenses ADD COLUMN paid_by INTEGER');
  await tryExec('ALTER TABLE purchase_invoices ADD COLUMN paid_by INTEGER');
  // A wage that has gone out is a cost the studio carried, so paying one writes
  // itself into the studio costs. The link is what stops it being counted twice:
  // the cost belongs to that payment, and goes when the payment goes.
  await tryExec('ALTER TABLE expenses ADD COLUMN salary_payment_id INTEGER');
  // A dress whose balance is never coming. Written down rather than quietly
  // deleted: the price she agreed stays, and what was forgiven stays beside it,
  // because a debt given up is a loss and the books should say so.
  await tryExec('ALTER TABLE dresses ADD COLUMN written_off INTEGER DEFAULT 0');
  await tryExec('ALTER TABLE dresses ADD COLUMN written_off_at TEXT');
  await tryExec('ALTER TABLE dresses ADD COLUMN written_off_note TEXT');
  await tryExec('CREATE INDEX IF NOT EXISTS idx_expenses_salary ON expenses(salary_payment_id)');
  // A deposit is the money that books the dress; everything after it is an
  // instalment against the price. The studio says which when it writes the
  // payment down.
  await tryExec("ALTER TABLE dress_payments ADD COLUMN kind TEXT"); // deposit | payment
  // who wrote a studio cost down: the owner, or the person holding the float it
  // came out of. A float holder may take back only what she herself recorded,
  // and only on the day she recorded it.
  await tryExec('ALTER TABLE expenses ADD COLUMN recorded_by INTEGER');
  // Wrong guesses at a login code: after a few the code is thrown away, so six
  // digits cannot simply be tried one after another.
  await tryExec('ALTER TABLE otps ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0');
  // Failed sign-ins per email and per address, so passwords and codes cannot be
  // guessed at speed. Kept in the database so every server instance sees them.
  await tryExec(`CREATE TABLE IF NOT EXISTS auth_throttle (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 0,
    window_start TEXT NOT NULL
  )`);
  // Access rights per person (JSON: { apps: { app: level }, clients, money }).
  // Empty = exactly the role's preset (see rights.js).
  await tryExec('ALTER TABLE users ADD COLUMN rights TEXT');
  // Who changed whose rights, and to what — kept for good.
  await tryExec(`CREATE TABLE IF NOT EXISTS rights_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    changed_by INTEGER,
    old_rights TEXT,
    new_rights TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  // A dress is a project: what it really cost is its materials (purchase_lines
  // already carry dress_id), a share of other studio costs, and the hours the
  // team spent on it. A cost can be split over several dresses, so the share
  // lives in its own table rather than as a column on the expense.
  await tryExec(`CREATE TABLE IF NOT EXISTS expense_dresses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    expense_id INTEGER NOT NULL,
    dress_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    created_by INTEGER,
    created_at TEXT DEFAULT (datetime('now'))
  )`);
  await tryExec('CREATE INDEX IF NOT EXISTS idx_expense_dresses_dress ON expense_dresses(dress_id)');
  await tryExec('CREATE INDEX IF NOT EXISTS idx_expense_dresses_expense ON expense_dresses(expense_id)');
  // Hours somebody spent on a dress. What an hour of her salary was worth in
  // that month (hourlyCost in server.js) is stored with the row as `rate` when
  // it is written, so a raise, a new shift or deleting her later never
  // rewrites what an earlier dress cost. 0 = no salary set.
  await tryExec(`CREATE TABLE IF NOT EXISTS dress_hours (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dress_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    minutes INTEGER NOT NULL,
    note TEXT,
    created_by INTEGER,
    created_at TEXT DEFAULT (datetime('now'))
  )`);
  await tryExec('ALTER TABLE dress_hours ADD COLUMN rate REAL');
  await tryExec('CREATE INDEX IF NOT EXISTS idx_dress_hours_dress ON dress_hours(dress_id)');
  await tryExec('CREATE INDEX IF NOT EXISTS idx_dress_hours_user_date ON dress_hours(user_id, date)');
  // Stock: a shelf between the shop and the dress (accounting in server.js,
  // section STOCK). stock_items carries a cache of qty/value so one row can be
  // locked and tested when stock goes out; the truth is the moves, which are
  // never edited or deleted (a mistake is reversed by an 'undo' move).
  await tryExec(`CREATE TABLE IF NOT EXISTS stock_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    variant TEXT,
    category TEXT NOT NULL,
    unit TEXT NOT NULL,
    warn_level REAL,
    photo TEXT,
    note TEXT,
    qty REAL NOT NULL DEFAULT 0,
    value REAL NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_by INTEGER,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT
  )`);
  // kind: opening · in · use · adjust · undo. qty and value are signed (+ into
  // stock, − out); a use's cost to its dress is −value, priced at the item's
  // weighted average at that moment and stored here, so later buys never
  // rewrite what an earlier dress cost.
  await tryExec(`CREATE TABLE IF NOT EXISTS stock_moves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    kind TEXT NOT NULL,
    qty REAL NOT NULL,
    value REAL NOT NULL,
    unit_cost REAL,
    qty_after REAL,
    value_after REAL,
    dress_id INTEGER,
    purchase_line_id INTEGER,
    reason TEXT,
    note TEXT,
    date TEXT NOT NULL,
    day TEXT NOT NULL,
    undo_of INTEGER,
    undone_by_move INTEGER,
    undone_at TEXT,
    undone_by INTEGER,
    created_by INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  )`);
  await tryExec('CREATE INDEX IF NOT EXISTS idx_stock_moves_item ON stock_moves(item_id, id)');
  await tryExec('CREATE INDEX IF NOT EXISTS idx_stock_moves_dress ON stock_moves(dress_id)');
  await tryExec('CREATE INDEX IF NOT EXISTS idx_stock_moves_line ON stock_moves(purchase_line_id)');
  await tryExec('CREATE INDEX IF NOT EXISTS idx_stock_moves_kind ON stock_moves(kind)');
  // one live opening count per item
  await tryExec("CREATE UNIQUE INDEX IF NOT EXISTS idx_stock_opening ON stock_moves(item_id) WHERE kind='opening' AND undone_by_move IS NULL");
  // A purchase line that went "To stock" (NULL on every older line, which
  // therefore stays exactly as it was). amount = qty × unit_price, worked out
  // by the server, so every existing sum of amount still includes it.
  await tryExec('ALTER TABLE purchase_lines ADD COLUMN stock_item_id INTEGER');
  await tryExec('ALTER TABLE purchase_lines ADD COLUMN qty REAL');
  await tryExec('ALTER TABLE purchase_lines ADD COLUMN unit_price REAL');
  await tryExec('ALTER TABLE purchase_lines ADD COLUMN stock_move_id INTEGER');
  // email_verified = she has shown the email is hers: she opened an invite link
  // sent to it, or signed in with a code mailed to it. Signing up only types an
  // address, so a dress is never handed to an account on that alone.
  await tryExec('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0');
  // Once: clients already on the books came in through the studio's invite and
  // have claimed it, so they count as proven. Self-made visitor accounts do not.
  const verifiedDone = await db.prepare("SELECT value FROM settings WHERE key = 'email_verified_backfill'").get();
  if (!verifiedDone) try {
    const r = await db.prepare("UPDATE users SET email_verified = 1 WHERE role = 'customer' AND invited = 0 AND email IS NOT NULL").run();
    if (r.changes) console.log(`Email check: ${r.changes} existing client account(s) marked as proven.`);
    await db.prepare("INSERT INTO settings (key,value) VALUES ('email_verified_backfill',?) ON CONFLICT(key) DO NOTHING").run(new Date().toISOString());
  } catch (e) {
    console.warn('Existing client emails could not be marked as proven:', e.message);
  }
  // Once: the old "hide a section from a role" switches become rights (see
  // carryRolePerms). The marker was renamed because the first version of this
  // step skipped the Academy and Classroom tab switches; a database that ran it
  // runs the corrected one once more.
  const rightsDone = await db.prepare("SELECT value FROM settings WHERE key = 'rights_from_role_perms_2026_12'").get();
  if (!rightsDone) try {
    await carryRolePerms();
    await db.prepare("INSERT INTO settings (key,value) VALUES ('rights_from_role_perms_2026_12',?) ON CONFLICT(key) DO NOTHING").run(new Date().toISOString());
  } catch (e) {
    console.warn('Old section switches could not be carried over:', e.message);
  }
  // Every start: lay the carried-over role levels on the presets (see above).
  try {
    const rr = await db.prepare("SELECT value FROM settings WHERE key = 'role_rights'").get();
    if (rr && rr.value) require('./rights').applyRoleOverrides(JSON.parse(rr.value));
  } catch (e) {
    console.warn('Role rights from the old switches could not be read:', e.message);
  }

  // The half-day rule is gone — lateness is counted by its minutes however late
  // the morning was. Its two settings are now read by nothing, and left in place
  // they would read, in a backup or an export, as a rule the studio still has.
  await tryExec("DELETE FROM settings WHERE key IN ('half_day_after','half_day_from')");
  // Payments written down before there was a word for it: the first money on a
  // dress is its deposit, the rest are instalments. Only rows that have no word
  // yet are touched, so this is safe to run on every boot and needs no flag —
  // a flag set on an empty table would close the job before the rows arrived.
  try {
    const r = await db.prepare(`UPDATE dress_payments SET kind='deposit'
      WHERE kind IS NULL AND id IN (
        SELECT (SELECT q.id FROM dress_payments q WHERE q.dress_id=p.dress_id
                ORDER BY COALESCE(q.paid_at,q.created_at) ASC, q.id ASC LIMIT 1)
        FROM dress_payments p GROUP BY p.dress_id)`).run();
    const r2 = await db.prepare("UPDATE dress_payments SET kind='payment' WHERE kind IS NULL").run();
    const n = (r.changes || 0) + (r2.changes || 0);
    if (n) console.log(`Dress payments: ${r.changes || 0} marked as a deposit, ${r2.changes || 0} as an instalment.`);
  } catch (e) { console.warn('Dress payments could not be marked:', e.message); }

  const { fixAttendanceTz, pruneAttendanceBefore } = require('./fix-attendance-tz');
  // Shifts from before the studio began keeping this properly, cleared at the
  // owner's instruction. Once, for this date — the key below says it is done.
  // Only when PRUNE_ATTENDANCE_BEFORE is set on purpose: it used to default to
  // 2026-10-01, so any database without the key — a restore, a new host — lost
  // every earlier day the moment the server started.
  try {
    const cut = process.env.PRUNE_ATTENDANCE_BEFORE;
    const p = cut ? await pruneAttendanceBefore(db, cut) : { deleted: 0 };
    if (p.deleted) {
      console.log(`Attendance: removed ${p.deleted} row(s) dated before ${p.before}.`);
      for (const w of p.perPerson) console.log(`  ${w.name || 'unknown'}: ${w.n} day(s), ${w.first} to ${w.last}`);
    }
  } catch (e) {
    console.warn('Old attendance could not be cleared:', e.message);
  }
  try {
    const r = await fixAttendanceTz(db, process.env.STUDIO_TZ || 'Africa/Cairo');
    if (r.corrected) console.log(`Attendance: ${r.corrected} shift(s) moved onto the studio's clock.`);
    for (const s of r.skipped) {
      console.warn(`Attendance row ${s.id} (${s.date}) would cross midnight once corrected — left as it is: in ${s.check_in}, out ${s.check_out}.`);
    }
    for (const s of (r.odd || [])) {
      console.warn(`Attendance row ${s.id} (${s.date}) still ends before it starts — in ${s.check_in}, out ${s.check_out}. Worth checking by hand.`);
    }
  } catch (e) {
    // A timesheet that cannot be corrected is still a timesheet; do not take the
    // whole app down over it.
    console.warn('Attendance times could not be corrected:', e.message);
  }

  // The studio's day ends at seven, not eight. It was set to eight when nobody
  // was relying on it, and the figure decides when overtime starts — so an hour
  // of every evening was going unpaid. Corrected once, and only if it still says
  // what it was set to then: a value chosen since is somebody's decision.
  try {
    const flag = await db.prepare("SELECT value FROM settings WHERE key = 'shift_end_fixed'").get();
    if (!flag) {
      const cur = await db.prepare("SELECT value FROM settings WHERE key = 'check_out_time'").get();
      if (cur && cur.value === '20:00') {
        await db.prepare("UPDATE settings SET value = '19:00' WHERE key = 'check_out_time'").run();
        console.log("Studio hours: the working day now ends at 19:00, not 20:00.");
      }
      await db.prepare("INSERT INTO settings (key,value) VALUES ('shift_end_fixed','19:00') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
      // The hours written into a job title said eight as well, and are what the
      // staff screen shows under a name.
      const r = await db.prepare("UPDATE users SET job_title = replace(job_title,'8 PM','7 PM') WHERE job_title LIKE '%8 PM%'").run();
      if (r.changes) console.log(`Job titles: ${r.changes} updated to read 7 PM.`);
    }
  } catch (e) {
    console.warn('Studio hours could not be corrected:', e.message);
  }

  // Somebody should be able to see what they are paid. Their salary screen was
  // switched off for them before it had anything worth reading on it; now it
  // carries the month's working and the payslip, and the studio has asked twice
  // for them to have it. Switched on once — the flag means hiding it again
  // later stays hidden, because that would be a decision.
  try {
    const flag = await db.prepare("SELECT value FROM settings WHERE key = 'own_salary_visible_2026_10'").get();
    if (!flag) {
      const r = await db.prepare("DELETE FROM role_perms WHERE page IN ('mysalary','myrequests','me') AND role IN ('staff','manager')").run();
      await db.prepare("INSERT INTO settings (key,value) VALUES ('own_salary_visible_2026_10',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(new Date().toISOString());
      if (r.changes) console.log(`Own salary: ${r.changes} permission(s) cleared — staff can see their own record.`);
    }
  } catch (e) {
    console.warn('Own-salary permission could not be set:', e.message);
  }

  // Two headings the studio spends under that the first list of types did not
  // have. Added once, and the flag means deleting one later keeps it deleted —
  // a type taken off the list is a decision, not something to put back every
  // time the app starts.
  try {
    const flag = await db.prepare("SELECT value FROM settings WHERE key = 'expense_types_2026_10'").get();
    if (!flag) {
      let added = 0;
      for (const name of ['Coffee corner', 'Cleaning']) {
        const r = await db.prepare('INSERT INTO expense_types (name) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM expense_types WHERE name = ?)').run(name, name);
        added += Number(r.changes || 0);
      }
      await db.prepare("INSERT INTO settings (key,value) VALUES ('expense_types_2026_10',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(new Date().toISOString());
      if (added) console.log(`Studio costs: ${added} type(s) added — Coffee corner, Cleaning.`);
    }
  } catch (e) {
    console.warn('Expense types could not be added:', e.message);
  }

  // Wages are the studio's biggest running cost, and until now they were kept
  // only on the salary records — so the studio costs read low by exactly the
  // payroll. From here a salary payment writes its own cost; this puts the ones
  // already sent in beside them, dated to the month they were for, so the
  // monthly figures are whole. Once only: the flag means a cost deleted on
  // purpose afterwards stays deleted.
  try {
    const flag = await db.prepare("SELECT value FROM settings WHERE key = 'salary_costs_2026_10'").get();
    if (!flag) {
      await db.prepare('INSERT INTO expense_types (name) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM expense_types WHERE name = ?)').run('Salaries', 'Salaries');
      const pays = await db.prepare(`SELECT s.id, s.user_id, s.month, s.amount, s.created_at, u.name
        FROM salary_payments s JOIN users u ON u.id = s.user_id
        WHERE NOT EXISTS (SELECT 1 FROM expenses e WHERE e.salary_payment_id = s.id)`).all();
      for (const p of pays) {
        // the month it was for, not the day it was sent: a September wage is a
        // September cost, however late it went out
        const m = String(p.month || '').slice(0, 7);
        const date = /^\d{4}-\d{2}$/.test(m)
          ? new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).toISOString().slice(0, 10)
          : String(p.created_at || '').slice(0, 10) || null;
        await db.prepare('INSERT INTO expenses (type,amount,date,note,salary_payment_id) VALUES (?,?,?,?,?)')
          .run('Salaries', p.amount || 0, date, `${p.name}${m ? ' · ' + m : ''} salary`, p.id);
      }
      await db.prepare("INSERT INTO settings (key,value) VALUES ('salary_costs_2026_10',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(new Date().toISOString());
      if (pays.length) console.log(`Studio costs: ${pays.length} salary payment(s) written in as costs.`);
    }
  } catch (e) {
    console.warn('Salaries could not be written into the studio costs:', e.message);
  }

  // Months written the other way round — 09-2026 for September 2026. Nothing
  // recognises those: the notification could not name the month, the studio cost
  // was dated to the day it was sent rather than the month it was for, and her
  // own salary screen could not find it. Turned round once, with the cost it
  // wrote put right beside it.
  // Deliberately NOT behind a flag. Turning a month round is idempotent — one
  // already the right way round maps to itself and is skipped — so running it
  // every start makes it self-healing: a row that arrives wrong by any route,
  // or one a single pass missed, is put right on the next boot rather than
  // staying wrong for good because a flag said the job was done.
  try {
    const rows = await db.prepare(`SELECT s.id, s.month, s.user_id, u.name
      FROM salary_payments s JOIN users u ON u.id = s.user_id
      WHERE s.month IS NOT NULL AND s.month <> ''`).all();
    let fixed = 0; const stuck = [];
    for (const r of rows) {
      const m = normMonth(r.month);
      if (!m) { stuck.push(`${r.name}: "${r.month}"`); continue; }
      if (m === r.month) continue;
      await db.prepare('UPDATE salary_payments SET month=? WHERE id=?').run(m, r.id);
      const date = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).toISOString().slice(0, 10);
      await db.prepare('UPDATE expenses SET date=?, note=? WHERE salary_payment_id=?')
        .run(date, `${r.name} · ${m} salary`, r.id);
      fixed += 1;
    }
    if (fixed) console.log(`Salaries: ${fixed} month(s) written the wrong way round were turned round.`);
    if (stuck.length) console.warn(`Salaries: ${stuck.length} month(s) in no shape to read: ${stuck.join(', ')}`);
  } catch (e) {
    console.warn('Salary months could not be put right:', e.message);
  }

  // The same wage, the same month, the same figure to the piastre, entered
  // twice: that is a second tap on Send, never two payments. Nobody should have
  // to go and tell the app that one by one, so the earlier one is kept and the
  // rest go, and the studio cost each wrote goes with it.
  //
  // Bounded by a date, not by a flag. A flag is the wrong shape for this: set it
  // on a boot where the rows were not there to see — a fresh database, a restart
  // that came first — and the job is closed for good with the duplicates still
  // in. A cutoff can be run on every boot instead, and is still perfectly safe,
  // because from the release below a second payment for a month can only be made
  // on purpose, and nothing made after it is ever touched.
  const DUP_CUTOFF = '2026-10-03';
  // ...but run on every boot it also deleted genuine payments: two equal halves
  // of one month, or rows a restore had just put back. So it runs until it has
  // once seen the rows it was written for, and then never again.
  const dupDone = await db.prepare("SELECT value FROM settings WHERE key = 'salary_dups_cleared'").get();
  if (!dupDone) try {
    const rows = await db.prepare(`SELECT s.id, s.user_id, s.month, s.amount, s.created_at, u.name
      FROM salary_payments s JOIN users u ON u.id = s.user_id
      WHERE s.month IS NOT NULL AND s.month <> '' AND s.created_at < ?
      ORDER BY s.created_at, s.id`).all(DUP_CUTOFF);
    const seen = new Map(); const drop = [];
    for (const r of rows) {
      // to the piastre, and on the month as it is meant rather than as it is spelt
      const key = `${r.user_id}|${normMonth(r.month) || r.month}|${Math.round((r.amount || 0) * 100)}`;
      if (seen.has(key)) drop.push({ ...r, kept: seen.get(key) });
      else seen.set(key, r.id);
    }
    for (const d of drop) {
      await db.prepare('DELETE FROM salary_payments WHERE id=?').run(d.id);
      await db.prepare('DELETE FROM expenses WHERE salary_payment_id=?').run(d.id);
      console.log(`  dropped a repeat of ${d.name}'s ${normMonth(d.month) || d.month} salary (${d.amount}), keeping #${d.kept}`);
    }
    if (drop.length) console.log(`Salaries: ${drop.length} salary/salaries entered twice over were cleared.`);
    // Done for good once the old rows have been looked at (an empty database has
    // none yet, so the job stays open until they arrive).
    if (rows.length) await db.prepare("INSERT INTO settings (key,value) VALUES ('salary_dups_cleared',?) ON CONFLICT(key) DO NOTHING").run(new Date().toISOString());
  } catch (e) {
    console.warn('Repeated salaries could not be cleared:', e.message);
  }

  // Last, deliberately: months kept on paper go in after the old rows have been
  // cleared and the clock put right, so nothing just loaded is swept up by
  // either. Their times are already the studio's, and marked as such.
  // Only with APPLY_IMPORTS=1: the files write and remove rows by fixed id, which
  // on any other database (a new host, a restore) are somebody else's rows.
  // Every file in imports/ has already been applied on the studio's database.
  if (process.env.APPLY_IMPORTS === '1') try {
    const { applyImports } = require('./apply-imports');
    for (const d of await applyImports(db)) {
      console.log(`Imported ${d.file}: ${d.written} row(s) added${d.skipped ? `, ${d.skipped} already there` : ''}${d.removed ? `, ${d.removed} removed` : ''}${d.copied ? `, ${d.copied} photo(s) put in place` : ''}.`);
    }
  } catch (e) {
    console.warn('Recorded months could not be imported:', e.message);
  }

})();

// Nobody awaits this at load time, and an unhandled rejection takes the process
// with it — so it is marked handled here. Whoever awaits it still gets the error.
ready.catch(() => {});

module.exports = { db, ready, hashPassword, verifyPassword, verifyPasswordAsync, DB_PATH, normMonth, carryRolePerms };
