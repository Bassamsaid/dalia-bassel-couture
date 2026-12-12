'use strict';
/* Dalia Bassel Couture — STUDENT / STAFF / CLIENT pages + role dispatch */

/* ============ MY PROFILE (all roles) ============ */
PAGES.profile = async (c) => {
  const u = state.user;
  window._pfAvatar = undefined; // undefined = photo unchanged
  // The person's name keeps the brand serif (it is a name, not a figure); the
  // sizes live in styles.css (.pf-*) so this card matches every other screen.
  c.innerHTML = title('My profile', '') + `
    <div class="card pf-card">
      <div id="pfBigAv" class="pf-big-av">${u.avatar ? `<img src="${esc(mediaUrl(u.avatar))}" alt=""/>` : esc(initials(u.name))}</div>
      <button class="btn ghost sm" onclick="changeAvatar()">${ic('camera', 16, 'ic-lead')}Change photo</button>
      <div class="pf-name serif">${esc(u.name)}</div>
      <div class="muted">${roleLabel(u.role)}${u.email ? ' · ' + esc(u.email) : ''}</div>
    </div>
    <div class="card">
      <label>Name</label><input id="pfName" value="${esc(u.name)}" />
      <label>Phone</label><input id="pfPhone" type="tel" inputmode="tel" value="${esc(u.phone || '')}" />
      <label for="pfPass">New password (optional)</label><input id="pfPass" type="password" autocomplete="new-password" placeholder="at least 8 characters" oninput="document.getElementById('pfCurWrap').classList.toggle('hidden', !this.value)" />
      <div id="pfCurWrap" class="hidden"><label for="pfCur">Current password</label><input id="pfCur" type="password" autocomplete="current-password" placeholder="the one you sign in with now" /></div>
      <div class="form-acts"><button class="btn" onclick="saveProfile()">Save changes</button></div>
    </div>
    <div class="card hidden" id="pkCard">
      <div class="t-card">Devices that can sign you in</div>
      <div class="hint pf-hint">If one of these is lost or no longer yours, forget it here and it stops signing you in. Your password is unaffected.</div>
      <div id="pkList"></div>
      <div class="form-acts"><button class="btn ghost sm" onclick="passkeyRegister()">＋ Add this one too</button></div>
    </div>` + (typeof window.profileExtrasHtml === 'function' ? (() => { try { return window.profileExtrasHtml() || ''; } catch (e) { return ''; } })() : '');
  renderPasskeys();
};
// Only offered where the device can do it, and the list is what makes a lost
// phone something the owner can revoke on their own.
window.renderPasskeys = async () => {
  const card = document.getElementById('pkCard');
  if (!card) return;
  let keys = [];
  try { keys = await GET('/api/passkeys'); } catch (e) { keys = []; }
  // Nothing set up means nothing to manage. Turning Face ID on is offered by
  // itself, in one tap, at the moment the password is typed — a settings panel
  // sitting here saying "no device set up yet" only makes it look like a chore
  // somebody has to go and do.
  if (!keys.length) return;
  card.classList.remove('hidden');
  const list = document.getElementById('pkList');
  if (!list) return;
  list.innerHTML = keys.map((k) => listRow({
    icon: k.usable_here ? 'key' : 'alert',
    title: k.label || 'A device',
    sub: esc(k.usable_here
      ? (k.last_used ? 'Last used ' + fmtDay(k.last_used) : 'Not used yet')
      : 'Set up on the old address — it will not work here'),
    end: `<button class="btn ghost sm" onclick="forgetPasskey(${Number(k.id)})">Forget</button>`,
  })).join('');
};
window.forgetPasskey = async (id) => {
  if (!confirm('Forget this device?\n\nIt will no longer sign you in. Your password still works.')) return;
  try {
    await DEL(`/api/passkeys/${id}`);
    toast('Device forgotten');
    // If nothing is left for this address, stop leading the sign-in screen with
    // a button that would have nothing to offer.
    const left = await GET('/api/passkeys').catch(() => []);
    if (!left.some((k) => k.usable_here)) pkRemember(false);
    renderPasskeys();
  } catch (e) { toast(e.message, 'error'); }
};
window.changeAvatar = () => pickImage((b64) => cropImage(b64, 1, (cropped) => {
  window._pfAvatar = cropped;
  const el = document.getElementById('pfBigAv');
  if (el) el.innerHTML = `<img src="${cropped}" alt=""/>`;
}));
window.saveProfile = async () => {
  const body = { name: $('#pfName').value, phone: $('#pfPhone').value };
  if ($('#pfPass').value) { body.password = $('#pfPass').value; body.current_password = $('#pfCur').value; }
  if (window._pfAvatar !== undefined) body.avatar = window._pfAvatar;
  try { await PUT('/api/profile', body); } catch (e) { toast(e.message, 'error'); return; }
  state.user = (await GET('/api/me')).user;
  toast('Saved'); renderApp();
};

/* ---- the shared "home" nav key ----
   Home is the apps screen now, for everybody. The old role homes below stay
   callable for old links; "home" itself just shows the apps when they exist. */
PAGES.home = async (c) => {
  if (typeof PAGES.apps === 'function') return PAGES.apps(c);
  const r = state.user.role;
  if (r === 'admin') return PAGES.home_admin(c);
  if (r === 'staff' || r === 'manager') return PAGES.home_staff(c);
  if (r === 'visitor') return PAGES.dalia(c); // visitors only ever see the feed
  return PAGES.home_trainee(c);
};

/* ============ THE CARD ON TOP OF THE APPS SCREEN ============
   One card above the icons: today's check-in for the team and the students
   (the same doAttCheck the attendance screen uses, on the same records), her
   open dress for a client, nothing for a visitor. Students also get one small
   card under the icons: the next task due, or a payment coming up — read from
   the same lists their own screens use, never more than three requests in all.
   Never throws: anything going wrong just leaves the card out. */
/* The card's look lives in styles.css (.home-top, .ht-*): a slim plain card,
   a dot that says in or out, and one fuchsia button — not the big check-in ring
   squashed back down to a pill. */
function _homeCheckCard(att, label, slim) {
  window._myAtt = att;          // what doAttCheck and fixMyDay read
  const rec = att.find((a) => a.date === today());
  const st = (!rec || !rec.check_in) ? 'out' : (!rec.check_out ? 'in' : 'done');
  const value = st === 'out' ? 'Not checked in'
    : st === 'in' ? `Checked in ${esc(rec.check_in)}`
      : `${esc(rec.check_in)} – ${esc(rec.check_out)} · ${fmtDur(attMins(rec.check_in, rec.check_out))}`;
  const m = rec && rec.check_in ? dayMarks(rec) : null;
  const sub = m && m.late && st === 'in' ? `<div class="ht-s">Came in ${fmtDur(m.late)} late</div>` : '';
  const btn = st === 'done' ? `<span class="ht-btn done">${ic('check', 16)}Done</span>`
    : `<button type="button" class="ht-btn home-ck" onclick="event.stopPropagation();doAttCheck()">${st === 'out' ? 'Check in' : 'Check out'}</button>`;
  const page = _isTeam(state.user.role) ? 'mycheck' : 'myattendance';
  // the dot in front of the state: amber until she is in, green once she is
  // slim (the team): one 56 px bar, the state and the button, no overline —
  // the worklist under it is what the team's home is for
  return `<div class="home-top home-day is-${st}${slim ? ' slim' : ''}" role="button" tabindex="0" onclick="go(${jsq(page)})">
    <div class="ht-main">${slim ? '' : `<div class="ht-l">${esc(label)}</div>`}<div class="ht-v">${value}</div>${sub}</div>${btn}</div>`;
}
/* the small cards under the student's icons: one list row each, so they read
   like every other row (icon, line, line under it, ›) */
const _homeSmallCard = (icon, nm, sub, onclick) => `<div class="card list home-after">${listRow({ icon, titleHtml: nm, sub, onclick })}</div>`;
function _isTeam(r) { return r === 'admin' || r === 'manager' || r === 'staff'; }
function _isClientRole(r) { return r === 'client' || r === 'customer'; }

window.homeTopCard = async (c) => {
  window._homeAfter = '';
  try {
    const u = state.user;
    if (!u) return '';
    const r = u.role;
    // a visitor: the atelier's photograph and the two ways in
    if (r === 'visitor') return await _homeLookbook(true);
    if (_isTeam(r)) {
      // home_staff has no right of its own (always allowed), so only mycheck
      // decides; Dalia herself keeps no hours, so her home has no check-in bar
      // (the Check in tab is still there for her)
      if (r === 'admin' || !pageAllowed('mycheck')) return '';
      const att = await GET('/api/attendance?mine=1');
      return _homeCheckCard(att, 'Your day', true);
    }
    if (_isClientRole(r)) {
      if (!pageAllowed('mydresses')) return await _homeLookbook(false);
      const dresses = await GET('/api/dresses');
      window._custDresses = dresses;
      const open = dresses.filter((d) => d.status !== 'delivered');
      const d = open[0] || dresses[0];
      // no dress yet: the atelier's photograph, as a visitor sees it
      if (!d) return await _homeLookbook(false);
      return _homeDressCard(d, open.length);
    }
    // students: today's class, then one small line under the icons
    const canAtt = pageAllowed('myattendance');
    // at most three requests: the third is her payments when she has an
    // account to pay into, otherwise the quizzes (the old home showed both counts)
    const withPay = pageAllowed('mypay');
    const withQuiz = !withPay && pageAllowed('quizzes');
    const [att, hw, third] = await Promise.all([
      canAtt ? GET('/api/attendance?mine=1').catch(() => null) : null,
      pageAllowed('homework') ? GET('/api/homeworks').catch(() => []) : [],
      withPay ? GET('/api/reminders').catch(() => [])
        : withQuiz ? GET('/api/quizzes').catch(() => []) : [],
    ]);
    const rem = withPay ? third : [];
    const after = [];
    const pending = (hw || []).filter((h) => !h.my_submission)
      .sort((a, b) => String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')));
    const due = pending[0];
    // how many are waiting, not only the next one: the old home said "N still to hand in"
    const more = pending.length > 1 ? ` · ${pending.length} still to hand in` : '';
    if (due) after.push(_homeSmallCard('file-text', (due.due_date ? 'Task due ' + esc(fmtDay(due.due_date)) : 'Task to hand in') + more, esc(due.title || ''), "go('homework')"));
    const newQuiz = withQuiz ? (third || []).filter((q) => !q.my_attempt).length : 0;
    if (newQuiz) after.push(_homeSmallCard('file-text', `${newQuiz} new quiz${newQuiz === 1 ? '' : 'zes'}`, 'Waiting for you', "go('quizzes')"));
    const owe = (rem || []).filter((x) => !x.done)
      .sort((a, b) => String(a.due_date || '').localeCompare(String(b.due_date || '')))[0];
    if (owe) after.push(_homeSmallCard('credit-card', 'Payment due ' + esc(fmtDay(owe.due_date)), money(owe.amount) + (owe.note ? ' · ' + esc(owe.note) : ''), "go('mypay')"));
    window._homeAfter = after.join('');
    // the card goes above the icons, the small lines under them (PAGES.apps
    // puts `after` into #appsAfter)
    return { top: att ? _homeCheckCard(att, "Today's class") : '', after: window._homeAfter };
  } catch (e) {
    return '';
  }
};
/* ---- a client's dress, as a photograph ----
   Her own dress (the record her My dresses screen already reads): the cover
   picture 4:5 with what she wants to know laid over its foot — where it is,
   the next fitting (or the day it is ready) and what is left to pay. */
const _HOME_DRESS_ST = { open: 'In preparation', in_progress: 'In progress', delivered: 'Ready' };
// a focus point is only ever "x% y%" (the server keeps it that way)
const _focus = (v, dflt) => (/^\d{1,3}(\.\d+)?% \d{1,3}(\.\d+)?%$/.test(String(v || '')) ? String(v) : dflt);
function _homeDressCard(d, openCount) {
  const now = today();
  const next = (d.fittings || []).filter((f) => !f.done && String(f.fitting_date).slice(0, 10) >= now)
    .sort((a, b) => String(a.fitting_date).localeCompare(String(b.fitting_date)))[0];
  const bal = d.remaining != null ? Number(d.remaining) : (d.price != null ? Math.max(0, (d.price || 0) - (d.paid || 0)) : null);
  const file = d.cover_image || ((d.images || [])[0] || {}).image;
  const img = file ? `<img src="${esc(mediaUrl(file))}" alt="" style="object-position:${_focus(d.cover_pos, 'center 20%')}" loading="lazy" decoding="async">`
    : `<div class="ph-none">${ic('dress', 48)}</div>`;
  const facts = [
    next ? `<div><small>Next fitting</small><b>${esc(fmtDay(next.fitting_date))}</b></div>`
      : (d.delivery_date && d.status !== 'delivered' ? `<div><small>Ready by</small><b>${esc(fmtDay(d.delivery_date))}</b></div>` : ''),
    bal != null && (d.price || bal) ? `<div><small>Balance</small><b>${bal > 0 ? money0(bal) : `${ic('check', 16, 'ic-lead')}Paid`}</b></div>` : '',
  ].filter(Boolean).join('');
  const st = (_HOME_DRESS_ST[d.status] || String(d.status || '').replace(/_/g, ' '))
    + (d.unread ? ` · ${Number(d.unread)} new` : '');
  return `<div class="photo-card" role="button" tabindex="0" aria-label="Open your dress" onclick="window._openDressAfter=${Number(d.id)};go('mydresses')">${img}
      <div class="pc-over"><span class="pc-st">${esc(st)}</span>
        <div class="pc-t">${openCount > 1 ? `Your dresses (${Number(openCount)})` : 'Your dress'}</div>
        ${facts ? `<div class="pc-facts">${facts}</div>` : ''}</div></div>
    ${pageAllowed('help') ? `<div class="pc-acts"><button type="button" class="btn sec" onclick="go('help')">Message the atelier</button></div>` : ''}`;
}
window.homeDressCard = _homeDressCard;

/* ---- the atelier's photograph (visitors, and clients with no dress yet) ----
   The About page's picture first: Dalia chose it and saved where its focus
   is. Only when there is none, the newest picture in the Feed (when she may
   open the Feed). Two buttons under it start the right enquiry straight away. */
async function _homeLookbook(visitor) {
  const canFeed = pageAllowed('dalia');
  const [about, posts] = await Promise.all([
    GET('/api/about').catch(() => null),
    canFeed ? GET('/api/dalia').catch(() => []) : [],
  ]);
  let file = about && (about.home_image || about.image), pos = 'center 30%';
  if (file && about.img_pos) {
    const m = String(about.img_pos).trim().match(/^(\d{1,3}(?:\.\d+)?)%?\s+(\d{1,3}(?:\.\d+)?)%?$/);
    if (m) pos = `${Math.min(100, Number(m[1])).toFixed(1)}% ${Math.min(100, Number(m[2])).toFixed(1)}%`;
  }
  if (!file) {
    for (const p of posts || []) {
      const x = (p.media || []).find((y) => y.kind === 'image' && y.file);
      file = (x && x.file) || p.image;
      if (file) break;
    }
  }
  const open = canFeed ? "go('dalia')" : pageAllowed('about') ? "go('about')" : '';
  const img = file ? `<img src="${esc(mediaUrl(file))}" alt="From the atelier" style="object-position:${pos}" decoding="async">`
    : `<div class="ph-none">${ic('sparkles', 48)}</div>`;
  const help = pageAllowed('help');
  const acts = help ? `<div class="pc-acts">
      <button type="button" class="btn" onclick="askStudio('dress')">Book a consultation</button>
      ${visitor ? `<button type="button" class="btn sec" onclick="askStudio('course')">Join the next round</button>`
        : `<button type="button" class="btn sec" onclick="go('help')">Message the atelier</button>`}</div>` : '';
  return `<div class="photo-card bleed"${open ? ` role="button" tabindex="0" onclick="${open}"` : ''}>${img}
      <div class="pc-over"><span class="pc-st">From the atelier</span><div class="pc-t">Dalia Bassel</div>
        <div class="pc-sub">Haute couture and a design academy · Cairo</div></div></div>${acts}`;
}

/* ============ TODAY: the team's worklist on the home screen ============
   What needs her today, each row one tap from the screen that deals with it.
   Built only from lists this person's own screens already read, each asked
   for only when she may open that screen — so it never shows a figure or a
   name she could not see today:
     attendance requests to decide   /api/attendance-requests  (attreqs: HR approve)
     chats waiting for the studio    /api/chats, the inbox     (chats: messages view)
     overdue / due-soon dresses      /api/dresses              (dresses or mydresses)
     left to collect                 the same dresses          (owed: approve + money)
     materials running low           /api/stock/low            (stock: dresses or purchases view)
   A staff member gets her own dresses and the next date instead of the money.
   At most five rows; when nothing waits, one calm line. */
const _dayMs = 86400000;
const _isoDay = (s) => String(s || '').slice(0, 10);
const _daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / _dayMs);
const _addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * _dayMs).toISOString().slice(0, 10);
const _plural = (n, one, many) => `${Number(n)} ${n === 1 ? one : (many || one + 's')}`;
// the icon in its small tile at the start of a row (red for something late)
const _todayIc = (name, bad) => `<span class="lr-pic${bad ? ' is-bad' : ''}" aria-hidden="true">${ic(name, 20)}</span>`;
// a dress by its client's name, which only reaches someone allowed to know it;
// otherwise by its number, as her dress list shows it
const _dressWho = (d) => (d.customer_name ? `<bdi>${esc(String(d.customer_name).replace(/\s*-\s*$/, ''))}</bdi>` : `Dress #${Number(d.id)}`);
const _dressFirst = (d) => (d.customer_name ? `<bdi>${esc(String(d.customer_name).trim().split(/\s+/)[0])}</bdi>` : `#${Number(d.id)}`);
window.homeToday = async () => {
  const u = state.user;
  if (!u || !_isTeam(u.role)) return '';
  const dressPage = pageAllowed('dresses') ? 'dresses' : pageAllowed('mydresses') ? 'mydresses' : '';
  let failed = 0;
  const get = (url) => GET(url).catch(() => { failed++; return null; });
  const [dresses, reqs, chats, lowRow] = await Promise.all([
    dressPage ? get('/api/dresses') : null,
    pageAllowed('attreqs') ? get('/api/attendance-requests') : null,
    pageAllowed('chats') ? get('/api/chats') : null,
    // materials under their warning level (stock.js): '' when none is low
    pageAllowed('stock') && typeof window.lowStockTodayRow === 'function' ? window.lowStockTodayRow().catch(() => '') : '',
  ]);
  const rows = [];
  const now = today();
  // 1. forgotten check-ins and check-outs waiting for her decision
  const pend = Array.isArray(reqs) ? reqs.filter((x) => x.status === 'pending').length : 0;
  if (pend) rows.push(listRow({ avatar: _todayIc('clock'), title: `${_plural(pend, 'attendance request')} to approve`,
    sub: 'Forgotten check-ins and check-outs', onclick: "go('attreqs')" }));
  // 2. the studio's inbox: a thread is waiting when the client wrote last or
  //    something in it is unread (only the inbox view says who wrote last)
  const threads = chats && chats.studio && Array.isArray(chats.threads) ? chats.threads : [];
  const waiting = threads.filter((t) => t.status !== 'closed' && ((t.unread || 0) > 0 || (t.last_body != null && !Number(t.last_from_studio))));
  // Nothing on this screen may point at a door the team no longer has: with
  // Messages off, a line saying chats are waiting leads nowhere.
  if (waiting.length && appVisible('messages')) {
    const unread = waiting.reduce((a, t) => a + (Number(t.unread) || 0), 0);
    rows.push(listRow({ avatar: _todayIc('message-circle'), title: `${_plural(waiting.length, 'chat')} waiting for a reply`,
      sub: unread ? `${_plural(unread, 'new message')}` : 'The client wrote last', onclick: "go('chats')" }));
  }
  // 3. dresses: late first, then what is due in the next two weeks
  const all = Array.isArray(dresses) ? dresses : [];
  const staff = u.role === 'staff';
  const mine = all.filter((d) => d.assigned_to === u.id);
  const pool = staff && mine.length ? mine : all;
  const openD = pool.filter((d) => d.status !== 'delivered');
  const dated = openD.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(_isoDay(d.delivery_date)))
    .sort((a, b) => _isoDay(a.delivery_date).localeCompare(_isoDay(b.delivery_date)));
  const over = dated.filter((d) => _isoDay(d.delivery_date) < now);
  const go1 = dressPage ? (d) => (dressPage === 'dresses' && pageAllowed('dress') ? `openDress(${Number(d.id)})` : `window._openDressAfter=${Number(d.id)};go('mydresses')`) : () => '';
  const goList = dressPage ? `go(${jsq(dressPage)})` : '';
  // one or two late dresses each get a row; more than two: the latest one,
  // then one row for the rest
  over.slice(0, over.length > 2 ? 1 : 2).forEach((d) => {
    const n = _daysBetween(_isoDay(d.delivery_date), now);
    rows.push(listRow({ avatar: _todayIc('alert', true), titleHtml: `Overdue · ${_dressWho(d)}`,
      sub: `Was due ${esc(fmtDay(d.delivery_date))}${d.assignee_name && !staff ? ` · <bdi>${esc(String(d.assignee_name).trim().split(/\s+/)[0])}</bdi>` : ''}`,
      end: pillHtml(`${_plural(n, 'day')} late`, 'bad'), onclick: go1(d) }));
  });
  if (over.length > 2) rows.push(listRow({ avatar: _todayIc('alert', true), title: `${over.length - 1} more dresses overdue`,
    sub: over.slice(1, 4).map(_dressWho).join(' · '), onclick: goList }));
  const soonEnd = _addDays(now, 13);
  const soon = dated.filter((d) => _isoDay(d.delivery_date) >= now && _isoDay(d.delivery_date) <= soonEnd);
  if (staff) {
    // her own work: how many, and the next date
    const next = dated.find((d) => _isoDay(d.delivery_date) >= now);
    rows.push(listRow({ avatar: _todayIc('dress'), title: `${mine.length ? 'My dresses' : 'Open dresses'} (${openD.length})`,
      sub: next ? `Next due ${esc(fmtDay(next.delivery_date))}` : 'No delivery dates coming up', onclick: goList }));
  } else if (soon.length) {
    rows.push(listRow({ avatar: _todayIc('calendar'), title: `${soon.length} dress${soon.length === 1 ? '' : 'es'} due in 2 weeks`,
      sub: soon.slice(0, 3).map((d) => `${_dressFirst(d)} <b>${esc(fmtDay(d.delivery_date))}</b>`).join(' · '), onclick: goList }));
  }
  // 4. materials running low: one row, the first few by name, opens Stock
  if (lowRow) rows.push(lowRow);
  // 5. money still to come in — only for whoever opens the Owed screen
  if (!staff && pageAllowed('owed') && typeof dressRows === 'function') {
    const owing = dressRows(all).filter((d) => d.due > 0);
    const due = owing.reduce((a, d) => a + d.due, 0);
    if (due > 0) rows.push(listRow({ avatar: _todayIc('wallet'), title: 'Left to collect',
      sub: `${_plural(owing.length, 'client')} with a balance`, amount: money0(due), onclick: "go('owed')" }));
  }
  let body;
  if (rows.length) body = `<div class="card list">${rows.slice(0, 5).join('')}</div>`;
  // nothing could be read: say so, never "nothing waiting"
  else if (failed) body = errorBlock('Could not load what is waiting today.', 'go(state.page)');
  else body = `<div class="card today-calm">${empty('Nothing waiting', 'check', { sm: true, hint: 'Have a good day.' })}</div>`;
  return homeHead('Today', homeDateShort()) + body;
};

/* the extra cards for under the icons (students only); call after homeTopCard */
window.homeAfterCards = () => window._homeAfter || '';

/* ============ STUDENT HOME ============ */
PAGES.home_trainee = async (c) => {
  const u = state.user;
  const [pay, quizzes, hw, notes, rounds] = await Promise.all([
    GET('/api/payments'), GET('/api/quizzes'), GET('/api/homeworks'), GET('/api/notes'), GET('/api/rounds'),
  ]);
  const round = rounds.find((r) => r.id === u.round_id);
  const paid = pay.reduce((a, p) => a + (p.amount || 0), 0);
  const pendingHw = hw.filter((h) => !h.my_submission).length;
  const newQuiz = quizzes.filter((q) => !q.my_attempt).length;
  c.innerHTML = dressWatermark() + '<div class="home-lux">' + title(`Welcome, ${u.name}`, '') + `
    <div class="card">
      <div class="sec-title">Your round</div>
      ${round ? `<div class="t-card">${esc(round.name)}${round.number ? ' · Round ' + esc(round.number) : ''}</div>
        <div class="sub muted">${[round.start_date ? 'Starts ' + esc(fmtDay(round.start_date)) : '', round.description ? esc(round.description) : ''].filter(Boolean).join(' · ')}</div>`
    : empty('Not enrolled in a round yet', 'calendar', { sm: true })}
    </div>
    <div class="sec-title">Your academy</div>
    ${navList([
      ['myattendance', 'clock', 'Attendance', 'Check in & out'],
      ['courses', 'play', 'Courses', round ? esc(round.name) : 'No round yet'],
      ['homework', 'pen', 'Tasks', pendingHw ? `${big(pendingHw)} still to hand in` : 'All handed in'],
      ['quizzes', 'file-text', 'Quizzes', newQuiz ? `${big(newQuiz)} new` : 'Nothing new'],
      ['notes', 'pin', 'Notes', `${big(notes.length)} notes`],
      ['mypay', 'credit-card', 'Account', `${big(moneyText(paid))} paid`],
      ['help', 'message-circle', 'Customer service', 'Ask the studio'],
      ['about', 'info', 'About', 'The academy'],
    ].filter(([p]) => !isHidden(p)))}
    ${notes.length ? `<div class="sec-title">Latest notes</div>${notes.slice(0, 3).map((n) => `<div class="card"><div class="t-card">${esc(n.title)}</div>${n.body ? `<div class="note-body">${esc(n.body)}</div>` : ''}</div>`).join('')}` : ''}</div>`;
  runCounters(c);
};

/* ============ STUDENT SELF ATTENDANCE (check in/out) ============ */
PAGES.myattendance = async (c) => {
  const att = await GET('/api/attendance?mine=1');
  attScreen(c, att, 'My attendance');
};

/* ============ STUDENT COURSES (videos, read-only) ============ */
PAGES.courses_trainee = async (c) => {
  // server already scopes videos to the student's round (+ global); no type tabs for students
  // a record with no title, no file and no link has nothing to show — skip it
  // rather than draw an empty card
  const videos = (await GET('/api/videos')).filter((v) => v.title || v.file || v.url);
  // The server hands them over in teaching order, so the number beside each one
  // is simply its place in the list. It is there so she can see where the
  // course starts and how much of it is still ahead of her.
  c.innerHTML = title('My course', '') +
    (videos.length
      ? `<p class="hint page-intro">${videos.length} lesson${videos.length === 1 ? '' : 's'}, in the order they are taught.</p>`
        + videos.map((v, i) => `<div class="card lesson">
      <div class="lesson-h"><span class="lesson-n">${i + 1}</span><div class="t-card">${esc(v.title)}</div></div>
      ${v.description ? `<div class="note-body">${esc(v.description)}</div>` : ''}
      ${videoEmbed(v)}</div>`).join('')
      : empty('No videos in your course yet', 'play', 'Your teacher\'s videos will show here.'));
};

/* ============ STUDENT TASKS ============ */
PAGES.homework_trainee = async (c) => {
  const hw = await GET('/api/homeworks');
  window._hwList = hw;
  const overdue = (h) => h.due_date && !h.my_submission && new Date(h.due_date) < new Date(new Date().toDateString());
  c.innerHTML = pageHead('Tasks') +
    (hw.length ? hw.map((h) => {
      const sub = h.my_submission;
      const n = sub && sub.images ? sub.images.length : 0;
      return `<div class="card task-card">
      <div class="task-head">
        <div class="t-card">${esc(h.title)}</div>
        ${sub ? pillHtml('Handed in ✓', 'ok') : pillHtml(overdue(h) ? 'Late' : 'To do', overdue(h) ? 'bad' : 'warn')}
      </div>
      <div class="sub muted">${h.due_date ? 'Due ' + esc(fmtDay(h.due_date)) : 'No due date'}</div>
      ${h.measurements ? `<div class="hint">Measurements: ${esc(h.measurements)}</div>` : ''}
      ${h.instructions ? `<div class="hint">${esc(h.instructions)}</div>` : ''}
      ${sub ? `<div class="scan-strip">${sub.images.map((im) => `
            <img class="scan-thumb" src="${esc(mediaUrl(im.image))}" onclick="lightbox(${jsq(mediaUrl(im.image))})" alt=""/>`).join('')}
          </div>
          <div class="hint">${n} photo${n === 1 ? '' : 's'} · sent ${esc(fmtDay(sub.submitted_at))}${sub.grade ? ' · ' + esc(sub.grade) : ''}</div>
          ${sub.feedback ? `<div class="upd upd-studio task-fb"><div class="upd-h">Dalia's note</div><div class="upd-b">${esc(sub.feedback)}</div></div>` : ''}
          <div class="form-acts"><button class="btn sec" onclick="submitHw(${h.id})">Add or remove photos</button></div>`
        : `<div class="form-acts"><button class="btn" onclick="submitHw(${h.id})">${ic('camera', 16, 'ic-lead')}Upload my pattern</button></div>`}
    </div>`;
    }).join('') : empty('No tasks yet', 'pen', 'Your teacher\'s homework will show here.'));
};

/* --- upload sheet: shoot or pick as many pages as you like, full size, no cropping --- */
window.submitHw = (id) => {
  const h = (window._hwList || []).find((x) => x.id === id) || {};
  window._hwNew = [];                                    // photos added in this sheet
  window._hwOld = (h.my_submission && h.my_submission.images) || []; // already sent
  window._hwId = id;
  modal(`<h3>${esc(h.title || 'Upload pattern')}</h3>
    <p class="hint sheet-lead">Photograph every page. Nothing is cropped — the whole sheet is kept.</p>
    <div class="row sheet-gap">
      <button class="btn ghost" onclick="hwAdd(true)">${ic('camera', 16, 'ic-lead')}Camera</button>
      <button class="btn ghost" onclick="hwAdd(false)">${ic('image', 16, 'ic-lead')}From phone</button>
    </div>
    <div id="hwGrid" class="scan-grid sheet-gap"></div>
    <label>Note for Dalia (optional)</label><textarea id="hwNote">${esc((h.my_submission && h.my_submission.note) || '')}</textarea>
    ${sheetFoot('<button class="btn sec" onclick="closeModal()">Cancel</button><button class="btn" id="hwSend" onclick="doSubmitHw()">Send</button>')}`);
  hwPaint();
};
function hwPaint() {
  const g = $('#hwGrid'); if (!g) return;
  const old = window._hwOld.map((im) => `<div class="scan-cell">
      <img src="${esc(mediaUrl(im.image))}" onclick="lightbox(${jsq(mediaUrl(im.image))})" alt=""/>
      <button class="scan-del" onclick="hwDelOld(${im.id})" aria-label="Remove photo">✕</button>
      <span class="scan-tag">sent</span></div>`).join('');
  const fresh = window._hwNew.map((b64, i) => `<div class="scan-cell">
      <img src="${b64}" alt=""/>
      <button class="scan-del" onclick="hwDelNew(${i})" aria-label="Remove photo">✕</button>
      <span class="scan-tag new">new</span></div>`).join('');
  const total = window._hwOld.length + window._hwNew.length;
  g.innerHTML = (old + fresh) || empty('No photos yet', 'camera', { sm: true, hint: 'Tap Camera to start' });
  const btn = $('#hwSend');
  if (btn) btn.textContent = window._hwNew.length
    ? `Send ${window._hwNew.length} new photo${window._hwNew.length === 1 ? '' : 's'}`
    : (total ? 'Save note' : 'Send');
}
window.hwAdd = (camera) => pickScans((b64) => { window._hwNew.push(b64); hwPaint(); }, camera);
window.hwDelNew = (i) => { window._hwNew.splice(i, 1); hwPaint(); };
window.hwDelOld = (imgId) => confirmDel('Remove this photo?', async () => {
  await DEL('/api/submission-images/' + imgId);
  window._hwOld = window._hwOld.filter((x) => x.id !== imgId);
  hwPaint(); toast('Removed');
});
window.doSubmitHw = async () => {
  const total = window._hwOld.length + window._hwNew.length;
  if (!total) return toast('Add at least one photo');
  const btn = $('#hwSend'); if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
  try {
    await POST(`/api/homeworks/${window._hwId}/submit`, { images: window._hwNew, note: $('#hwNote').value });
    closeModal(); toast('Sent to Dalia ✓'); go('classroom');
  } catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Send'; } toast(e.message); }
};

/* ============ STUDENT QUIZZES ============ */
PAGES.quizzes_trainee = async (c) => {
  const quizzes = await GET('/api/quizzes');
  // one row a quiz: the row opens everybody's results (it used to be a second
  // button under it), Start or her own score sits at the end
  c.innerHTML = pageHead('Quizzes') +
    (quizzes.length ? `<div class="card list">${quizzes.map((q) => listRow({
      icon: 'file-text',
      titleHtml: `${esc(q.title)}${q.ref_code ? ' ' + pillHtml(q.ref_code, 'muted') : ''}`,
      sub: `${Number(q.questions_count) || 0} questions · ${Number(q.duration_min) || 0} min · all results`,
      amount: q.my_attempt ? pillHtml(`${q.my_attempt.score}/${q.my_attempt.total}`, 'ok') : '',
      end: q.my_attempt ? '' : `<button class="btn sm" onclick="event.stopPropagation();startQuiz(${Number(q.id)})">Start</button>`,
      onclick: `quizResults(${Number(q.id)},${jsq(q.title)})`,
    })).join('')}</div>` : empty('No quizzes available', 'file-text', 'New quizzes from your teacher show here.'));
};
let _quizState = null;
window.startQuiz = async (id) => {
  const quiz = await GET('/api/quizzes/' + id);
  if (!quiz.questions.length) return toast('This quiz has no questions yet');
  _quizState = { quiz, answers: {}, endsAt: Date.now() + quiz.duration_min * 60000 };
  renderQuizRunner();
};
function renderQuizRunner() {
  const { quiz } = _quizState;
  modal(`<h3>${esc(quiz.title)}</h3>
    <div class="right"><span class="q-timer" id="qTimer"></span></div>
    <div id="qBody">${quiz.questions.map((q, i) => `<div class="card quiz-q">
      <div class="nm">${i + 1}. ${esc(q.text)}</div>
      ${q.options.map((o, oi) => `<label class="opt" id="opt_${q.id}_${oi}" onclick="pickAns(${q.id},${oi})">${esc(o)}</label>`).join('')}
    </div>`).join('')}</div>
    ${sheetFoot('<button class="btn" onclick="finishQuiz()">Submit quiz</button>')}`);
  tickTimer();
}
window.pickAns = (qid, oi) => {
  _quizState.answers[qid] = oi;
  _quizState.quiz.questions.find((q) => q.id === qid).options.forEach((_, i) => $(`#opt_${qid}_${i}`).classList.toggle('sel', i === oi));
};
function tickTimer() {
  const el = $('#qTimer'); if (!el || !_quizState) return;
  const left = Math.max(0, _quizState.endsAt - Date.now());
  const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
  el.textContent = `${m}:${String(s).padStart(2, '0')}`;
  if (left <= 0) { finishQuiz(); return; }
  _quizState.timer = setTimeout(tickTimer, 1000);
}
window.finishQuiz = async () => {
  if (!_quizState) return;
  clearTimeout(_quizState.timer);
  const { quiz, answers } = _quizState; _quizState = null;
  const r = await POST(`/api/quizzes/${quiz.id}/attempt`, { answers });
  modal(`<h3>Your score</h3>${figHero(quiz.title || 'Quiz', `${esc(r.score)} / ${esc(r.total)}`)}
    ${sheetFoot(`<button class="btn sec" onclick="quizResults(${quiz.id},${jsq(quiz.title)})">See all results</button><button class="btn" onclick="closeModal();go('classroom')">Done</button>`)}`);
};

/* ============ STUDENT NOTES ============ */
PAGES.notes_trainee = async (c) => {
  const notes = await GET('/api/notes');
  c.innerHTML = pageHead('Notes & instructions') +
    (notes.length ? notes.map((n) => `<div class="card"><div class="t-card">${esc(n.title)}</div>
      <div class="sub muted">${esc(fmtDay(n.created_at))}</div>
      ${n.body ? `<div class="note-body">${esc(n.body)}</div>` : ''}</div>`).join('') : empty('No notes yet', 'pin', 'Notes from your teacher show here.'));
};

/* ============ STUDENT ACCOUNT (payments) ============ */
PAGES.mypay = async (c) => {
  const pay = await GET('/api/payments');
  const rem = await GET('/api/reminders');
  window._myPays = pay;
  const paid = pay.reduce((a, p) => a + (p.amount || 0), 0);
  const upcoming = rem.filter((r) => !r.done);
  // One row a payment, as in every other list: the day and how it was paid
  // under the name, the amount on the right, and a 40 px receipt button.
  // A photo of the transfer stays tappable to see it full size.
  const payRow = (p, i) => {
    const how = methodEn(p.method);
    return listRow({
      avatar: p.image
        ? `<span class="lr-pic"><img src="${esc(mediaUrl(p.image))}" alt="" loading="lazy" onclick="event.stopPropagation();lightbox(${jsq(mediaUrl(p.image))})"/></span>`
        : `<span class="lr-pic">${p.method === 'cash' ? ic('banknote') : ic('landmark')}</span>`,
      title: p.kind === 'deposit' ? 'Deposit' : 'Instalment',
      sub: [esc(fmtDay(p.paid_at)), esc(how.short || how.label), p.note ? esc(p.note) : ''].filter(Boolean).join(' · '),
      amount: money(p.amount),
      amountSub: sentText(p) ? esc(sentText(p)) : '',
      end: iconBtn('receipt', 'Print receipt', `printMyPay(${Number(i)})`),
    });
  };
  c.innerHTML = title('My account', '') +
    figHero('Total paid', money0(paid), `${pay.length} payment${pay.length === 1 ? '' : 's'}`) + `
    <div class="sec-title">My payments</div>
    <div class="card list">${pay.length ? pay.map(payRow).join('') : empty('No payments yet', 'banknote', { sm: true })}</div>
    ${upcoming.length ? `<div class="sec-title">Upcoming payments</div><div class="card list">${upcoming.map((r) => listRow({
      icon: 'calendar',
      title: fmtDay(r.due_date),
      sub: r.note ? esc(r.note) : 'Due',
      amount: money(r.amount),
    })).join('')}</div>` : ''}`;
};

window.printMyPay = (i) => { const p = (window._myPays || [])[i]; if (!p) return; printReceipt({ name: state.user.name, forWhat: 'Course fees', amount: p.amount, sent: sentText(p), method: p.method, kind: p.kind, date: p.paid_at, note: p.note }); };
window.printDressPay = (did, i) => { const d = (window._custDresses || []).find((x) => x.id === did); if (!d || !d.payments) return; const p = d.payments[i]; if (!p) return; printReceipt({ name: state.user.name, forWhat: 'Dress order', amount: p.amount, method: p.method, date: p.paid_at, note: p.note, remaining: d.remaining }); };

/* ============ ABOUT (view for non-admin) ============ */
PAGES.about_view = async (c, a) => {
  a = a || await GET('/api/about');
  c.innerHTML = title(a.title || 'Dalia Bassel Couture', '') + `<div class="card">
    ${a.image ? `<img class="thumb about-img" src="${esc(mediaUrl(a.image))}" onclick="lightbox(${jsq(mediaUrl(a.image))})" alt=""/>` : ''}
    <div class="about-body">${esc(a.body || 'A couture academy for pattern-making and tailoring.')}</div></div>`;
};

/* ============ CHECK-IN / OUT (shared: staff home + student attendance) ============ */
// The time the studio keeps, not the time this phone happens to be set to —
// the clock on the check-in screen has to read the same as the row it writes.
const _hhmm = (d) => {
  const tz = (window._cfg && window._cfg.studio_tz) || '';
  if (tz) {
    try {
      return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
    } catch (e) { /* unknown zone: the phone's own clock is the better guess */ }
  }
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};
function attMins(ci, co) { // minutes between two "HH:MM" times
  if (!ci || !co) return 0;
  const [ih, im] = ci.split(':').map(Number); const [oh, om] = co.split(':').map(Number);
  let m = (oh * 60 + om) - (ih * 60 + im); if (m < 0) m += 1440; return m;
}
// fmtDur is the one in app.js ("7h 30m", "2h", "45m"), so a length of time
// reads the same here as on Log hours and the salary sheet.
function elapsedSince(ci) { const now = new Date(); return fmtDur(attMins(ci, _hhmm(now))); }
/* The studio's shift, and how a day measures against it — the same rules the
   salary sheet uses, so what a staff member sees matches what she is paid on. */
function shift() {
  const cfg = window._cfg || {};
  const me = state.user || {};
  const hm = (s, d) => { const [h, m] = String(s || d).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  // Her own hours if she has them, the studio's otherwise — the same order the
  // salary sheet reads them in, so this screen never calls her late when the
  // sheet does not.
  const inMin = hm(me.shift_start || cfg.check_in_time, '09:00');
  return {
    inMin,
    outMin: hm(me.shift_end || cfg.check_out_time, '17:00'),
    grace: Number(cfg.late_grace_min) || 0,
  };
}
const hhmmOf = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const _offDays = () => new Set(String((state.user && state.user.off_days) || '')
  .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
const _weekdayOf = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
function dayMarks(a) {
  if (_offDays().has(_weekdayOf(a.date))) {
    // Her day off. If she came in anyway, the whole of it is overtime — the day
    // was paid for either way, so every hour of it was given rather than owed.
    const over = (a.check_in && a.check_out) ? attMins(a.check_in, a.check_out) : 0;
    return { off: true, late: 0, over, half: false };
  }
  const s = shift();
  const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  let late = 0, over = 0;
  if (a.check_in) { const l = toMin(a.check_in) - s.inMin; if (l > s.grace) late = l - s.grace; }
  if (a.check_out) {
    // never more overtime than there were minutes in the day — the salary
    // sheet's own ceiling, so this screen cannot promise what it will not pay
    const worked = Math.max(0, toMin(a.check_out) - toMin(a.check_in || a.check_out));
    const o = Math.min(toMin(a.check_out) - s.outMin, worked);
    if (o > 0) over = o;
  }
  return { off: false, late, over };
}
// the one status pill of the whole app: an off day is grey, time worked over
// and on time are green, late is red
const markPills = (m) => m.off
  ? `${pillHtml('Off day', 'muted')}${m.over ? pillHtml(`Came in · ${fmtDur(m.over)} overtime`, 'ok') : ''}`
  : `${m.late ? pillHtml(`Late ${fmtDur(m.late)}`, 'bad') : ''}${m.over ? pillHtml(`Overtime ${fmtDur(m.over)}`, 'ok') : ''}${(!m.late && !m.over) ? pillHtml('On time', 'ok') : ''}`;

function attScreen(c, att, titleTxt) {
  window._myAtt = att;          // so a day can be corrected with what is already on it
  const rec = att.find((a) => a.date === today());
  const st = (!rec || !rec.check_in) ? 'out' : (!rec.check_out ? 'in' : 'done');
  const now = new Date();
  const s = shift();
  const dateStr = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
  const shiftLine = `<div class="ck-shift">Your shift · ${hhmmOf(s.inMin)} – ${hhmmOf(s.outMin)}${s.grace ? ` · ${s.grace}m grace` : ''}</div>`;
  const ring = st === 'out'
    ? `<button class="ck-ring out" onclick="doAttCheck()"><span class="ic">${ic('clock')}</span><span class="lbl">Check in</span></button>`
    : st === 'in'
      ? `<button class="ck-ring in" onclick="doAttCheck()"><span class="ic">${ic('log-out')}</span><span class="lbl">Check out</span></button>`
      : `<div class="ck-ring done"><span class="ic">${ic('check')}</span><span class="lbl">Done</span></div>`;
  const todayMarks = rec ? dayMarks(rec) : null;
  const status = st === 'out'
    ? `<div class="ck-status"><span class="muted">No check-in yet — tap to start your day</span></div>`
    : st === 'in'
      ? `<div class="ck-running">
           <div class="run-k">Working since ${rec.check_in}</div>
           <div class="run-t" id="ckRun" data-since="${rec.check_in}">0:00:00</div>
           ${todayMarks && todayMarks.late ? `<div class="d-pills">${pillHtml(`Came in ${fmtDur(todayMarks.late)} late`, 'bad')}</div>` : ''}
         </div>`
      : `<div class="ck-pills"><div class="ck-pill"><div class="k">In</div><div class="v">${rec.check_in}</div></div>
         <div class="ck-pill"><div class="k">Out</div><div class="v">${rec.check_out}</div></div>
         <div class="ck-pill"><div class="k">Worked</div><div class="v">${fmtDur(attMins(rec.check_in, rec.check_out))}</div></div></div>
         <div class="d-pills">${markPills(todayMarks)}</div>`;

  // this month at a glance
  const month = today().slice(0, 7);
  const mine = att.filter((a) => a.date.slice(0, 7) === month).map((a) => ({ a, m: dayMarks(a) }));
  const lateTotal = mine.reduce((x, r) => x + r.m.late, 0);
  const overTotal = mine.reduce((x, r) => x + r.m.over, 0);
  const lateDays = mine.filter((r) => r.m.late).length;

  c.innerHTML = pageHead(titleTxt, 'clock') +
    `<div class="card checkin">
       <div class="ck-clock" id="ckClock">${_hhmm(now)}</div><div class="ck-date">${dateStr}</div>
       ${shiftLine}
       ${ring}
       ${status}
     </div>
     ${state.user.role === 'admin'
    ? `<button class="btn ghost sm ck-fix" onclick="fixMyDay()">${ic('pen', 16, 'ic-lead')}Forgot to check in/out? Put the day right</button>`
    : `<button class="btn ghost sm ck-fix" onclick="requestManualLog()">${ic('clock', 16, 'ic-lead')}Forgot to check in/out? Request a manual log</button>`}
     <div class="sec-title">This month</div>
     ${kpis([
       [`Late · ${lateDays} day${lateDays === 1 ? '' : 's'}`, esc(fmtDur(lateTotal)), lateTotal ? 'bad' : 'ok'],
       ['Overtime', esc(fmtDur(overTotal)), 'ok'],
     ])}
     <div class="sec-title">Recent</div>
     <div class="card list">${att.length ? att.slice(0, 30).map((a) => {
       const m = dayMarks(a);
       // the day as "8 Oct" with its weekday, the times under it and the marks
       // (late, overtime) as pills on their own line; the hours on the right
       return listRow({
         icon: a.check_out ? 'check' : (a.check_in ? 'clock' : 'minus'),
         title: `${fmtDay(a.date)} · ${weekdayName(a.date)}`,
         sub: `In ${esc(a.check_in || '—')} · Out ${esc(a.check_out || '—')}<div class="d-pills">${markPills(m)}</div>`,
         amount: (a.check_in && a.check_out) ? esc(fmtDur(attMins(a.check_in, a.check_out))) : '',
       });
     }).join('') : empty('No records yet', 'clock', { sm: true })}</div>`;

  clearInterval(window._ckTimer);
  const tick = () => {
    const clk = document.getElementById('ckClock');
    if (!clk) { clearInterval(window._ckTimer); return; }
    clk.textContent = _hhmm(new Date());
    const run = document.getElementById('ckRun');
    if (run && run.dataset.since) run.textContent = runningSince(run.dataset.since);
  };
  window._ckTimer = setInterval(tick, 1000);
  tick();
}
/* H:MM:SS since a check-in time today */
function runningSince(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  const start = new Date(); start.setHours(h || 0, m || 0, 0, 0);
  let sec = Math.max(0, Math.floor((Date.now() - start.getTime()) / 1000));
  const hh = Math.floor(sec / 3600); sec -= hh * 3600;
  const mm = Math.floor(sec / 60); const ss = sec - mm * 60;
  return `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Location not supported on this device'));
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
  });
}
/* The first tap of the day says "I have arrived". That is almost never what it
   means when it comes after going-home time: somebody who forgot to check in
   this morning taps on her way out, and the day is written down as arriving and
   leaving at the same minute — nine hours worked, none of them on the sheet. So
   at that hour it asks, rather than guessing, and sends her to the manual log
   when the answer is no. */
async function askIfSheIsArriving() {
  const s = shift();
  const nowMin = (() => { const [h, m] = _hhmm(new Date()).split(':').map(Number); return h * 60 + m; })();
  if (nowMin <= s.outMin) return true;
  return confirm(`It is ${hhmmOf(nowMin)}, and nothing is written down for you today.\n\nTapping now writes it down as you ARRIVING at ${hhmmOf(nowMin)}.\n\nIs that right — are you only getting here now?\n\nIf you forgot to check in this morning, choose Cancel and ask for the day to be put right.`);
}
// One press at a time: finding the location takes seconds, and a second tap in
// that time used to check her in and straight back out.
let attBusy = false;
window.doAttCheck = async () => {
  if (attBusy) return;
  attBusy = true;
  // the ring on the check-in screen, and the pill on the home card
  const rings = document.querySelectorAll('.ck-ring, .home-ck');
  rings.forEach((b) => { b.disabled = true; b.style.opacity = '.6'; });
  const release = () => { attBusy = false; rings.forEach((b) => { b.disabled = false; b.style.opacity = ''; }); };
  try {
    const cfg = window._cfg || {};
    // nothing written down yet today, and the day is already over
    const rec = (window._myAtt || []).find((a) => a.date === today());
    if (!rec || !rec.check_in) {
      if (!await askIfSheIsArriving()) { requestManualLog(); return; }
    }
    // the button she pressed, so the server never has to guess
    const body = { intent: rec && rec.check_in && !rec.check_out ? 'out' : 'in' };
    if (cfg.geo_enabled === '1' && cfg.geo_lat) {
      toast('Getting your location…');
      try { const pos = await getPosition(); body.lat = pos.coords.latitude; body.lng = pos.coords.longitude; }
      catch (e) { toast(e.code === 1 ? 'Please allow location to check in' : 'Could not get your location — try again'); return; }
    }
    const r = await POST('/api/attendance/check', body);
    toast({ in: 'Checked in ✓', out: 'Checked out ✓', already_in: `Already checked in at ${r.time}`, already_out: `Already checked out at ${r.time}` }[r.action] || 'Done');
    go(state.page);
    // on her way out: which dress was the day spent on? (one tap, or Skip; it
    // never stands between her and the check-out, which is already written)
    if (r.action === 'out' && window.offerLogHoursAfterCheckout) window.offerLogHoursAfterCheckout();
  } catch (e) { toast(e.message, 'error'); }
  finally { release(); }
};

window.requestManualLog = () => formModal('Request manual log', [
  { name: 'date', label: 'Day', type: 'date', required: true, value: today() },
  { name: 'kind', label: 'Type', type: 'select', options: [{ value: 'in', label: 'Check-in' }, { value: 'out', label: 'Check-out' }] },
  { name: 'time', label: 'Time', type: 'time' },
  { name: 'reason', label: 'Reason (optional)' },
], async (d) => { await POST('/api/attendance-requests', d); toast('Request sent to admin ✓'); go(state.page); });

/* The owner has nobody to ask — she is who the others ask. So she puts her own
   day right where she stands, and a day already written down is corrected
   rather than written a second time. */
window.fixMyDay = () => {
  const mine = (window._myAtt || []).find((a) => a.date === today()) || {};
  formModal('Put the day right', [
    { name: 'date', label: 'Day', type: 'date', required: true, value: today() },
    { name: 'check_in', label: 'In', type: 'time', value: mine.check_in || '' },
    { name: 'check_out', label: 'Out', type: 'time', value: mine.check_out || '' },
  ], async (d) => {
    const r = await POST('/api/attendance', { ...d, user_id: state.user.id, note: 'by hand' });
    toast(r && r.corrected ? 'Day put right ✓' : 'Day written down ✓');
    go(state.page);
  });
};

/* ============ STAFF HOME (attendance) ============ */
PAGES.home_staff = async (c) => {
  const att = await GET('/api/attendance?mine=1');
  attScreen(c, att, `Welcome, ${state.user.name}`);
};

/* ============ THE OWNER, CLOCKING IN ============
   She keeps her own hours like anybody else. This is the same screen the studio
   uses, on her own account — not somebody else's — so the day it writes is hers
   and nothing can be entered in another woman's name. */
PAGES.mycheck = async (c) => {
  const att = await GET('/api/attendance?mine=1');
  // the head row attScreen draws already carries the ⊞ back to the apps, so no
  // second "‹ Apps" pill above it
  attScreen(c, att, 'My day');
};

/* ============ STAFF SALARY (own, auto-computed) ============ */
/* Her own record, the same five faces of it the studio sees — to read. Nothing
   here can be changed: the pay, the hours and the days off are the studio's to
   set, and she is only ever shown what they were set to. */
PAGES.myoverview = async (c) => {
  const u = state.user;
  const month = today().slice(0, 7);
  let sal = null, salErr = null;
  // "not found" is a month with nothing set up yet; anything else is a failure
  // to load, and is shown as one rather than as a month with nothing in it
  try { sal = await GET(`/api/staff/${u.id}/salary?month=${month}`); } catch (e) { if (!/not found/i.test(e.message || '')) salErr = e; }
  const offSet = new Set((u.off_days || '').split(',').map((x) => x.trim()).filter(Boolean));
  const unpaidSet = new Set((u.unpaid_off_days || '').split(',').map((x) => x.trim()).filter(Boolean));
  const hours = sal
    ? `${esc(sal.shift_start)} – ${esc(sal.shift_end)}${sal.shift_is_own ? '' : ' <span class="hint">· the studio\'s</span>'}`
    : '—';
  // Her profile, install and sign-out: the top bar no longer carries her
  // avatar, so for the team they start here (the others reach the same page
  // from Me along the bottom). Only her own name and photo.
  c.innerHTML = pageHead('My record') +
    `<div class="card me-profile">${listRow({ title: u.name, sub: 'Profile · sign out', onclick: "go('profile')", avatar: avatarHtml(u, 'pav') })}</div>
    <div class="card">
      ${kv('Role', roleLabel(u.role))}
      ${kv('Job title', u.job_title ? esc(u.job_title) : '—')}
      ${kv('Base salary', money(u.base_salary))}
      ${kv('Working hours', hours)}
      ${kv('Phone', u.phone ? esc(u.phone) : '—')}
      ${kv('Email', u.email ? esc(u.email) : '—')}
      ${kv('Hired', u.hire_date ? esc(fmtDay(u.hire_date)) : '—')}
    </div>
    <div class="sec-title">Paid weekly off-days</div>
    <div class="hint sec-hint">Not counted as absence or lateness, and paid.</div>
    ${dayPills(offSet)}
    ${unpaidSet.size ? `<div class="sec-title">Unpaid weekly off-days</div>
    <div class="hint sec-hint">Your day off, but the month does not pay for it. Not an absence — nothing is marked against you.</div>
    ${dayPills(unpaidSet)}` : ''}
    ${sal ? `<div class="sec-title">This month so far</div>
      <div class="card">
        ${kv('Days worked', `${sal.present_days} of ${sal.paid_days} paid so far`)}
        ${kv('Absent', `${sal.absent_days} day(s)`, sal.absent_days ? 'bad' : 'ok')}
        ${kv('Earned to date', money0(sal.earned_to_date), 'ok')}
      </div>
      <p class="hint">Up to ${esc(fmtDay(sal.as_of))}. The whole month is on the Salary tab.</p>` : (salErr ? errorBlock(salErr) : '')}
    <p class="hint sec-hint-end">Anything that needs changing here — your hours, your days off, your pay — is set by the studio.</p>`;
};

/* The week's days as pills, the ones in `set` coloured. They were chips, but
   chips are filters and these cannot be tapped — they only say which days. */
function dayPills(set) {
  return `<div class="pill-row">${WEEKDAYS_LABELS.map(([k, l]) => pillHtml(l, set.has(k) ? 'ok' : 'muted')).join('')}</div>`;
}

/* What she has taken as an advance and how much of it is still to come off her
   pay. The same card the studio sees, without the ticking — it is the studio
   that decides an instalment has been taken. */
PAGES.myadvances = async (c) => {
  const advances = await GET('/api/advances');
  const open = advances.filter((a) => !a.complete && (a.status || 'approved') === 'approved');
  const owing = open.reduce((t, a) => t + (a.total - a.paid_amount), 0);
  c.innerHTML = pageHead('Advances', 'banknote') +
    (owing ? figHero('Still to come off your pay', money0(owing), `${open.length} advance${open.length === 1 ? '' : 's'} not yet paid off`)
      : (advances.length ? figHero('Still to come off your pay', money0(0), 'Nothing left to pay off ✓') : '')) +
    `<button class="btn list-add" onclick="requestAdvance()">＋ Request an advance</button>` +
    (advances.length ? advances.map((a) => advanceCard(a, false)).join('') : empty('No advances', 'banknote', 'An advance you ask for shows here.'));
};

/* The hours she has put on the dresses: a button to log more, and what she has
   logged this month, with the bin for whatever she may still take back. Hours
   only — what they cost is the owner's to see on the dress. */
PAGES.myhours = async (c) => {
  const from = today().slice(0, 8) + '01';
  const rows = await GET('/api/dress-hours?mine=1&from=' + from);
  const week = new Date(Date.parse(today() + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
  const wk = rows.filter((r) => r.date >= week).reduce((t, r) => t + (Number(r.minutes) || 0), 0);
  const mo = rows.reduce((t, r) => t + (Number(r.minutes) || 0), 0);
  c.innerHTML = pageHead('My hours', 'spool') +
    kpis([['Last 7 days', esc(lhFmt(wk))], ['This month', esc(lhFmt(mo))]]) +
    `<button class="btn list-add" onclick="openLogHours({ afterSave: () => go('myhours') })">＋ Log my hours</button>
    <div class="sec-title">This month</div>
    ${rows.length ? lhRowsHtml(rows, 'myHoursDel') : empty('No hours logged this month', 'spool', 'The hours you put on a dress show here.')}`;
};
window.myHoursDel = (id) => confirmDel('Take these hours off?', async () => {
  await DEL('/api/dress-hours/' + id);
  toast('Taken off');
  go('myhours');
});

/* The studio's cash she is carrying. The same reckoning the studio sees — what
   was handed over, what it has been spent on, what is still in her hand — so
   there is never a figure she has to take somebody's word for. Nothing here is
   hers to change: handing cash over and taking it back are the studio's. */
PAGES.myfloat = async (c) => {
  let f = null;
  // her own float is always hers to read, so a failure here is a failure to
  // load — shown as one, never as "you are not holding any cash"
  try { f = await GET('/api/floats/' + state.user.id); } catch (e) {
    c.innerHTML = pageHead('Cash I hold', 'wallet') + errorBlock(e);
    return;
  }
  if (!f || !f.entries.length) {
    c.innerHTML = pageHead('Cash I hold', 'wallet') + empty('You are not holding any of the studio\'s cash', 'wallet');
    return;
  }
  window._myFloat = f;
  const spending = f.entries.filter((e) => e.kind === 'cost' || e.kind === 'invoice');
  const cash = f.entries.filter((e) => e.kind === 'handed' || e.kind === 'back');
  const row = (e, inMonth) => {
    const m = FLOAT_ENTRY[e.kind] || FLOAT_ENTRY.cost;
    // what it was for leads the line; the shop and the rest go under it, or a
    // phone gives "Fabric & materials · صلاح سواريه" three lines of its own
    const bits = String(e.note || '').split(' · ').filter(Boolean);
    const spend = e.kind === 'cost' || e.kind === 'invoice';
    const head = spend && bits.length ? bits[0] : m.label;
    const rest = spend ? bits.slice(1).join(' · ') : (e.note || '');
    // one list row: the invoice photo (tap for full size) or the kind's icon,
    // the day as "8 Oct", the amount on the right in the kind's colour, and the
    // bin only where she may still take it back
    const dressLine = (e.dresses || []).map((x) => esc(x.label || ('Dress #' + x.dress_id))).join(' · ');
    return listRow({
      avatar: e.image
        ? `<span class="lr-pic"><img src="${esc(mediaUrl(e.image))}" alt="" loading="lazy" onclick="lightbox(${jsq(mediaUrl(e.image))})"/></span>`
        : `<span class="lr-pic">${glyph(m.ic, 20)}</span>`,
      title: head,
      sub: [e.date ? esc(inMonth ? fmtWeekday(e.date) : fmtDay(e.date)) : '', rest ? esc(rest) : '',
        (e.kind === 'cost' && !e.image && e.mine) ? 'no invoice' : '', dressLine].filter(Boolean).join(' · '),
      amount: `${esc(m.sign)} ${money(e.amount)}`,
      amountCls: m.cls,
      end: e.can_remove ? iconBtn('trash', 'Take this one off', `undoMyFloatSpend(${Number(e.id)})`, 'plain danger') : '',
    });
  };
  c.innerHTML = pageHead('Cash I hold', 'wallet') +
    kpis([
      ['Received', money0(f.handed)],
      ['Spent', money0(f.spent), f.spent ? 'cost' : ''],
      ['In your hand', money0(f.balance), f.balance < 0 ? 'bad' : 'ok'],
    ]) + `
    ${f.back ? `<div class="hint sec-hint">${money(f.back)} of it has been given back.</div>` : ''}
    ${f.balance < 0 ? `<div class="card fl-owed">
      <div class="t-card bad">You have spent ${money0(-f.balance)} of your own</div>
      <div class="sub muted">The studio owes you the difference.</div></div>` : ''}

    ${f.can_spend ? '<button class="btn list-add" onclick="myFloatSpend()">＋ Write down what I bought</button>' : ''}

    <div class="sec-title">Spent out of it <span class="sec-ct">· ${spending.length}</span></div>
    ${spending.length ? listSections(spending, { date: (e) => e.date, amount: (e) => e.amount, row: (e) => row(e, true), cls: 'card list fl-list' })
      : `<div class="card list fl-list">${empty('Nothing has been spent from it yet', 'receipt', { sm: true })}</div>`}

    <div class="sec-title">The cash itself</div>
    <div class="card list fl-list">${cash.map((e) => row(e)).join('')}</div>
`;
};

/* She settles her own float: what she bought, what it cost, and the invoice.
   The headings are the studio's own, with "something else" for what does not
   fit one — she can write a cost down without being able to change the list. */
window.myFloatSpend = async () => {
  const f = window._myFloat || {};
  // "For which dress?": a cost bought for one dress (beading done outside, the
  // driver to a fitting) is put on it here. Only for whoever can see the dress
  // book — the server asks the same — and left empty it stays a studio cost.
  let dressHtml = '';
  if (canApp('dresses', 'view') && window.dressPicker) {
    try { dressHtml = await dressPicker({ name: 'dress_id', allowSplit: true }); } catch (e) { dressHtml = ''; }
  }
  const types = (f.types || []).filter(Boolean);
  // What she spent before, by what it was for, is what a new figure is held
  // against — her own entries, nobody else's.
  const past = (f.entries || []).filter((e) => e.kind === 'cost' || e.kind === 'invoice')
    .map((e) => ({ amount: e.amount, type: e.type || String(e.note || '').split(' · ')[0] }));
  const warn = (name, v, form) => {
    if (name !== 'amount') return '';
    const out = [];
    const held = Number(f.balance) || 0;
    // allowed (the studio then owes her), but she should know before she saves
    if (held >= 0 && v > held) out.push(`More than the ${moneyText(held)} you hold — the rest is your own money`);
    const t = (form.querySelector('select[name="type"]') || {}).value;
    out.push(usualCostWarn(past, v, t));
    return out;
  };
  // the amount first and large; nothing is chosen for "What for" until she
  // chooses it, and "Other" is asked only for "Something else…"
  formModal('What did you buy?', [
    { name: 'amount', label: 'Amount', type: 'number', required: true },
    { name: 'type', label: 'What for', type: 'select', required: true, err: 'Choose what it was for',
      options: [{ value: '', label: '— choose —' }, ...types.map((t) => ({ value: t, label: t })), { value: '__other', label: 'Something else…' }] },
    { name: 'other', label: 'Name it', placeholder: 'what it was for', required: true, err: 'Name what it was for', when: { field: 'type', is: '__other' } },
    { name: 'image', label: 'Invoice', type: 'image' },
    // the shops the studio already deals with; anything else goes in the note
    { name: 'vendor_id', label: 'Shop', type: 'select',
      options: [{ value: '', label: '— not one of ours —' }, ...(f.vendors || []).map((v) => ({ value: v.id, label: v.name }))] },
    { name: 'date', label: 'Date', type: 'date', value: today() },
    { name: 'note', label: 'Note', placeholder: 'a shop not on the list' },
    // "For which dress?" is not one of formModal's own kinds: the picker's own
    // markup goes in, and is read back from the form when she saves
    ...(dressHtml ? [{ name: 'dress_id', label: 'For which dress?', type: 'html', html: dressHtml }] : []),
  ], async (d) => {
    const type = d.type === '__other' ? String(d.other || '').trim() : d.type;
    if (!type) throw new Error('What was it for?');
    if (!(Number(d.amount) > 0)) throw new Error('How much did it cost?');
    const pick = dressHtml ? readDressPicker(document.getElementById('fm'), 'dress_id') : {};
    const sel = document.querySelector('#fm select[name="dress_id"]');
    if (sel && sel.value === '__split' && !pick.shares) throw new Error('Choose the dresses and how much goes on each, or pick "No dress"');
    const r = await POST('/api/floats/spend', { type, amount: Number(d.amount), date: d.date, note: d.note, image: d.image, vendor_id: d.vendor_id || null, ...pick });
    toast(`Written down ✓ · ${moneyText(r.balance)} left in your hand`);
    go('myfloat');
  }, { submitLabel: 'Write it down', moneyWarn: warn });
};
window.undoMyFloatSpend = (id) => confirmDel('Take this one off again?', async () => {
  await DEL('/api/floats/spend/' + id);
  toast('Taken off');
  go('myfloat');
});
PAGES.mysalary = async (c) => {
  const pays = await GET('/api/salary-payments'); // own
  // Arriving from the notification about a particular payment: open the month
  // that payment is for. A September salary opened in October shows a month she
  // was not paid for and a screen that says nothing was sent.
  let month = window._mySalMonth || today().slice(0, 7);
  if (window._openPayAfter) {
    const p = pays.find((x) => x.id === window._openPayAfter);
    if (p && p.month) { month = p.month; window._mySalMonth = p.month; }
    window._openPayAfter = null;
  }
  let sal = null, salErr = null;
  // "not found" is a month with no salary set up; anything else could not load
  try { sal = await GET(`/api/staff/${state.user.id}/salary?month=${month}`); } catch (e) { if (!/not found/i.test(e.message || '')) salErr = e; }
  window._mySal = sal;
  // A salary waiting to be confirmed goes at the top, not under a month's
  // arithmetic she would have to scroll past. The notification tells her to
  // confirm; this is the thing it should land her on.
  const waiting = pays.filter((x) => x.status !== 'confirmed');
  const waitingCard = waiting.map((x, i) => `<div class="card pay-wait">
      <div class="pw-k">The studio sent you</div>
      <div class="pw-v">${money(x.amount)}</div>
      <div class="pw-m">${x.month ? esc(monthLabel(x.month)) : ''}${x.note ? ' · ' + esc(x.note) : ''} · ${esc(fmtDay(x.created_at))}</div>
      ${x.image ? `<img class="thumb pw-img" src="${esc(mediaUrl(x.image))}" onclick="lightbox(${jsq(mediaUrl(x.image))})" alt=""/>` : ''}
      <div class="form-acts"><button class="btn${i ? ' sec' : ''}" onclick="confirmSalary(${x.id})">${ic('check', 18, 'ic-lead')}I received this</button></div>
      <div class="hint pw-hint">Tap once the money is with you. The studio is told.</div>
    </div>`).join('');
  // one row a salary payment; the same words as the card above for the same
  // action ("I received this"), and Confirmed as a pill under the amount.
  // A payment still to confirm already has its big card with that button at
  // the top of the page, so its row only says it is waiting: a second wide
  // button here squeezed the month name down to "Jun 20…".
  const payRow = (p) => listRow({
    avatar: p.image
      ? `<span class="lr-pic"><img src="${esc(mediaUrl(p.image))}" alt="" loading="lazy" onclick="lightbox(${jsq(mediaUrl(p.image))})"/></span>`
      : ('<span class="lr-pic">' + ic('banknote') + '</span>'),
    title: p.month ? monthLabel(p.month) : 'Salary',
    sub: [p.note ? `<bdi>${esc(p.note)}</bdi>` : '', esc(fmtDay(p.created_at))].filter(Boolean).join(' · '),
    amount: money(p.amount),
    amountSub: p.status === 'confirmed' ? `<span class="ok">${ic('check', 14, 'ic-lead')}Confirmed</span>` : '<span class="warn">To confirm ↑</span>',
  });
  c.innerHTML = pageHead('My salary', 'banknote') + waitingCard +
    monthBox({ value: month, onchange: 'setMySalMonth(this.value)', placeholder: 'This month', label: 'Month' }) +
    (sal ? `<div class="row sal-acts">
      <button class="btn sec sm" onclick="openPayslip(window._mySal)">${ic('printer', 16, 'ic-lead')}My payslip</button>
      <button class="btn sec sm" onclick="openAttSheet(window._mySal)">${ic('calendar', 16, 'ic-lead')}My days</button>
    </div>` : '') +
    (sal ? salaryBreakdown(sal, month) : salErr ? errorBlock(salErr) : empty('No salary info yet', 'banknote', 'Your month shows here once the studio has set your pay.')) +
    `<div class="sec-title">Salary sent to me</div>
     <div class="card list">${pays.length ? pays.map(payRow).join('') : empty('No salary sent yet', 'banknote', { sm: true })}</div>`;
};
window.setMySalMonth = (m) => { window._mySalMonth = m; go('mysalary'); };

/* The month's working, not a column of figures. What was earned, what came off,
   and the arithmetic behind each one — so a number that looks wrong can be
   argued with rather than wondered about. */
function salaryBreakdown(s, month) {
  const line = (label, detail, amount, cls) => `<div class="sal-line ${cls || ''}">
    <div class="sal-k"><b>${esc(label)}</b>${detail ? `<span>${detail}</span>` : ''}</div>
    <div class="sal-v">${amount}</div></div>`;
  // A month somebody left inside is read from the days that were hers, not
  // from a whole salary with the rest taken back off it.
  const earned = [s.part_month
    ? line('Salary for the days worked', `${s.paid_days} day(s) at ${moneyText(s.daily)} · last day ${esc(fmtDay(s.left_on))}`
      + (s.absent_days ? ` · ${s.absent_days} day(s) not worked, not counted` : '')
      + (s.unpaid_off_days ? ` · ${s.unpaid_off_days} unpaid day(s) off, not counted` : ''), money(s.earned_for_days))
    : line('Basic salary', `${s.work_days} day(s) at ${moneyText(s.daily)}`, money(s.base))];
  if (s.overtime_minutes) earned.push(line('Overtime', `${fmtDur(s.overtime_minutes)} × ${s.overtime_mult} at ${moneyText(s.hourly)}/h${s.overtime_off_day_minutes ? ` — of it ${fmtDur(s.overtime_off_day_minutes)} on ${s.off_days_worked} day(s) off` : ''}`, '+ ' + money(s.overtime_pay), 'ok'));
  if (s.extra_hours) earned.push(line('Work from home', `${fmtDur(Number(s.extra_hours) * 60)} at ${moneyText(s.hourly)}/h`, '+ ' + money(s.extra_task_pay), 'ok'));
  if (s.bonus) earned.push(line('Bonus', '', '+ ' + money(s.bonus), 'ok'));

  // what comes off is an ordinary line, in ink with its minus sign; red is
  // kept for a net below zero
  const off = [];
  // In a part month the earning line above already counts only the days that
  // were hers; a day she missed is not one of them and must not come off twice.
  if (s.absent_days && !s.part_month) off.push(line('Absence', `${s.absent_days} day(s) × ${moneyText(s.daily)}`, '− ' + money(s.absence_deduction), 'minus'));
  if (s.unpaid_off_days && !s.part_month) off.push(line('Unpaid weekly day off', `${s.unpaid_off_days} day(s) × ${moneyText(s.daily)}`, '− ' + money(s.unpaid_off_deduction), 'minus'));
  if (s.late_minutes) off.push(line('Lateness', `${fmtDur(s.late_minutes)} past the grace × ${s.late_mult || 1} at ${moneyText(s.hourly)}/h`, '− ' + money(s.late_deduction), 'minus'));
  if (s.deductions) off.push(line('Deductions', '', '− ' + money(s.deductions), 'minus'));
  if (s.advances) off.push(line('Advances taken', 'already in hand', '− ' + money(s.advances), 'minus'));

  return `<div class="card">
    <div class="sal-days">
      <span><b>${s.present_days}</b> present</span>
      ${s.paid_leave_days ? `<span><b>${s.paid_leave_days}</b> paid leave</span>` : ''}
      <span><b>${s.off_days}</b> day(s) off</span>
      ${s.absent_days ? `<span class="bad"><b>${s.absent_days}</b> absent</span>` : ''}
    </div>
    <div class="sec-title">What the month earned</div>
    ${earned.join('')}
    ${off.length ? `<div class="sec-title">What came off it</div>${off.join('')}` : ''}
    <div class="sal-net">
      <div class="sal-net-k">Net for ${esc(fmtMonth(month))}</div>
      <div class="sal-net-v">${money(s.net)}</div>
    </div>
    <p class="hint sal-foot">An hour is ${moneyText(s.hourly)} — the month's salary over ${s.owed_days} working day(s) of ${s.work_hours} hours. A day is ${moneyText(s.daily)}.</p>
  </div>`;
}
window.confirmSalary = async (id) => { await PUT('/api/salary-payments/' + id + '/confirm', {}); toast('Confirmed ✓'); go('mysalary'); };

/* ============ STAFF SELF-SERVICE: report absence / request advance ============ */
PAGES.myrequests = async (c) => {
  // The month she is in, unless she asks for another. Absences are a month's
  // business — last September's days are not what she opens this screen for.
  const month = window._myReqMonth || today().slice(0, 7);
  const [absences, advances, sal] = await Promise.all([
    GET('/api/absences'),
    GET('/api/advances'),
    GET(`/api/staff/${state.user.id}/salary?month=${month}`).catch(() => null),
  ]);
  const inMonth = (d) => String(d || '').slice(0, 7) === month;

  // The days the month itself counted against her — worked out from the
  // attendance exactly as the salary works them out, so what she reads here and
  // what came off her pay are the same days. Reporting an absence writes a row;
  // simply not coming in does not, which is why this screen used to be empty.
  const missed = sal ? sal.days.filter((d) => d.status === 'absent') : [];
  const paidLeave = sal ? sal.days.filter((d) => d.status === 'paid_leave') : [];
  const unpaid = sal ? sal.days.filter((d) => d.status === 'unpaid_leave') : [];
  const reported = absences.filter((a) => inMonth(a.date));

  // one list row a day: "8 Oct" and its status pill, the weekday or the note under it
  const dayRow = (d, icon, badge, note) => listRow({
    icon,
    titleHtml: `${esc(fmtDay(d.date))} ${badge}`,
    sub: esc(note || weekdayName(d.date)),
  });

  c.innerHTML = pageHead('Absences & advances', 'folder') + `
    <div class="btn-row"><button class="btn" onclick="reportAbsence()">＋ Report absence</button>
      <button class="btn sec" onclick="requestAdvance()">＋ Request advance</button></div>
    ${monthBox({ value: month, onchange: 'setMyReqMonth(this.value)', placeholder: 'This month', label: 'Month' })}

    ${sal ? kpis([
      ['Absent', String(missed.length), missed.length ? 'bad' : 'ok'],
      ['Present', esc(sal.present_days)],
      ['Paid leave', String(paidLeave.length), 'ok'],
    ]) : ''}

    <div class="sec-title">Days missed</div>
    <div class="card list">${missed.length
      ? missed.map((d) => dayRow(d, 'x', pillHtml('Absent', 'bad'),
          sal.daily ? `${moneyText(sal.daily)} off the month` : '')).join('')
      : empty(sal ? 'Not a day missed this month' : 'No absences', 'check', { sm: true })}</div>

    ${paidLeave.length || unpaid.length ? `<div class="sec-title">Leave</div>
      <div class="card list">${paidLeave.map((d) => dayRow(d, 'umbrella', pillHtml('Paid absence', 'ok'), 'Paid in full')).join('')}
        ${unpaid.map((d) => dayRow(d, 'umbrella', pillHtml('Unpaid leave', 'bad'), '')).join('')}</div>` : ''}

    ${reported.length ? `<div class="sec-title">What I reported</div>
      <div class="card list">${reported.map((a) => {
        const st = a.status || 'confirmed';
        return listRow({
          icon: 'pen',
          titleHtml: `${esc(fmtDay(a.date))} ${pillHtml(st === 'confirmed' ? 'Confirmed' : 'Pending', st === 'confirmed' ? 'ok' : 'warn')}`,
          sub: a.reason ? esc(a.reason) : 'Absent day',
        });
      }).join('')}</div>` : ''}

    <div class="sec-title">My advances</div>
    ${advances.length ? advances.map((a) => advanceCard(a, false)).join('') : empty('No advances', 'banknote', { sm: true })}`;
};
window.setMyReqMonth = (m) => { window._myReqMonth = m; go('myrequests'); };
const WEEKDAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function weekdayName(date) {
  const d = new Date(String(date) + 'T12:00:00Z');
  return isNaN(d) ? '' : WEEKDAY_NAME[d.getUTCDay()];
}

window.reportAbsence = () => formModal('Report absence', [
  { name: 'date', label: 'Date', type: 'date', required: true, value: today() },
  { name: 'reason', label: 'Reason (optional)' },
], async (d) => { await POST('/api/absences', d); toast('Reported'); go('myrequests'); });
window.requestAdvance = () => formModal('Request advance', [
  { name: 'amount', label: 'Amount', type: 'number', required: true },
  { name: 'note', label: 'Note (optional)' },
], async (d) => { await POST('/api/advances', d); toast('Request sent'); go('myrequests'); });

/* ============ CLIENT / STAFF DRESSES (read-only) ============ */
PAGES.mydresses = async (c, opts = {}) => {
  const dresses = await GET('/api/dresses');
  window._custDresses = dresses;
  const stEn = { open: 'In preparation', in_progress: 'In progress', delivered: 'Ready' };
  const isStaff = ['staff', 'manager'].includes(state.user.role);
  const mine = isStaff && window._myDressMine;
  const stF = window._myDressStatus || 'all';
  let list = mine ? dresses.filter((d) => d.assigned_to === state.user.id) : dresses;
  if (isStaff && stF !== 'all') list = list.filter((d) => d.status === stF);
  // The status is the filter row; "Assigned to me" is one outlined chip at the
  // end of it that switches on and off (it was a second row of chips that
  // looked exactly like the first). Same handlers as before.
  const chips = isStaff ? chipsBar([['all', 'All'], ['open', 'New'], ['in_progress', 'In progress'], ['delivered', 'Delivered']], stF, 'myDressStatus')
      .replace(/<\/div>$/, `<button type="button" class="chip chip-f${mine ? ' has' : ''}" aria-pressed="${!!mine}" onclick="myDressTab(${mine ? 0 : 1})">${ic('user', 16, 'ic-lead')}Assigned to me</button></div>`)
    + searchBox({ placeholder: 'Search by client name', value: window._myDressSearch || '', oninput: "window._myDressSearch=this.value;liveSearch(this.value,'#myDressList')" })
    + `<div class="hint sec-hint">${list.length} dress${list.length === 1 ? '' : 'es'}</div>` : '';
  const stKind = (s) => (s === 'delivered' ? 'ok' : s === 'in_progress' ? 'warn' : 'muted');
  // One card a dress — it holds the whole of it (payments, fittings, photos,
  // updates), so it stays a card rather than a row, but in the shared pieces:
  // a 17 px title with the status pill, "8 Oct" dates, three figures across in
  // whole pounds, payments and fittings as list rows, a 40 px receipt button.
  c.innerHTML = title(opts.title || 'My dresses', '') + chips + `<div id="myDressList">` +
    (list.length ? list.map((d) => `<div class="card dress-card" id="dress_${d.id}" data-name="${esc((d.customer_name || '').toLowerCase())}">
      ${d.unread ? `<span class="notif-dot">${Number(d.unread)}</span>` : ''}
      <div class="t-card dress-nm">${esc(d.customer_name)} ${pillHtml(stEn[d.status] || d.status || '', stKind(d.status))}</div>
      <div class="sub muted">Delivery: ${esc(fmtDay(d.delivery_date))}${isStaff ? ' · ' + (d.assignee_name ? esc(d.assignee_name) : 'Unassigned') : ''}</div>
      ${(isStaff && d.note) ? `<div class="sub dress-note">${ic('file-text', 16, 'ic-lead')}${esc(d.note)}</div>` : ''}
      ${isStaff ? dressMeasuresHtml(d) : ''}
      ${(!isStaff && d.price != null) ? `<div class="sec-title">Payment</div>
        ${kpis([
          ['Total', money0(d.price)],
          ['Paid', money0(d.paid || 0), 'ok'],
          ['Remaining', money0(d.remaining || 0), d.remaining ? 'warn' : 'ok'],
        ])}
        <div class="card list flat">${(d.payments && d.payments.length) ? d.payments.map((p, i) => listRow({
          icon: p.method === 'cash' ? 'banknote' : 'landmark',
          title: p.kind === 'deposit' ? 'Deposit' : p.kind === 'payment' ? 'Payment' : (p.method === 'cash' ? 'Cash' : 'Transfer'),
          sub: [esc(fmtDay(p.paid_at)), p.kind ? (p.method === 'cash' ? 'Cash' : 'Transfer') : '', p.note ? esc(p.note) : ''].filter(Boolean).join(' · '),
          amount: money(p.amount),
          end: iconBtn('receipt', 'Print receipt', `printDressPay(${Number(d.id)},${Number(i)})`),
        })).join('') : empty('No payments yet', 'credit-card', { sm: true })}</div>` : ''}
      ${d.fittings.length ? `<div class="sec-title">Fitting dates</div><div class="card list flat">${d.fittings.map((f) => listRow({
          icon: f.done ? 'check' : 'calendar',
          title: fmtDay(f.fitting_date),
          sub: f.note ? esc(f.note) : (f.done ? 'Done' : 'Coming up'),
        })).join('')}</div>` : ''}
      ${d.images.length ? `<div class="sec-title">Dress photos</div><div class="gallery">${d.images.map((im) => `<img class="thumb dress-ph" loading="lazy" src="${esc(mediaUrl(im.image))}" onclick="lightbox(${jsq(mediaUrl(im.image))},${jsq(im.caption || d.customer_name)})" alt=""/>`).join('')}</div>` : ''}
      <div class="sec-title">Updates</div>
      <div id="dupd_${d.id}"><div class="hint">Loading…</div></div>
      <div class="form-acts"><button class="btn sec sm" onclick="sendDressNote(${d.id})">${ic('file-text', 16, 'ic-lead')}Send a note about your dress</button></div>
    </div>`).join('') : empty(mine ? 'No dresses assigned to you' : 'No bookings yet', 'dress')) + `</div>`;
  list.forEach((d) => loadDressUpdates(d.id));
  if (isStaff && window._myDressSearch) liveSearch(window._myDressSearch, '#myDressList');
  if (window._openDressAfter) { const oid = window._openDressAfter; window._openDressAfter = null; setTimeout(() => { const el = document.getElementById('dress_' + oid); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 80); }
};
window.myDressTab = (v) => { window._myDressMine = v; go(state.page); };
window.myDressStatus = (s) => { window._myDressStatus = s; go(state.page); };
/* read-only measurements table for the staff dress card (no money) */
function dressMeasuresHtml(d) {
  let m = {}; try { m = d.measurements ? JSON.parse(d.measurements) : {}; } catch (e) {}
  const fields = (typeof MEASURE_FIELDS !== 'undefined') ? MEASURE_FIELDS : [];
  // .meas-table: no minimum width and the name may wrap, so the two columns fit
  // a 340 px phone inside the card instead of running off its edge
  const rows = fields.filter(([k]) => m[k] != null && m[k] !== '').map(([k, l]) => `<tr><td>${esc(l)}</td><td>${esc(m[k])}</td></tr>`);
  if (!rows.length && !m.fit && !d.measure_note) return '';
  return `<div class="sec-title">Measurements</div><div class="card flat">
    ${rows.length ? `<table class="meas-table">${rows.join('')}</table>` : ''}
    ${m.fit ? `<div class="hint">Fit: ${esc(m.fit)}</div>` : ''}${d.measure_note ? `<div class="hint">${esc(d.measure_note)}</div>` : ''}</div>`;
}
window.sendDressNote = (id) => formModal('Note about the dress', [
  { name: 'body', label: 'Note', type: 'textarea' },
  { name: 'image', label: 'Photo (optional)', type: 'image' },
], async (d) => { await POST('/api/dresses/' + id + '/updates', d); toast('Sent'); closeModal(); go(state.page); });


/* ============ CUSTOMER SERVICE — the customer's side ============ */
const TOPIC_META = {
  dress:   { icon: 'dress', label: 'Book an appointment', hint: 'A consultation, a fitting, your gown', c: 'clients' },
  course:  { icon: 'graduation-cap', label: 'Book a course', hint: 'Pick a round and hold your place', c: 'students' },
  general: { icon: 'sparkles', label: 'Anything else', hint: 'Visiting, prices, directions', c: 'about' },
};

window.TOPIC_META = TOPIC_META;
/* the button under the feed: customers start an enquiry, the studio opens its inbox */
window.askStudio = (topic) => {
  if (canApp('messages', 'view')) return go('chats');
  newChat(topic);
};

PAGES.help = async (c) => {
  const { threads } = await GET('/api/chats');
  window._threads = threads;
  c.innerHTML = '<div class="home-lux">' + title('Customer service', '') +
    `<div class="card"><div class="t-card">How can we help?</div>
      <div class="sub muted help-lead">Write to us and the studio answers here. Pick what it is about.</div>
      <div class="ask-row">
        ${Object.entries(TOPIC_META).map(([k, m]) => `<button class="ask-btn" style="${tintVars(m.c)}" onclick="newChat('${k}')">
          <span class="ask-ic">${ic(m.icon, 22)}</span><span class="ask-t">${m.label}</span><span class="ask-h">${m.hint}</span></button>`).join('')}
      </div>
    </div>
    ${threads.length ? `<div class="sec-title">Your conversations</div>${threads.map(chatRowHtml).join('')}` : ''}
    </div>`;
  if (window._openChatAfter) { const id = window._openChatAfter; window._openChatAfter = null; openChat(id); }
};

function chatRowHtml(t) {
  const m = TOPIC_META[t.topic] || TOPIC_META.general;
  return `<div class="chat-row" style="${tintVars(m.c)}" onclick="openChat(${t.id})">
    <span class="rail"></span>
    <span class="ic">${ic(m.icon, 20)}</span>
    <span class="txt"><span class="nm">${esc(t.subject || m.label)}${t.status === 'closed' ? ' ' + pillHtml('Closed', 'muted') : ''}</span>
      <span class="meta">${esc(t.brief_line || (t.last_body || '').slice(0, 60) || 'No messages yet')}</span>
      <span class="when">${esc(fmtDay(t.last_at))}</span></span>
    ${t.unread ? `<span class="chat-badge">${t.unread}</span>` : '<span class="chev">›</span>'}
  </div>`;
}

/* A dress enquiry is a consultation brief — everything the atelier needs
   before the first fitting. Courses and general questions stay a note. */
const BRIEF = {
  garment: ['What are we making?', [['bridal', 'Bridal gown'], ['evening', 'Evening gown']]],
  look:    ['Which look?', [['first', 'First look — the ceremony'], ['second', 'Second look — the reception'], ['both', 'Both looks']]],
  venue:   ['Where is it held?', [['openair', 'Open air'], ['indoor', 'Indoor venue']]],
  daytime: ['Time of day', [['day', 'Daytime'], ['night', 'Evening']]],
  role:    ['Your role on the day', [['bride', 'The bride'], ['bride_sister', "Bride's sister"], ['groom_sister', "Groom's sister"],
             ['bride_friend', "Bride's friend"], ['bridesmaid', 'Bridesmaid'], ['other', 'Other']]],
};
window.newChat = (topic) => {
  if (topic === 'dress') return dressBrief();
  if (topic === 'course') return courseBooking();
  const m = TOPIC_META[topic] || TOPIC_META.general;
  modal(`<h3>${m.label}</h3>
    <p class="hint sheet-lead">${esc(m.hint)}</p>
    <label>What do you need?</label>
    <input id="cSub" placeholder="${topic === 'course' ? 'Join the next round' : 'A question'}" />
    <label>Your message</label>
    <textarea id="cBody" class="ta-md" placeholder="Write here..."></textarea>
    ${sheetFoot(`<button class="btn sec" onclick="closeModal()">Cancel</button><button class="btn" id="cSend" onclick="sendNewChat(${jsq(topic)})">Send to the studio</button>`)}`);
};
// the client is asked about herself; the studio is asked about her
const BRIEF_STUDIO_LABEL = { role: 'Her role on the day' };
function briefSelect(key, cur, prefix) {
  const [label0, opts] = BRIEF[key];
  const p = prefix || 'b_';
  const label = p === 'b_' ? label0 : (BRIEF_STUDIO_LABEL[key] || label0);
  return `<label>${esc(label)}</label>
    <select id="${p}${key}"${key === 'garment' ? ` onchange="briefLookToggle('${p}')"` : ''}>
      ${opts.map(([v, l]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}
    </select>`;
}
/* The occasion questions, reusable — the client answers them, and so does the studio. */
window.briefFields = (b, prefix) => {
  const p = prefix || 'b_'; b = b || {};
  return `<label>When is the occasion?</label>
    <input id="${p}event_date" type="date" value="${esc(b.event_date || '')}" />
    ${briefSelect('garment', b.garment, p)}
    <div id="${p}lookWrap">${briefSelect('look', b.look, p)}</div>
    ${briefSelect('venue', b.venue, p)}
    ${briefSelect('daytime', b.daytime, p)}
    ${briefSelect('role', b.role, p)}
    <label>Where is she based?</label>
    <input id="${p}area" placeholder="Area or district — so fittings can be planned" value="${esc(b.area || '')}" />
    <label>Inspiration link</label>
    <input id="${p}link" type="url" inputmode="url" placeholder="Pinterest, Instagram, a saved post..." value="${esc(b.link || '')}" />`;
};
window.readBrief = (prefix) => {
  const p = prefix || 'b_';
  const g = document.getElementById(p + 'garment');
  if (!g) return null;
  const val = (k) => { const e = document.getElementById(p + k); return e ? e.value : null; };
  return {
    event_date: val('event_date') || null,
    garment: g.value,
    look: g.value === 'bridal' ? val('look') : null,
    venue: val('venue'), daytime: val('daytime'), role: val('role'),
    area: (val('area') || '').trim() || null,
    link: (val('link') || '').trim() || null,
  };
};
window.dressBrief = () => {
  window._briefMedia = [];
  modal(`<h3>Book an appointment</h3>
    <p class="hint sheet-lead">Tell us about the occasion and when suits you, and we confirm your consultation.</p>
    ${briefFields(null, 'b_')}
    <div class="sec-title">Your appointment</div>
    <label>When would suit you to come in?</label>
    <input id="b_visit_date" type="date" />
    <label>Time of day that suits you</label>
    <select id="b_visit_time">
      <option value="morning">Morning</option>
      <option value="afternoon">Afternoon</option>
      <option value="evening">Evening</option>
    </select>
    <label>Inspiration</label>
    <p class="hint sheet-lead">Photos of what you have in mind — add as many as you like.</p>
    <button class="btn ghost sm" onclick="briefAdd()">＋ Add photos</button>
    <div class="up-bar hidden" id="bUp"><span id="bUpFill"></span></div>
    <div id="bMedia" class="scan-grid sheet-gap"></div>
    <label>Anything else we should know?</label>
    <textarea id="cBody" class="ta-md" placeholder="Fabrics you love, a colour, a deadline..."></textarea>
    ${sheetFoot('<button class="btn sec" onclick="closeModal()">Cancel</button><button class="btn" id="cSend" onclick="sendDressBrief()">Send to the studio</button>')}`);
  briefLookToggle('b_'); briefPaint();
};
/* the look question only makes sense for a bridal gown */
window.briefLookToggle = (prefix) => {
  const p = prefix || 'b_';
  const w = document.getElementById(p + 'lookWrap'); if (!w) return;
  w.style.display = document.getElementById(p + 'garment').value === 'bridal' ? '' : 'none';
};
window.briefAdd = () => {
  const bar = $('#bUp'), fill = $('#bUpFill');
  pickMedia((m) => { window._briefMedia.push(m); if (bar) bar.classList.add('hidden'); briefPaint(); },
    (pct) => { if (bar && fill) { bar.classList.remove('hidden'); fill.style.width = Math.round(pct * 100) + '%'; } });
};
window.briefDel = (i) => { window._briefMedia.splice(i, 1); briefPaint(); };
function briefPaint() {
  const g = $('#bMedia'); if (!g) return;
  g.innerHTML = window._briefMedia.map((m, i) => `<div class="scan-cell">
      ${m.kind === 'video' ? `<video src="${esc(mediaUrl(m.file))}" muted playsinline preload="metadata"></video><span class="scan-play">${ic('play-tri')}</span>`
        : `<img src="${esc(mediaUrl(m.file))}" alt=""/>`}
      <button class="scan-del" onclick="briefDel(${i})" aria-label="Remove">✕</button>
    </div>`).join('') || empty('No photos yet', 'camera', { sm: true, hint: 'Optional' });
}
window.sendDressBrief = async () => {
  const brief = readBrief('b_');
  brief.visit_date = $('#b_visit_date').value || null;
  brief.visit_time = $('#b_visit_time').value;
  const subject = (brief.garment === 'bridal' ? 'Bridal gown' : 'Evening gown') + (brief.event_date ? ' · ' + brief.event_date : '');
  const btn = $('#cSend'); btn.disabled = true; btn.textContent = 'Sending…';
  try {
    const r = await POST('/api/chats', { topic: 'dress', subject, brief,
      body: $('#cBody').value.trim(), media: window._briefMedia });
    closeModal(); toast('Sent ✓'); window._openChatAfter = r.id; go('help');
  } catch (e) { btn.disabled = false; btn.textContent = 'Send to the studio'; toast(e.message); }
};
window.sendNewChat = async (topic) => {
  const body = $('#cBody').value.trim();
  if (!body) return toast('Write your message first');
  const btn = $('#cSend'); btn.disabled = true; btn.textContent = 'Sending…';
  try {
    const r = await POST('/api/chats', { topic, subject: $('#cSub').value.trim(), body });
    closeModal(); toast('Sent ✓'); window._openChatAfter = r.id; go('help');
  } catch (e) { btn.disabled = false; btn.textContent = 'Send to the studio'; toast(e.message); }
};

const BRIEF_WORD = {
  garment: { bridal: 'Bridal gown', evening: 'Evening gown' },
  look: { first: 'First look — ceremony', second: 'Second look — reception', both: 'Both looks' },
  venue: { openair: 'Open air', indoor: 'Indoor venue' },
  daytime: { day: 'Daytime', night: 'Evening' },
  role: { bride: 'The bride', bride_sister: "Bride's sister", groom_sister: "Groom's sister",
    bride_friend: "Bride's friend", bridesmaid: 'Bridesmaid', other: 'Other' },
};
/* the consultation brief, read at a glance */
function briefCard(b) {
  if (!b) return '';
  const row = (k, v) => v ? `<div class="bf-row"><span class="bf-k">${esc(k)}</span><span class="bf-v">${esc(v)}</span></div>` : '';
  if (b.kind === 'course') {
    return `<div class="brief-card">
      <div class="bf-head">The booking</div>
      ${row('Round', b.round_name || 'Not decided yet')}
      ${row('Attending', { onsite: 'In the studio', online: 'Online', either: 'Either works' }[b.mode])}
      ${row('Could start', b.start_from ? fmtDay(b.start_from) : null)}
    </div>`;
  }
  const rows = [
    row('Occasion', b.event_date ? fmtDay(b.event_date) : null),
    row('Garment', BRIEF_WORD.garment[b.garment]),
    row('Look', BRIEF_WORD.look[b.look]),
    row('Venue', BRIEF_WORD.venue[b.venue]),
    row('Time of day', BRIEF_WORD.daytime[b.daytime]),
    row('Her role', BRIEF_WORD.role[b.role]),
    row('Based in', b.area),
    row('Wants to come', b.visit_date ? fmtDay(b.visit_date) + (b.visit_time ? ' · ' + b.visit_time : '') : (b.visit_time || null)),
    b.link ? `<div class="bf-row"><span class="bf-k">Inspiration</span>
      <a class="bf-v" href="${esc(b.link)}" target="_blank" rel="noopener">Open the link</a></div>` : '',
  ].join('');
  // a brief with nothing filled in gives nothing, so the caller can show its
  // empty-state block instead of a thin empty box
  if (!rows.trim()) return '';
  return `<div class="brief-card">
    <div class="bf-head">The brief</div>
    ${rows}
  </div>`;
}
/* A conversation is a screen of its own, not a sheet */
window.openChat = (id) => { window._threadId = id; go('chat'); };

PAGES.chat = async (c) => {
  const id = window._threadId;
  if (!id) return go(canApp('messages', 'view') ? 'chats' : 'help');
  const r = await GET('/api/chats/' + id);
  const m = TOPIC_META[r.thread.topic] || TOPIC_META.general;
  c.innerHTML = '<div class="home-lux">' +
    `<div class="chat-head">
      <div class="ct-name">${esc(r.thread.subject || m.label)}</div>
      <div class="ct-sub">${esc(r.studio ? `${r.thread.user_name} · ${roleLabel(r.thread.user_role)}` : 'Dalia Bassel studio')}${r.thread.status === 'closed' ? ' · handled' : ''}</div>
    </div>
    ${briefCard(r.thread.brief)}
    <div class="chat-log" id="chatLog">${chatBubbles(r)}</div>
    <div class="composer">
      <button class="comp-ic" onclick="chatPic(${id})" aria-label="Send a photo">${ic('camera')}</button>
      <textarea id="chatMsg" class="comp-in" rows="1" placeholder="Message…" oninput="growComposer(this)"></textarea>
      <button class="comp-send" id="chatSend" onclick="sendChat(${id})" aria-label="Send">↑</button>
    </div>
    ${r.studio ? `<button class="btn sec chat-close" onclick="closeThread(${id},'${r.thread.status === 'closed' ? 'open' : 'closed'}')">${r.thread.status === 'closed' ? 'Reopen this conversation' : 'Mark as handled'}</button>` : ''}
    </div>`;
  const log = $('#chatLog'); if (log) log.scrollTop = log.scrollHeight;
  refreshNotifBadge();
};
window.chatPic = (id) => pickImage(async (b64) => { await POST(`/api/chats/${id}/messages`, { image: b64 }); go('chat'); });
window.sendChat = async (id) => {
  const box = $('#chatMsg'); const body = box.value.trim();
  if (!body) return toast('Write a message first');
  const btn = $('#chatSend'); btn.disabled = true;
  try { await POST(`/api/chats/${id}/messages`, { body }); await go('chat'); }
  catch (e) { btn.disabled = false; toast(e.message); }
};
window.closeThread = async (id, status) => { await PUT('/api/chats/' + id, { status }); toast('Saved'); go('chat'); };


/* ---------- chat bubbles ---------- */
const _asDate = (s) => new Date(String(s).replace(' ', 'T') + (String(s).endsWith('Z') ? '' : 'Z'));
const hm = (s) => { const d = _asDate(s); return isNaN(d) ? '' :
  d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); };
function dayLabel(s) {
  const d = _asDate(s); if (isNaN(d)) return '';
  // the studio's day here too, or a message sent after nine in the evening
  // comes back headed Yesterday while it is still being typed
  const day = dayIn(d, STUDIO_TZ);
  const todayStr = today();
  const y = dayIn(new Date(Date.now() - 86400000), STUDIO_TZ);
  if (day === todayStr) return 'Today';
  if (day === y) return 'Yesterday';
  // the same "8 Oct" as every list (the year only when it is not this one)
  return fmtDay(day);
}
function chatBubbles(r) {
  if (!r.messages.length) return empty('No messages yet', 'message-circle', { sm: true });
  let lastDay = '', out = '';
  r.messages.forEach((x, i) => {
    const day = String(x.created_at).slice(0, 10);
    if (day !== lastDay) { out += `<div class="chat-day"><span>${esc(dayLabel(x.created_at))}</span></div>`; lastDay = day; }
    const mine = r.studio ? !!x.from_studio : !x.from_studio;
    const prev = r.messages[i - 1];
    const sameAsPrev = prev && !!prev.from_studio === !!x.from_studio && String(prev.created_at).slice(0, 10) === day;
    const who = x.from_studio ? (r.studio ? x.author_name : 'Dalia Bassel') : (r.studio ? x.author_name : 'You');
    const media = (x.media || []).map((m) => m.file ? m : null).filter(Boolean);
    out += `<div class="msg ${mine ? 'mine' : 'theirs'}${sameAsPrev ? ' cont' : ''}">
      ${!mine && !sameAsPrev ? `<span class="msg-ava">${esc(initials(who))}</span>` : '<span class="msg-ava blank"></span>'}
      <div class="bub">
        ${!sameAsPrev ? `<div class="bub-who">${esc(who)}</div>` : ''}
        ${media.length ? `<div class="bub-media">${gallery(media)}</div>` : ''}
        ${x.image ? `<img class="bub-img" src="${esc(mediaUrl(x.image))}" onclick="lightbox(${jsq(mediaUrl(x.image))})" alt=""/>` : ''}
        ${x.body ? `<div class="bub-t">${esc(x.body)}</div>` : ''}
        <span class="bub-time">${esc(hm(x.created_at))}</span>
      </div>
    </div>`;
  });
  return out;
}
window.growComposer = (el) => { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 120) + 'px'; };

window.briefCard = briefCard;
window.BRIEF_WORD = BRIEF_WORD;


/* ---------- booking a place on a course ---------- */
window.courseBooking = async () => {
  let rounds = [];
  try { rounds = await GET('/api/public/rounds'); } catch (e) {}
  modal(`<h3>Book a course</h3>
    <p class="hint sheet-lead">Tell us which round suits you and we hold you a place.</p>
    <label>Which round?</label>
    <select id="cb_round">
      ${rounds.map((r) => `<option value="${r.id}">${esc(r.name)}${r.start_date ? ' · starts ' + esc(fmtDay(r.start_date)) : ''}</option>`).join('')}
      <option value="">Not sure yet — advise me</option>
    </select>
    <label>How would you like to attend?</label>
    <select id="cb_mode">
      <option value="onsite">In the studio</option>
      <option value="online">Online</option>
      <option value="either">Either works</option>
    </select>
    <label>When could you start?</label>
    <input id="cb_start" type="date" />
    <label>Anything we should know?</label>
    <textarea id="cSub" class="hidden"></textarea>
    <textarea id="cBody" class="ta-md" placeholder="Your level, the days that suit you..."></textarea>
    ${sheetFoot('<button class="btn sec" onclick="closeModal()">Cancel</button><button class="btn" id="cSend" onclick="sendCourseBooking()">Send to the studio</button>')}`);
  window._cbRounds = rounds;
};
window.sendCourseBooking = async () => {
  const rid = $('#cb_round').value;
  const round = (window._cbRounds || []).find((r) => String(r.id) === String(rid));
  const brief = {
    kind: 'course',
    round_id: rid ? Number(rid) : null,
    round_name: round ? round.name : null,
    mode: $('#cb_mode').value,
    start_from: $('#cb_start').value || null,
  };
  const subject = round ? round.name : 'A place on a course';
  const btn = $('#cSend'); btn.disabled = true; btn.textContent = 'Sending…';
  try {
    const r = await POST('/api/chats', { topic: 'course', subject, brief, body: $('#cBody').value.trim() });
    closeModal(); toast('Sent ✓'); window._openChatAfter = r.id; go('help');
  } catch (e) { btn.disabled = false; btn.textContent = 'Send to the studio'; toast(e.message); }
};
