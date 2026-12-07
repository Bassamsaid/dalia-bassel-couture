import { useEffect, useRef, useState } from 'react';
import { GET } from './api.js';
import { bottomItems, legacyUrl } from './nav.js';
import { Ic } from './ui.jsx';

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

/* The back arrow, the same size and line weight as the bell (backIcon() in
   the app in service). */
function BackArrow() {
  return (
    <svg className="back-ic" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* The frame every screen sits in: the bar across the top and the four buttons
   along the bottom — the same two the app in service draws, down to the class
   names, because they share the one stylesheet: the back arrow, the bell, and
   between them the wordmark, which shows on the apps screen only (never here,
   so it stays hidden). Once the page's large title has scrolled up behind the
   bar, its name shows small in the middle of the bar instead (.tb-titled, as
   syncBarTitle() does there). Her profile is under Me along the bottom. */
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

  // the wordmark belongs to the apps screen, which is never one of these
  useEffect(() => { document.documentElement.classList.remove('is-home'); }, []);

  // The bar's small title: read from the large one the page drew, never set by
  // hand, so it always says what the page says. It only reads; it changes
  // nothing on the page.
  const barRef = useRef(null);
  const [barTitle, setBarTitle] = useState('');
  const [titled, setTitled] = useState(false);
  useEffect(() => {
    let raf = 0;
    const sync = () => {
      raf = 0;
      const tb = barRef.current;
      const h = document.querySelector('#content .app-head-t');
      const on = !!(tb && h) && h.getBoundingClientRect().bottom < tb.getBoundingClientRect().bottom;
      if (on) setBarTitle(h.textContent);
      setTitled(on);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(sync); };
    window.addEventListener('scroll', onScroll, { passive: true });
    sync();
    return () => { window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [page]);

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
        <div className={'topbar' + (titled ? ' tb-titled' : '')} id="topbar" ref={barRef}>
          <button type="button" className="icon-btn back-btn" id="backBtn" onClick={back} aria-label="Back" title="Back"><BackArrow /></button>
          <h1 className="tb-mid">
            <span className="wordmark" aria-label="Dalia Bassel Couture">
              <span className="wm-1" aria-hidden="true">Dalia Bassel</span><span className="wm-2" aria-hidden="true">Couture</span>
            </span>
            <span className="tb-t" id="tbTitle" dir="auto" aria-hidden="true">{barTitle}</span>
          </h1>
          <button type="button" className="icon-btn bell-btn" onClick={() => open('notifications')} aria-label="Notifications" title="Notifications">
            <Bell />
            {unread > 0 && <span className="bell-badge" id="bellBadge">{unread > 99 ? '99+' : unread}</span>}
          </button>
        </div>
        <div className="content" id="content">{children}</div>
      </div>
      <div className="bottomnav bn4 bn-apps" id="nav">
        {bottom.map(([k, label, ic, opt]) => (
          <button type="button" key={k} data-p={k} className={page === k ? 'active' : ''} onClick={() => open(k, opt)}>
            <span className="ic"><Ic name={ic} size={24} /></span>{label}
          </button>
        ))}
      </div>
    </>
  );
}
