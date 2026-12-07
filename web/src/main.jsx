import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GET, setStudioTz } from './api.js';
import { legacyUrl } from './nav.js';
import Shell from './Shell.jsx';
import MyCheck from './pages/MyCheck.jsx';

/* The screens that live here. Everything else is still the app in service, and
   `go` hands anybody asking for one of those straight back to it — so there is
   never a door in this app that opens onto nothing. */
const PAGES = {
  mycheck: MyCheck,
};

/* Light / dark / automatic: the same choice as the app in service — the same
   data-theme attribute on <html>, the same 'dalia_theme' key on this device,
   the same status-bar colour (--theme-bar in public/styles.css). The little
   script in index.html sets it before the first paint; this keeps it in step
   when the phone switches between light and dark on "automatic", and when the
   choice is changed under Me in the other app. */
const THEME_KEY = 'dalia_theme';
const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function applyTheme() {
  let p = 'auto';
  try { const v = localStorage.getItem(THEME_KEY); if (v === 'light' || v === 'dark') p = v; } catch (e) { /* no storage: automatic */ }
  const mode = p === 'auto' ? (darkQuery && darkQuery.matches ? 'dark' : 'light') : p;
  document.documentElement.setAttribute('data-theme', mode);
  // the status bar takes --theme-bar from styles.css (one place for the colour)
  const bar = document.querySelector('meta[name="theme-color"]');
  const v = getComputedStyle(document.documentElement).getPropertyValue('--theme-bar').trim();
  if (bar && v) bar.setAttribute('content', v);
}
if (darkQuery) {
  if (darkQuery.addEventListener) darkQuery.addEventListener('change', applyTheme); else if (darkQuery.addListener) darkQuery.addListener(applyTheme);
}
window.addEventListener('storage', (e) => { if (e.key === THEME_KEY || e.key === null) applyTheme(); });
applyTheme();

function App() {
  const [boot, setBoot] = useState(null);         // { user, cfg } | { error }
  const [page, setPage] = useState('mycheck');

  useEffect(() => {
    (async () => {
      try {
        const [me, cfg] = await Promise.all([GET('/api/me'), GET('/api/settings')]);
        if (!me || !me.user) return setBoot({ signedOut: true });
        setStudioTz(cfg && cfg.studio_tz);
        setBoot({ user: me.user, cfg: cfg || {} });
      } catch (e) { setBoot({ signedOut: true }); }
    })();
  }, []);

  const go = (key, opt) => {
    if (PAGES[key] && !(opt && opt.legacy)) return setPage(key);
    location.href = legacyUrl(key);               // not rewritten yet
  };

  if (!boot) return <div className="spinner" />;
  // Signing in is still the old app's job; the session cookie is the same one,
  // so coming back here afterwards just works.
  if (boot.signedOut) { location.href = '/'; return <div className="spinner" />; }

  const Page = PAGES[page] || MyCheck;
  return (
    <Shell user={boot.user} page={page} go={go}>
      <Page user={boot.user} cfg={boot.cfg} go={go} />
    </Shell>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
