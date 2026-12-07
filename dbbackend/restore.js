'use strict';
// Putting a backup back. Used by the Restore button in the app and by
// restore-backup.js on a terminal, so both behave identically.
const { db, carryRolePerms } = require('./db');

// Not a hash of anything: verifyPassword splits on ":" and compares, so nothing
// a person can type will ever match. The account exists but cannot be signed in
// to until an admin sets a real password.
const NEEDS_RESET = 'restored:needs-a-new-password';

// Parents before children: a fitting cannot be restored before its dress. Any
// table in the file that is not named here is restored afterwards, in file order.
const ORDER = [
  'settings', 'rounds', 'groups', 'users', 'enrollments', 'vendors', 'expense_types', 'stock_items',
  'dresses', 'dress_fittings', 'dress_images', 'dress_updates', 'dress_payments',
  'purchase_invoices', 'purchase_lines', 'stock_moves', 'expenses', 'expense_dresses', 'dress_hours', 'payments', 'reminders',
  'videos', 'homeworks', 'submissions', 'submission_images', 'quizzes', 'quiz_questions',
  'quiz_attempts', 'notes', 'dalia_posts', 'dalia_media', 'salaries', 'salary_payments',
  'absences', 'advances', 'adjustments', 'attendance', 'attendance_requests', 'leaves',
];

// A backup taken through the API carries the app's shape, not the database's: a
// dress arrives with its fittings and photos inside it, an invoice with its
// items, the settings as one object. Pull those apart into the rows they came
// from. A backup taken from Configuration → Backup is already table-shaped and
// passes through untouched.
function tablesFrom(raw) {
  if (raw && raw.tables && typeof raw.tables === 'object') return { ...raw.tables };
  const tables = { ...raw };
  delete tables.exported_at;

  const unnest = (key, childKey, childTable, fk) => {
    if (!Array.isArray(tables[key])) return;
    const kids = [];
    tables[key] = tables[key].map((row) => {
      for (const kid of (row[childKey] || [])) kids.push({ ...kid, [fk]: kid[fk] ?? row.id });
      const { [childKey]: _drop, ...rest } = row;
      return rest;
    });
    if (kids.length) tables[childTable] = (tables[childTable] || []).concat(kids);
  };
  unnest('dresses', 'fittings', 'dress_fittings', 'dress_id');
  unnest('dresses', 'images', 'dress_images', 'dress_id');
  unnest('purchases', 'lines', 'purchase_lines', 'invoice_id');
  if (Array.isArray(tables.purchases)) { tables.purchase_invoices = tables.purchases; delete tables.purchases; }

  if (tables.settings && !Array.isArray(tables.settings)) {
    tables.settings = Object.entries(tables.settings).map(([key, value]) => ({ key, value: String(value ?? '') }));
  }
  const rename = { 'expense-types': 'expense_types', 'salary-payments': 'salary_payments', dalia: 'dalia_posts' };
  for (const [from, to] of Object.entries(rename)) {
    if (tables[from]) { tables[to] = tables[from]; delete tables[from]; }
  }
  // Figures the server works out on the fly, not columns
  for (const v of (tables.vendors || [])) { delete v.purchases_total; delete v.expenses_total; delete v.total; }
  for (const i of (tables.purchase_invoices || [])) { delete i.total; delete i.vendor_name; }
  // Stock: an API-shaped backup carries the shelf as GET /api/stock gives it.
  if (Array.isArray(tables.stock) && !tables.stock_items) { tables.stock_items = tables.stock; }
  delete tables.stock;
  for (const l of (tables.purchase_lines || [])) { delete l.stock_item_name; delete l.unit; delete l.dress_name; }
  for (const i of (tables.stock_items || [])) {
    for (const k of ['low', 'avg_cost', 'bought_qty', 'used_qty', 'written_off_qty', 'used_on_dresses', 'moves']) delete i[k];
  }
  delete tables.about; // part of settings, not a table of its own
  return tables;
}

async function planFor(tables) {
  // One round trip for the table list, rather than one per table in the file.
  const have = new Set((await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()).map((r) => r.name));
  // Sign-in material (sessions, login codes) is never put back, even from an
  // older backup that still carried it.
  const SECRET = new Set(['sessions', 'otps', 'webauthn_challenges', 'auth_throttle']);
  const present = new Set(Object.keys(tables).filter((t) => !SECRET.has(t) && Array.isArray(tables[t]) && tables[t].length));
  return [...ORDER.filter((t) => present.has(t)), ...[...present].filter((t) => !ORDER.includes(t))].filter((t) => have.has(t));
}

// Rows whose id is already used are skipped, so restoring twice is safe and
// restoring onto a database that has moved on cannot overwrite newer work.
// replace:true overwrites those rows instead.
// by: who is restoring (a user id, or null from the terminal), for the rights log.
async function restore(raw, { replace = false, by = null } = {}) {
  const tables = tablesFrom(raw);
  const plan = await planFor(tables);
  if (!plan.length) return { tables: [], written: 0, skipped: 0, needPassword: 0 };

  let written = 0, skipped = 0;
  const perTable = [];
  await db.transaction(async (tx) => {
    for (const t of plan) {
      // Only columns this database actually has — a backup from an older version
      // will not carry the newer ones, and must still restore.
      const cols = (await db.prepare(`PRAGMA table_info(${t})`).all()).map((c) => c.name);
      let w = 0;
      for (const row of tables[t]) {
        // Overwriting a person who is already here: everything but her password.
        // A backup has no passwords, so a plain REPLACE locked out every account
        // it touched, the admin's included.
        const cur = t === 'users' && replace && row.id != null
          ? await tx.prepare('SELECT role, rights FROM users WHERE id=?').get(row.id) : null;
        if (cur) {
          // A backup from before rights existed has no rights column. If it puts
          // her old role back, her stored extras were written against the other
          // role's preset, so they go, as they do on PUT /api/users/:id.
          if (row.rights === undefined && row.role !== undefined && row.role !== cur.role && cur.rights != null) row.rights = null;
          const upd = cols.filter((c) => c !== 'id' && c !== 'password_hash' && row[c] !== undefined);
          if (upd.length) {
            const vals = upd.map((c) => (row[c] !== null && typeof row[c] === 'object' ? JSON.stringify(row[c]) : row[c]));
            const r = await tx.prepare(`UPDATE users SET ${upd.map((c) => c + '=?').join(',')} WHERE id=?`).run(...vals, row.id);
            if (r.changes) { written++; w++; } else skipped++;
            // What a person may do changed without anyone using the rights
            // screen: the rights history must still say so.
            if (row.rights !== undefined) {
              const now = row.rights !== null && typeof row.rights === 'object' ? JSON.stringify(row.rights) : row.rights;
              if ((now ?? null) !== (cur.rights ?? null)) {
                await tx.prepare('INSERT INTO rights_log (user_id,changed_by,old_rights,new_rights) VALUES (?,?,?,?)').run(row.id, by, cur.rights ?? null, now ?? null);
              }
            }
          }
          continue;
        }
        // A backup never carries password hashes, and the column cannot be null:
        // without something here every person in the file is dropped on the floor.
        if (t === 'users' && row.password_hash === undefined) row.password_hash = NEEDS_RESET;
        const use = cols.filter((c) => row[c] !== undefined);
        if (!use.length) continue;
        // The rights history is only ever added to: a backup never rewrites it.
        const sql = `INSERT OR ${replace && t !== 'rights_log' ? 'REPLACE' : 'IGNORE'} INTO ${t} (${use.join(',')}) VALUES (${use.map(() => '?').join(',')})`;
        // Nested objects (a dress's measurements) are stored as their JSON text.
        const vals = use.map((c) => (row[c] !== null && typeof row[c] === 'object' ? JSON.stringify(row[c]) : row[c]));
        const r = await tx.prepare(sql).run(...vals);
        if (r.changes) { written++; w++; } else skipped++;
      }
      perTable.push({ table: t, inFile: tables[t].length, written: w });
    }
  });
  // An old backup carries the old "hide from a role" switches. They are turned
  // into rights only once at start-up, and on a fresh database that has already
  // happened with nothing to convert, so do it again for what just came back.
  const rp = perTable.find((x) => x.table === 'role_perms');
  if (rp && rp.written) {
    try { await carryRolePerms(); } catch (e) { console.warn('Restored section switches could not be carried over:', e.message); }
  }
  // The shelf's cached qty/value are rebuilt from the moves that are really
  // there now (a restore onto a database that moved on skips taken ids).
  if (perTable.some((x) => (x.table === 'stock_moves' || x.table === 'stock_items') && x.written)) {
    try { await recomputeStock(); } catch (e) { console.warn('Stock totals could not be rebuilt:', e.message); }
  }
  const needPassword = (await db.prepare('SELECT COUNT(*) c FROM users WHERE password_hash = ?').get(NEEDS_RESET)).c;
  return { tables: perTable, written, skipped, needPassword };
}

// Every stock item's qty and value, put back to what its moves add up to.
// The moves are the truth; the item row is a cache kept so one row can be
// locked when stock goes out (server.js, section STOCK). Run after a restore
// and by the tests; with a transaction object it runs inside that.
async function recomputeStock(tx) {
  const q = tx || db;
  const have = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('stock_items','stock_moves')").all();
  if (have.length < 2) return { items: 0 };
  const r = await q.prepare(`UPDATE stock_items SET
      qty = ROUND(COALESCE((SELECT SUM(m.qty) FROM stock_moves m WHERE m.item_id = stock_items.id), 0), 3),
      value = ROUND(COALESCE((SELECT SUM(m.value) FROM stock_moves m WHERE m.item_id = stock_items.id), 0), 2)`).run();
  // an empty shelf is worth nothing, whatever piastre the rounding left behind
  await q.prepare('UPDATE stock_items SET value = 0 WHERE ABS(qty) < 0.0005').run();
  return { items: r.changes };
}

module.exports = { restore, tablesFrom, planFor, NEEDS_RESET, recomputeStock };
