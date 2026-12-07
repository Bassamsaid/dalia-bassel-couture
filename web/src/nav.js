/* The four buttons along the bottom, the same four the app in service shows:
   Apps · Check in (or her dresses, or the feed) · Messages · Me. Kept in step
   with bottomItems() in public/app.js, so going from one app to the other never
   moves a button from under her thumb. The third of each is the name of its
   line icon in the one icon set (ICONS in public/app.js), the same icon there.
   Every one but Check in is still answered by the app in service, which is
   what `legacy` marks. */
const TEAM = ['admin', 'manager', 'staff'];
export const isTeam = (user) => !!user && TEAM.includes(user.role);

/* Her level in one app, read from the rights the server sent with her. An
   older server that sends none: the team gets the inbox, everybody else Help —
   what their roles give them — so the bar still matches the app in service. */
const LEVELS = ['none', 'own', 'view', 'edit', 'approve', 'full'];
function can(user, app, lv) {
  const r = user && user.rights;
  let have;
  if (r && r._all) have = 'full';
  else if (r && r.apps) have = r.apps[app] || 'none';
  else have = app === 'messages' && !isTeam(user) ? 'own' : 'view';
  return LEVELS.indexOf(have) >= LEVELS.indexOf(lv || 'own');
}

/* The few pages the bar can point at, opened by the same rules as
   pageAllowed() in public/app.js — so a button she cannot open is not drawn,
   just as it is not drawn there. */
function allowed(user, page) {
  const r = user && user.role;
  const team = isTeam(user);
  if (page === 'mycheck') return team;
  if (page === 'myattendance') return team || r === 'trainee';
  if (page === 'mydresses') return r !== 'visitor' && can(user, 'dresses', 'own');
  if (page === 'feed') return can(user, 'feed', 'view');
  if (page === 'me') return team;
  return true;
}

export function bottomItems(user) {
  const r = user && user.role;
  const team = isTeam(user);
  const second = team ? ['mycheck', 'Check in', 'clock']
    : r === 'trainee' ? ['myattendance', 'Check in', 'clock', { legacy: true }]
      : r === 'customer' ? ['mydresses', 'My dresses', 'dress', { legacy: true }]
        : ['feed', 'Feed', 'sparkles', { legacy: true }];
  // Messages goes by her right, not her role, as appLabel()/goAlias() do: the
  // inbox for whoever may read it (View or more), Help — and called Help — for
  // whoever has only her own conversation, and no button at all for nobody.
  const inbox = can(user, 'messages', 'view');
  const help = can(user, 'messages', 'own');
  const items = [
    ['apps', 'Apps', 'grid-2x2', { legacy: true }],
    second,
    [inbox ? 'chats' : 'help', inbox ? 'Messages' : 'Help', 'message-circle', { legacy: true }],
    [team ? 'me' : 'profile', 'Me', 'user', { legacy: true }],
  ];
  return items.filter(([k]) => k === 'apps' || k === 'profile'
    || (k === 'chats' ? inbox : k === 'help' ? help : allowed(user, k)));
}

/* A screen not written here yet is answered by the app in service, at its own
   address. Nobody is left in front of a page that does not exist. */
export const legacyUrl = (page) => '/?page=' + encodeURIComponent(page);
