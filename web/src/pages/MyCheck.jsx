import { useEffect, useState } from 'react';
import { GET, POST, today, fmtDay, plainError, toast, STUDIO_TZ } from '../api.js';
import { attMins, fmtDur, clockIn, runningSince, shift, dayMarks, markPills, hhmmOf, getPosition } from '../shiftRules.js';
import FormModal from '../FormModal.jsx';
import LogHours, { hoursOffer } from '../LogHours.jsx';
import { Ic, Pill, Empty, ErrorBlock, ListRow, Kpis } from '../ui.jsx';

/* the one status pill of the app in service (pillHtml): an off day grey,
   overtime and on time green, late red */
const PILL_KIND = { off: 'muted', over: 'ok', ok: 'ok', late: 'bad' };
function Pills({ marks }) {
  return <div className="d-pills">{markPills(marks).map(([k, label], i) => <Pill key={i} text={label} kind={PILL_KIND[k]} />)}</div>;
}
/* "Monday", for the day on a row, as weekdayName() in the app in service */
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function weekdayName(date) {
  const d = new Date(String(date) + 'T12:00:00Z');
  return isNaN(d) ? '' : WEEKDAY[d.getUTCDay()];
}

/* The page's heading, as headRow() draws it in the app in service: the name
   in the serif, large, under the top bar. The way back is the arrow in the bar
   and Apps along the bottom. */
function Head({ title }) {
  return (
    <div className="app-head page-head">
      <h2 className="app-head-t t-page" dir="auto">{title}</h2>
    </div>
  );
}

/* Her day: where it stands now, what it has come to this month, and the days
   behind it. The owner's screen and the staff's are the same screen — only who
   she asks when she forgets differs, because she is who the others ask. */
export default function MyCheck({ user, cfg, go }) {
  const [att, setAtt] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(null);
  // after a check-out: which dress was the day spent on (one tap, or Skip)
  const [hours, setHours] = useState(null);
  // a list that could not be fetched shows an error with Try again, not a spinner for ever
  const [loadErr, setLoadErr] = useState(null);

  const load = () => GET('/api/attendance?mine=1')
    .then((a) => { setLoadErr(null); setAtt(a); })
    .catch((e) => { if (att) toast(plainError(e), 'error'); else setLoadErr(e); });
  useEffect(() => { load(); }, []);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);

  if (!att) {
    return (
      <>
        <Head title="My day" />
        {loadErr
          ? <ErrorBlock error={loadErr} onRetry={() => { setLoadErr(null); load(); }} />
          : <div className="spinner" />}
      </>
    );
  }

  const s = shift(cfg, user);
  const rec = att.find((a) => a.date === today());
  const st = (!rec || !rec.check_in) ? 'out' : (!rec.check_out ? 'in' : 'done');
  const marks = rec ? dayMarks(rec, cfg, user) : null;
  const month = today().slice(0, 7);
  const mine = att.filter((a) => a.date.slice(0, 7) === month).map((a) => ({ a, m: dayMarks(a, cfg, user) }));
  const lateTotal = mine.reduce((x, r) => x + r.m.late, 0);
  const overTotal = mine.reduce((x, r) => x + r.m.over, 0);
  const lateDays = mine.filter((r) => r.m.late).length;

  const check = async () => {
    if (busy) return;
    // The first tap of the day says "I have arrived", which is almost never what
    // it means after going-home time: somebody who forgot to check in this
    // morning taps on her way out, and the day is written down as arriving and
    // leaving at the same minute. So at that hour it asks rather than guesses.
    if (st === 'out') {
      const [h, m] = clockIn(new Date(), STUDIO_TZ).split(':').map(Number);
      const nowMin = h * 60 + m;
      if (nowMin > s.outMin && !window.confirm(
        `It is ${hhmmOf(nowMin)}, and nothing is written down for you today.\n\n`
        + `Tapping now writes it down as you ARRIVING at ${hhmmOf(nowMin)}.\n\n`
        + 'Is that right — are you only getting here now?\n\n'
        + 'If you forgot to check in this morning, choose Cancel and put the day right instead.')) {
        setForm(user.role === 'admin' ? 'fix' : 'ask');
        return;
      }
    }
    setBusy(true);
    try {
      // the button she pressed, so a retried request can never flip in to out
      const body = { intent: st === 'out' ? 'in' : 'out' };
      if (cfg.geo_enabled === '1' && cfg.geo_lat) {
        toast('Getting your location…');
        try { const pos = await getPosition(); body.lat = pos.coords.latitude; body.lng = pos.coords.longitude; }
        catch (e) { toast(e.code === 1 ? 'Please allow location to check in' : 'Could not get your location — try again'); return; }
      }
      const r = await POST('/api/attendance/check', body);
      toast({ in: 'Checked in ✓', out: 'Checked out ✓', already_in: `Already checked in at ${r.time}`, already_out: `Already checked out at ${r.time}` }[r.action] || 'Done');
      await load();
      // the check-out is already written; the offer can only add to it, never stop it
      if (r.action === 'out') hoursOffer(user).then((o) => { if (o) setHours(o); });
    } catch (e) { toast(plainError(e), 'error'); } finally { setBusy(false); }
  };

  return (
    <>
      <Head title="My day" />

      <div className="card checkin">
        <div className="ck-clock">{clockIn(now, STUDIO_TZ)}</div>
        <div className="ck-date">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}</div>
        <div className="ck-shift">
          Your shift · {hhmmOf(s.inMin)} – {hhmmOf(s.outMin)}
          {s.grace ? ` · ${s.grace}m grace` : ''}
        </div>

        {st === 'done'
          ? <div className="ck-ring done"><span className="ic"><Ic name="check" /></span><span className="lbl">Done</span></div>
          : (
            <button className={'ck-ring ' + st} onClick={check} disabled={busy}>
              <span className="ic"><Ic name={st === 'out' ? 'clock' : 'log-out'} /></span>
              <span className="lbl">{st === 'out' ? 'Check in' : 'Check out'}</span>
            </button>
          )}

        {st === 'out' && <div className="ck-status"><span className="muted">No check-in yet — tap to start your day</span></div>}
        {st === 'in' && (
          <div className="ck-running">
            <div className="run-k">Working since {rec.check_in}</div>
            <div className="run-t">{runningSince(rec.check_in)}</div>
            {marks && marks.late
              ? <div className="d-pills"><Pill text={`Came in ${fmtDur(marks.late)} late`} kind="bad" /></div>
              : null}
          </div>
        )}
        {st === 'done' && (
          <>
            <div className="ck-pills">
              <div className="ck-pill"><div className="k">In</div><div className="v">{rec.check_in}</div></div>
              <div className="ck-pill"><div className="k">Out</div><div className="v">{rec.check_out}</div></div>
              <div className="ck-pill"><div className="k">Worked</div><div className="v">{fmtDur(attMins(rec.check_in, rec.check_out))}</div></div>
            </div>
            <Pills marks={marks} />
          </>
        )}
      </div>

      {/* The owner has nobody to ask — she is who the others ask — so she puts
          her own day right. Everybody else asks, and waits to be approved. */}
      {user.role === 'admin'
        ? <button type="button" className="btn ghost sm ck-fix" onClick={() => setForm('fix')}><Ic name="pen" size={16} cls="ic-lead" />Forgot to check in/out? Put the day right</button>
        : <button type="button" className="btn ghost sm ck-fix" onClick={() => setForm('ask')}><Ic name="clock" size={16} cls="ic-lead" />Forgot to check in/out? Request a manual log</button>}

      {form === 'fix' && (
        <FormModal heading="Put the day right" onClose={() => setForm(null)}
          fields={[
            { name: 'date', label: 'Day', type: 'date', required: true, value: today() },
            { name: 'check_in', label: 'In', type: 'time', value: (rec && rec.check_in) || '' },
            { name: 'check_out', label: 'Out', type: 'time', value: (rec && rec.check_out) || '' },
          ]}
          onSubmit={async (d) => {
            const r = await POST('/api/attendance', { ...d, user_id: user.id, note: 'by hand' });
            toast(r && r.corrected ? 'Day put right ✓' : 'Day written down ✓');
            await load();
          }} />
      )}
      {form === 'ask' && (
        <FormModal heading="Request manual log" onClose={() => setForm(null)}
          fields={[
            { name: 'date', label: 'Day', type: 'date', required: true, value: today() },
            { name: 'time', label: 'Time', type: 'time' },
            { name: 'reason', label: 'Reason (optional)' },
          ]}
          onSubmit={async (d) => {
            await POST('/api/attendance-requests', { ...d, kind: rec && rec.check_in ? 'out' : 'in' });
            toast('Request sent to admin ✓');
          }} />
      )}

      {hours && (
        <LogHours user={user} cfg={cfg} list={hours.list} prefillMinutes={hours.minutes} fromCheckout
          onClose={() => setHours(null)} />
      )}

      <div className="sec-title">This month</div>
      {/* the same two tiles kpis() draws in the app in service, class for class */}
      <Kpis cells={[
        [`Late · ${lateDays} day${lateDays === 1 ? '' : 's'}`, fmtDur(lateTotal), lateTotal ? 'bad' : 'ok'],
        ['Overtime', fmtDur(overTotal), 'ok'],
      ]} />

      <div className="sec-title">Recent</div>
      {/* the day as "8 Oct · Monday", the times under it with the marks as
          pills on their own line, the hours on the right — listRow() there */}
      <div className="card list">
        {att.length ? att.slice(0, 30).map((a) => (
          <ListRow key={a.id}
            icon={a.check_out ? 'check' : (a.check_in ? '◐' : '—')}
            title={`${fmtDay(a.date)} · ${weekdayName(a.date)}`}
            sub={<>In {a.check_in || '—'} · Out {a.check_out || '—'}<Pills marks={dayMarks(a, cfg, user)} /></>}
            amount={(a.check_in && a.check_out) ? fmtDur(attMins(a.check_in, a.check_out)) : ''} />
        )) : <Empty msg="No records yet" icon="clock" sm />}
      </div>
    </>
  );
}
