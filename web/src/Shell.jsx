import { useEffect, useState } from 'react';
import { initials, roleLabel, mediaUrl, GET } from './api.js';
import { bottomItems, legacyUrl } from './nav.js';

/* A drawn bell rather than an emoji — it sits on the line properly and follows
   the type colour. */
function Bell() {
  return (
    <svg className="bell-ic" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3a5.6 5.6 0 0 0-5.6 5.6v3.03c0 .5-.18.98-.5 1.36l-.94 1.1A1.2 1.2 0 0 0 5.88 16h12.24a1.2 1.2 0 0 0 .92-1.97l-.94-1.1a2.1 2.1 0 0 1-.5-1.36V8.6A5.6 5.6 0 0 0 12 3Z"
        stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9.9 19a2.2 2.2 0 0 0 4.2 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function Avatar({ user, cls = 'pav' }) {
  if (user && user.avatar) {
    return (
      <span className={cls} style={{ padding: 0, overflow: 'hidden' }}>
        <img src={mediaUrl(user.avatar)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
      </span>
    );
  }
  return <span className={cls}>{initials(user && user.name)}</span>;
}

/* The frame every screen sits in: the bar across the top and the four buttons
   along the bottom — the same two the app in service draws, down to the class
   names, because they share the one stylesheet. There is no side drawer any
   more: the logo and her name open her profile, exactly as they do there. */
export default function Shell({ user, page, go, children }) {
  const [unread, setUnread] = useState(0);
  const bottom = bottomItems(user);

  // The bell's count, as the top bar of the app in service shows it. A count
  // that cannot be fetched is simply not shown — it is no reason to fail.
  useEffect(() => {
    let live = true;
    const load = () => GET('/api/notifications/count')
      .then((r) => { if (live) setUnread(Number(r && r.unread) || 0); })
      .catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => { live = false; clearInterval(t); };
  }, []);

  const open = (k, opt) => go(k, opt);
  // Back: to the page she came from when there is one, otherwise to the apps,
  // which is where the back arrow of the app in service ends up too.
  const back = () => {
    let same = false;
    try { same = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { /* no referrer */ }
    if (same && history.length > 1) history.back();
    else location.href = legacyUrl('apps');
  };

  return (
    <>
      <div className="app">
        <div className="topbar">
          <button type="button" className="icon-btn back-btn" id="backBtn" onClick={back} aria-label="Back" title="Back" style={{ display: 'flex' }}>‹</button>
          <div className="logo" role="button" tabIndex={0} aria-label="My profile" title="My profile" style={{ cursor: 'pointer' }}
            onClick={() => open('profile')} onKeyDown={(e) => { if (e.key === 'Enter') open('profile'); }}>DB</div>
          <h1>Dalia Bassel</h1>
          <button type="button" className="icon-btn bell-btn" onClick={() => open('notifications')} aria-label="Notifications" title="Notifications">
            <Bell />
            {unread > 0 && <span className="bell-badge" id="bellBadge">{unread > 99 ? '99+' : unread}</span>}
          </button>
          <button type="button" className="profile-btn" onClick={() => open('profile')} aria-label={user.name} title={user.name}>
            <span className="who">{user.name}<br /><span className="muted">{roleLabel(user.role)}</span></span>
            <Avatar user={user} />
          </button>
        </div>
        <div className="content" id="content">{children}</div>
      </div>
      <div className="bottomnav bn4 bn-apps" id="nav">
        {bottom.map(([k, label, ic, opt]) => (
          <button type="button" key={k} data-p={k} className={page === k ? 'active' : ''} onClick={() => open(k, opt)}>
            <span className="ic">{ic}</span>{label}
          </button>
        ))}
      </div>
    </>
  );
}
