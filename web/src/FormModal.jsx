import { Fragment, useState } from 'react';
import { plainError } from './api.js';

/* The studio's own little form-in-a-box, in React. Same markup and same class
   names as the one in service — and the same ids, so what it looks like and
   what the tests reach for both stay put.
   Three fields or fewer is one step, which is every form it is asked for so
   far; the stepping through longer ones comes with the screens that need it.
   The sheet is drawn as modal() draws it: a header row with the title and a
   40 px ✕, the fields, and the Save row stuck to the foot (.wnav). Each label
   sits above its field rather than around it, so a date or time typed in it
   keeps the field's own weight instead of taking on the label's bold. */
export default function FormModal({ heading, fields, submitLabel = 'Save', onClose, onSubmit }) {
  const [vals, setVals] = useState(() => Object.fromEntries(fields.map((f) => [f.name, f.value ?? ''])));
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const missing = fields.find((f) => f.required && !String(vals[f.name] || '').trim());
    if (missing) return setErr(`${missing.label} is needed`);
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
        <form id="fm" onSubmit={submit}>
          <div className="wstep">
            {/* label and field sit straight in .wstep, as fmField() puts them
                in the app in service, so the one stylesheet spaces both alike */}
            {fields.map((f) => (
              <Fragment key={f.name}>
                <label htmlFor={'fm_' + f.name}>{f.label}{f.required ? ' *' : ''}</label>
                <input id={'fm_' + f.name} name={f.name} type={f.type || 'text'} value={vals[f.name]}
                  onChange={(e) => setVals((v) => ({ ...v, [f.name]: e.target.value }))} />
              </Fragment>
            ))}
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
