import { useRef, useState } from 'react';
import { plainError, buzz } from './api.js';
import { Ic } from './ui.jsx';

/* The studio's own little form-in-a-box, in React. Same markup and same class
   names as formModal() in the app in service (admin.js) — and the same ids, so
   what it looks like and what the tests reach for both stay put.
   Three fields or fewer is one step, which is every form it is asked for so
   far; the stepping through longer ones comes with the screens that need it.
   The sheet is drawn as modal() draws it: a header row with the title and a
   40 px ✕, the fields, and the Save row stuck to the foot (.wnav).
   As there, each field sits in its own .fgrp (label, then the field, then
   anything under it); a field nobody has to fill says "· optional" after its
   name and a needed one carries no star; and a needed field left empty is
   marked where it is — red, with what it needs under it — scrolled to and
   focused, rather than named in a line at the foot. */
const OPT_RX = /\s*\(optional\)\s*$/i;
const isOptional = (f) => !f.required && (OPT_RX.test(String(f.label || ''))
  || ['text', 'textarea', 'date', undefined].includes(f.type));

export default function FormModal({ heading, fields, submitLabel = 'Save', onClose, onSubmit }) {
  const [vals, setVals] = useState(() => Object.fromEntries(fields.map((f) => [f.name, f.value ?? ''])));
  const [err, setErr] = useState('');
  const [bad, setBad] = useState(null);           // { name, msg } of the field left empty
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);

  const change = (name, v) => {
    setVals((x) => ({ ...x, [name]: v }));
    if (bad && bad.name === name) setBad(null);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const missing = fields.find((f) => f.required && !String(vals[f.name] || '').trim());
    if (missing) {
      setBad({ name: missing.name, msg: missing.err || 'Fill this in' });
      const el = formRef.current && formRef.current.querySelector('#fm_' + missing.name);
      if (el) {
        if (el.scrollIntoView) el.scrollIntoView({ block: 'center' });
        try { el.focus({ preventScroll: true }); } catch (ex) { /* not focusable here */ }
      }
      buzz([40]);
      return;
    }
    setSaving(true); setErr('');
    try { await onSubmit(vals); onClose(); }
    catch (ex) { setErr(ex && ex.message ? plainError(ex) : 'Could not save'); setSaving(false); }
  };

  return (
    <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal has-foot" role="dialog" aria-modal="true">
        <div className="sheet-head">
          <h3>{heading}</h3>
          <button type="button" className="icon-btn close" onClick={onClose} aria-label="Close" title="Close">✕</button>
        </div>
        <form id="fm" noValidate onSubmit={submit} ref={formRef}>
          <div className="wstep">
            {fields.map((f) => {
              const wrong = bad && bad.name === f.name;
              return (
                <div className={'fgrp' + (wrong ? ' invalid' : '')} data-f={f.name} key={f.name}>
                  <label htmlFor={'fm_' + f.name}>
                    {String(f.label || '').replace(OPT_RX, '')}
                    {isOptional(f) ? <span className="f-opt"> · optional</span> : null}
                  </label>
                  <input id={'fm_' + f.name} name={f.name} type={f.type || 'text'} value={vals[f.name]}
                    aria-invalid={wrong || undefined}
                    onChange={(e) => change(f.name, e.target.value)} />
                  {wrong ? <div className="f-err" role="alert"><Ic name="alert" size={16} /><span>{bad.msg}</span></div> : null}
                </div>
              );
            })}
          </div>
          {err ? <div className="err" id="fmErr">{err}</div> : <div className="err hidden" id="fmErr" />}
          <div className="wnav">
            <button className="btn" id="wSave" type="submit" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
