import { useEffect, useState } from 'react';
import { GET, POST, DEL, today, toast, fmtDay, plainError } from './api.js';
import { fmtDur } from './shiftRules.js';

/* Log hours, in React: the same small box the current app opens (which dress,
   how long, what she did, this week's entries) with the same markup and class
   names, so the one stylesheet draws both. She sees hours, never money. */
const LEVELS = ['none', 'own', 'view', 'edit', 'approve', 'full'];
const EMPLOYEES = ['admin', 'manager', 'staff'];
export function canApp(user, app, lv) {
  const r = user && user.rights;
  const have = r && r._all ? 'full' : (r && r.apps && r.apps[app]) || (user && user.role === 'admin' ? 'full' : 'none');
  return LEVELS.indexOf(have) >= LEVELS.indexOf(lv || 'own');
}
/* Somebody who works here and can see the dress book is offered the rest of
   her day at check-out. Anything that goes wrong just means no offer. */
export async function hoursOffer(user) {
  try {
    if (!user || !EMPLOYEES.includes(user.role) || !canApp(user, 'dresses', 'view')) return null;
    const p = await GET('/api/my-dresses-to-log');
    if (!p || !p.dresses || !p.dresses.length) return null;
    const left = p.today ? Number(p.today.left_minutes) || 0 : 0;
    if (left < 5) return null;
    return { list: p, minutes: Math.min(960, Math.round(left / 5) * 5) };
  } catch (e) { return null; }
}

// the one way a length of time is written, in both apps: "7h 30m", "2h", "45m"
export const hm = fmtDur;
const weekAgo = () => new Date(Date.parse(today() + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
function fullDay(cfg, user) {
  const p = (s, d) => { const [h, m] = String(s || d).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const len = p(user.shift_end || cfg.check_out_time, '17:00') - p(user.shift_start || cfg.check_in_time, '09:00');
  return len > 0 && len <= 960 ? len : 480;
}

export default function LogHours({ user, cfg, list, prefillMinutes, fromCheckout, onClose }) {
  const dresses = (list && list.dresses) || [];
  const first = dresses.find((d) => d.mine) || (dresses.length === 1 ? dresses[0] : null);
  const [dress, setDress] = useState(first ? String(first.id) : '');
  const [date, setDate] = useState(today());
  const [minutes, setMinutes] = useState(Math.min(960, Math.max(0, Math.round(Number(prefillMinutes) || 0))) || 60);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [week, setWeek] = useState(null);
  const full = fullDay(cfg || {}, user || {});
  const start = Math.round(Number(prefillMinutes) || 0);

  // a week that could not be fetched is an error with Try again, never "nothing logged"
  const [weekErr, setWeekErr] = useState(null);
  const loadWeek = () => {
    setWeekErr(null);
    return GET('/api/dress-hours?mine=1&from=' + weekAgo()).then(setWeek).catch((e) => { setWeek([]); setWeekErr(e); });
  };
  useEffect(() => { loadWeek(); }, []);

  const set = (m) => setMinutes(Math.min(960, Math.max(0, Number(m) || 0)));
  const step = (d) => set(Math.round((minutes + d) / 15) * 15 || (d > 0 ? 15 : 0));
  const chips = [[60, '1h'], [120, '2h'], [210, '3h 30m'], [full, 'Full day']];
  if (start && !chips.some(([m]) => m === start)) chips.push([start, 'Today ' + hm(start)]);

  const save = async () => {
    if (saving) return;
    if (!dress) return setErr('Which dress was it?');
    if (!(minutes >= 1)) return setErr('How long did you work on it?');
    setSaving(true); setErr('');
    try {
      await POST('/api/dress-hours', { dress_id: Number(dress), date: date || today(), minutes, note: note.trim() || null });
      toast(`${hm(minutes)} logged ✓`);
      onClose();
    } catch (e) { setErr(plainError(e)); setSaving(false); }
  };
  const del = async (id) => {
    if (!window.confirm('Take these hours off?')) return;
    try { await DEL('/api/dress-hours/' + id); toast('Taken off'); loadWeek(); } catch (e) { toast(plainError(e), 'error'); }
  };
  const total = (week || []).reduce((t, r) => t + (Number(r.minutes) || 0), 0);

  /* Drawn as openLogHours() draws it in the app in service: a header row with
     a 40 px ✕, the fields, a "How long?" stepper of round 44 px buttons, this
     week's entries as ordinary list rows, and Skip / Save stuck to the foot. */
  return (
    <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal has-foot" role="dialog" aria-modal="true">
        <div className="sheet-head">
          <h3>🕒 Log my hours</h3>
          <button type="button" className="icon-btn close" onClick={onClose} aria-label="Close" title="Close">✕</button>
        </div>
        {fromCheckout && <p className="hint modal-intro">Which dress did you work on today, and for how long? You can skip this.</p>}
        <div className="lh">
          <label htmlFor="lh_dress">Which dress?</label>
          <div className="dpick">
            <select id="lh_dress" value={dress} onChange={(e) => setDress(e.target.value)}>
              <option value="">— Which dress? —</option>
              {dresses.map((d) => <option key={d.id} value={String(d.id)}>👗 {d.label || 'Dress #' + d.id}</option>)}
            </select>
          </div>
          <label htmlFor="lh_date">Day</label>
          <input id="lh_date" type="date" value={date} max={today()} min={weekAgo()} onChange={(e) => setDate(e.target.value)} />
          <label>How long?</label>
          <div className="lh-step">
            <button type="button" className="icon-btn lg" onClick={() => step(-15)} aria-label="15 minutes less" title="15 minutes less">−</button>
            <div className="lh-big" id="lh_show" aria-live="polite">{hm(minutes)}</div>
            <button type="button" className="icon-btn lg" onClick={() => step(15)} aria-label="15 minutes more" title="15 minutes more">＋</button>
          </div>
          <div className="filters lh-chips">
            {chips.map(([m, l]) => (
              <button type="button" key={l} className={'chip' + (m === minutes ? ' active' : '')} aria-pressed={m === minutes} onClick={() => set(m)}>{l}</button>
            ))}
          </div>
          <label htmlFor="lh_note">What did you do? <span className="hint">(optional)</span></label>
          <input id="lh_note" maxLength={300} placeholder="e.g. sewed the bodice lining" value={note} onChange={(e) => setNote(e.target.value)} />
          {err ? <div className="err" id="lhErr">{err}</div> : <div className="err hidden" id="lhErr" />}
          <div className="t-label lh-wk-t">This week</div>
          <div id="lh_week">
            {week === null ? <div className="spinner" />
              : weekErr ? (
                <div className="load-error" role="alert">
                  <span className="le-ic" aria-hidden="true">⚠️</span>
                  <span className="le-t">{plainError(weekErr)}</span>
                  <button type="button" className="btn sec sm" onClick={() => { setWeek(null); loadWeek(); }}>Try again</button>
                </div>
              ) : week.length ? (
                <>
                  <div className="card lh-week">
                    {week.map((r) => (
                      <div className="list-row" key={r.id}>
                        <span className="lr-pic" aria-hidden="true">🧵</span>
                        <div className="lr-main">
                          <div className="lr-t">{r.dress_label || 'Dress #' + r.dress_id}</div>
                          <div className="lr-d">{fmtDay(r.date)}{r.note ? ' · ' + r.note : ''}</div>
                        </div>
                        <div className="lr-amt">{hm(r.minutes)}</div>
                        {r.can_delete && (
                          <button type="button" className="icon-btn plain danger" onClick={() => del(r.id)}
                            aria-label="Take these hours off" title="Take these hours off">🗑</button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="hint lh-tot">{hm(total)} in all</div>
                </>
              ) : (
                <div className="empty sm">
                  <div className="em" aria-hidden="true">🧵</div>
                  <b className="empty-h">Nothing logged this week yet</b>
                </div>
              )}
          </div>
          <div className="sheet-foot">
            {fromCheckout && <button type="button" className="btn sec" onClick={onClose}>Skip</button>}
            <button type="button" className="btn" id="lhSave" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
