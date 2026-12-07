// Who may do what — Odoo style. The app is split into apps; every person has
// one level per app. Their role fills in the usual levels (the preset); the
// admin can then change any app for that one person. The server checks these
// levels on every request (see ROUTES in access.js), and the menu reads the
// same rights, so what a person sees and what the server allows never differ.

const APPS = {
  me: { label: 'Me', icon: '👤', note: 'My day, check in/out, my salary, payslips, requests, advances, my float, profile' },
  academy: { label: 'Academy', icon: '🎓', note: 'Students, rounds, courses, academy fees' },
  classroom: { label: 'Classroom', icon: '📚', note: 'Videos, homework, quizzes, notes' },
  dresses: { label: 'Dresses', icon: '👗', note: 'Dresses, fittings, photos, collections, open work, owed, sales, using stock on a dress' },
  hr: { label: 'HR', icon: '🧑‍🤝‍🧑', note: 'Staff list, attendance, leaves, absences, manual-log requests' },
  payroll: { label: 'Payroll', icon: '💵', note: 'Salaries, salary payments, advances, settlements' },
  finance: { label: 'Finance', icon: '📊', note: 'Expenses, floats, the books, bulk costs' },
  purchases: { label: 'Purchases', icon: '🛒', note: 'Purchases, vendors, stock' },
  feed: { label: 'Feed', icon: '📰', note: 'Dalia posts, About page' },
  messages: { label: 'Messages', icon: '💬', note: 'Chats, help threads' },
  settings: { label: 'Settings', icon: '⚙️', note: 'Members, rights, studio settings, backup' },
};
// lowest to highest; each level includes everything below it
const LEVELS = ['none', 'own', 'view', 'edit', 'approve', 'full'];
const LEVEL_LABELS = { none: 'None', own: 'Own', view: 'View', edit: 'Edit', approve: 'Approve', full: 'Full' };

const all = (lv) => Object.fromEntries(Object.keys(APPS).map((a) => [a, lv]));
// What each role could do before rights existed, so nobody loses anything.
const PRESETS = {
  admin: { apps: all('full'), clients: true, money: true },
  manager: {
    apps: { ...all('none'), me: 'own', academy: 'edit', classroom: 'edit', dresses: 'edit', purchases: 'edit', feed: 'edit', messages: 'edit' },
    clients: true, money: false,
  },
  staff: {
    apps: { ...all('none'), me: 'own', academy: 'view', classroom: 'view', dresses: 'view', feed: 'view', messages: 'edit' },
    clients: false, money: false,
  },
  // dresses 'own': a client who becomes a student keeps her own dress and its
  // thread, as before; with no dress of her own the list is simply empty.
  trainee: { apps: { ...all('none'), me: 'own', classroom: 'own', dresses: 'own', feed: 'view', messages: 'own' }, clients: false, money: false },
  customer: { apps: { ...all('none'), me: 'own', dresses: 'own', feed: 'view', messages: 'own' }, clients: false, money: false },
  visitor: { apps: { ...all('none'), me: 'own', feed: 'view', messages: 'own' }, clients: false, money: false },
};
const ROLES = Object.keys(PRESETS);

// The studio's old "hide this section from a role" switches, carried over once
// by db.js and kept in settings as a lower level for that role. They are laid
// on the preset itself, so a manager added next year is kept out of Purchases
// just like the managers there on the day of the change. The admin is never
// lowered, and everyone keeps her own corner (me). A switch could only ever
// hide, so a stored value is never allowed to raise a role above its preset.
function applyRoleOverrides(o) {
  if (!o || typeof o !== 'object') return;
  for (const [role, apps] of Object.entries(o)) {
    if (!PRESETS[role] || role === 'admin' || !apps || typeof apps !== 'object') continue;
    for (const [a, lv] of Object.entries(apps)) {
      if (APPS[a] && a !== 'me' && LEVELS.includes(lv)
        && LEVELS.indexOf(lv) < LEVELS.indexOf(PRESETS[role].apps[a])) PRESETS[role].apps[a] = lv;
    }
  }
}

function presetFor(role) {
  const p = PRESETS[role] || PRESETS.visitor;
  return { apps: { ...p.apps }, clients: p.clients, money: p.money };
}

// Stored per person in users.rights as JSON; NULL = exactly the role preset.
// Only valid apps/levels survive, anything missing falls back to the preset.
function cleanRights(raw, role) {
  const base = presetFor(role);
  let r = raw;
  if (typeof r === 'string') { try { r = JSON.parse(r); } catch { r = null; } }
  if (!r || typeof r !== 'object') return base;
  const apps = { ...base.apps };
  if (r.apps && typeof r.apps === 'object') {
    for (const [a, lv] of Object.entries(r.apps)) if (APPS[a] && LEVELS.includes(lv)) apps[a] = lv;
  }
  return {
    apps,
    clients: typeof r.clients === 'boolean' ? r.clients : base.clients,
    money: typeof r.money === 'boolean' ? r.money : base.money,
  };
}

// The rights a person actually has. An admin always has everything, whatever
// is stored, so the studio can never be locked out of its own app.
function effectiveRights(user) {
  if (!user) return null;
  if (user.role === 'admin') return presetFor('admin');
  const r = cleanRights(user.rights, user.role);
  r.apps.me = 'own'; // everyone has their own corner
  return r;
}

const rank = (lv) => LEVELS.indexOf(lv);
// The level a person has in an app ('none' when signed out).
function level(user, app) {
  if (!user) return 'none';
  const r = user._rights || (user._rights = effectiveRights(user));
  return (r && r.apps[app]) || 'none';
}
// At least this level in this app?
function can(user, app, lv) { return rank(level(user, app)) >= rank(lv); }
// Exactly 'own': sees and touches only their own rows in that app.
function onlyOwn(user, app) { return level(user, app) === 'own'; }
function seesClients(user) { const r = user && (user._rights || (user._rights = effectiveRights(user))); return !!(r && r.clients); }
function seesMoney(user) { const r = user && (user._rights || (user._rights = effectiveRights(user))); return !!(r && r.money); }

// What the rights screen needs to draw itself.
function meta() {
  return { apps: APPS, levels: LEVELS, level_labels: LEVEL_LABELS, presets: PRESETS, roles: ROLES };
}

module.exports = { APPS, LEVELS, LEVEL_LABELS, PRESETS, ROLES, applyRoleOverrides, presetFor,cleanRights, effectiveRights, level, can, onlyOwn, seesClients, seesMoney, meta };
