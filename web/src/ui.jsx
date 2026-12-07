import ICONS from 'virtual:dalia-icons';
import { plainError } from './api.js';

/* The small shared pieces, drawn as the app in service draws them (app.js),
   class for class, so the one stylesheet gives both apps the same look.

   Ic: one line icon from the one icon set. The paths are the very ICONS of
   public/app.js, handed over at build time (see vite.config.js), so an icon
   here is the same drawing as there: 24 grid, stroke 1.5, in currentColor. */
export function Ic({ name, size = 22, cls }) {
  const s = Number(size) || 22;
  return (
    <svg className={'ic-svg' + (cls ? ' ' + cls : '')} width={s} height={s} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"
      // the paths are our own constant drawings from app.js, never anybody's input
      dangerouslySetInnerHTML={{ __html: ICONS[name] || ICONS.info }} />
  );
}
export const hasIcon = (v) => Object.prototype.hasOwnProperty.call(ICONS, v);
/* an icon slot: an icon name draws the icon; anything else (initials, "◐") is shown as it is */
export const Glyph = ({ v, size }) => (hasIcon(v) ? <Ic name={v} size={size} /> : (v == null ? null : String(v)));

/* empty(): a line icon on a soft square, one bold line, an optional hint */
export function Empty({ msg, icon, hint, sm }) {
  return (
    <div className={'empty' + (sm ? ' sm' : '')}>
      <div className="em" aria-hidden="true"><Glyph v={icon || 'inbox'} size={sm ? 22 : 28} /></div>
      <b className="empty-h">{msg}</b>
      {hint ? <div className="empty-s">{hint}</div> : null}
    </div>
  );
}

/* errorBlock(): "could not load", in red, with Try again — never the look of empty */
export function ErrorBlock({ error, onRetry }) {
  return (
    <div className="load-error" role="alert">
      <span className="le-ic" aria-hidden="true"><Ic name="alert" size={20} /></span>
      <span className="le-t">{plainError(error)}</span>
      <button type="button" className="btn sec sm" onClick={onRetry}>Try again</button>
    </div>
  );
}

/* pillHtml(): a status word as a small pill, sentence case */
export function Pill({ text, kind }) {
  const k = ['ok', 'warn', 'bad', 'muted'].includes(kind) ? kind : 'muted';
  const t = String(text == null ? '' : text);
  return <span className={'pill ' + k}>{t.charAt(0).toUpperCase() + t.slice(1)}</span>;
}

/* iconBtn(): a round 40 px button holding only an icon, with its label */
export function IconBtn({ icon, label, onClick, cls }) {
  return (
    <button type="button" className={'icon-btn' + (cls ? ' ' + cls : '')} onClick={onClick} aria-label={label} title={label}>
      <Glyph v={icon} size={18} />
    </button>
  );
}

/* listRow(): icon, title over a grey line, the amount on the right, then any
   extra (one small button). Long titles shorten with "…"; the amount never wraps. */
export function ListRow({ icon, title, sub, amount, amountCls, end }) {
  return (
    <div className="list-row">
      {icon != null && icon !== '' ? <span className="lr-pic">{hasIcon(icon) ? <Ic name={icon} size={20} /> : icon}</span> : null}
      <div className="lr-main">
        <div className="lr-t" dir="auto">{title}</div>
        {sub ? <div className="lr-d">{sub}</div> : null}
      </div>
      {amount != null && amount !== '' ? <div className={'lr-amt' + (amountCls ? ' ' + amountCls : '')}>{amount}</div> : null}
      {end || null}
    </div>
  );
}

/* kpis(): two or three figures side by side; a short figure is drawn big */
export function Kpis({ cells }) {
  const c = (cells || []).filter(Boolean);
  const short = (v) => String(v == null ? '' : v).trim().length <= 8;
  return (
    <div className={'kpis' + (c.length === 2 ? ' two' : '')}>
      {c.map(([l, v, cls]) => (
        <div className="kpi" key={l}>
          <div className="t-label">{l}</div>
          <div className={'kpi-v' + (cls ? ' ' + cls : '') + (short(v) ? ' big' : '')}>{v}</div>
        </div>
      ))}
    </div>
  );
}
