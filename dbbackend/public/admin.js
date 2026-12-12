'use strict';
/* Dalia Bassel Couture — ADMIN pages */

/* Printed sheets open as a page of their own, without styles.css, and always on
   paper: they carry this fixed set of light colours (the light theme's values). */
const PRINT_COLOURS = ':root{--paper:#fff;--ink:#14101a;--ink-soft:#453d55;--sub:#6b6478;--primary:#7c3aed;'
  + '--primary-ink:#5b21b6;--cell-line:#e5dff4;--cell-head:#f3effc;--note-bg:#f8f7fc}';

/* weekday chips for paid off-days (Egypt week: Sat first) */
const WEEKDAYS_LABELS = [['saturday', 'Sat'], ['sunday', 'Sun'], ['monday', 'Mon'], ['tuesday', 'Tue'], ['wednesday', 'Wed'], ['thursday', 'Thu'], ['friday', 'Fri']];

/* Dress measurement fields (key -> Arabic label) */
const MEASURE_FIELDS = [
  ['chest', 'د. صدر'], ['dart', 'ط. بنسة'], ['empire', 'ط. إمبير'], ['front_len', 'ط. أمام'],
  ['waist', 'وسط'], ['shoulder', 'ع. الكتف'], ['back_w', 'ع. الضهر'], ['back_len', 'ط. الخلف'],
  ['sleeve', 'كم'], ['wrist', 'معصم'], ['arm', 'د. دراع'], ['hip', 'هانش'], ['skirt_len', 'ط. اسكيرت'],
];

/* How the money arrived, and what to call it. "Transfer" alone did not cover a
   studio that is paid by InstaPay from Cairo and by Western Union from Dubai. */
const PAY_METHODS = [
  { value: 'transfer', label: 'Bank transfer', short: 'Bank' },
  { value: 'instapay', label: 'InstaPay', short: 'InstaPay' },
  { value: 'western', label: 'Western Union', short: 'Western Union' },
  { value: 'cash', label: 'Cash', short: 'Cash' },
  { value: 'other', label: '… Other', short: 'Other' },
];
const methodEn = (m) => (PAY_METHODS.find((x) => x.value === m) || PAY_METHODS[0]);
/* The money the studio is paid in besides its own. The amount in pounds is what
   the books add up; this is what she actually sent, so her receipt reads the way
   her bank statement does. */
const PAY_CURRENCIES = [
  { value: 'EGP', label: 'Egyptian pound (EGP)' },
  { value: 'USD', label: 'US dollar ($)' },
  { value: 'EUR', label: 'Euro (€)' },
  { value: 'SAR', label: 'Saudi riyal (SAR)' },
  { value: 'AED', label: 'UAE dirham (AED)' },
  { value: 'KWD', label: 'Kuwaiti dinar (KWD)' },
  { value: 'GBP', label: 'Pound sterling (£)' },
];
const CUR_SIGN = { USD: '$', EUR: '€', GBP: '£' };
/* "$150" where there is a sign for it, "150 SAR" where there is not. */
function sentText(p) {
  if (!p || !p.currency || p.currency === 'EGP' || !p.paid_amount) return '';
  const n = Number(p.paid_amount).toLocaleString('en-US', { maximumFractionDigits: 2 });
  return CUR_SIGN[p.currency] ? `${CUR_SIGN[p.currency]}${n}` : `${n} ${p.currency}`;
}

/* Egypt governorates (for student registration) */
const EG_GOV = ['Cairo', 'Giza', 'Alexandria', 'Qalyubia', 'Dakahlia', 'Sharqia', 'Gharbia', 'Monufia', 'Beheira', 'Kafr El Sheikh', 'Damietta', 'Port Said', 'Ismailia', 'Suez', 'Faiyum', 'Beni Suef', 'Minya', 'Asyut', 'Sohag', 'Qena', 'Luxor', 'Aswan', 'Red Sea', 'New Valley', 'Matrouh', 'North Sinai', 'South Sinai'];

/* Every country, in English, for an online round taken from anywhere. Egypt
   first because it is nearly always the answer; the rest alphabetically, and the
   list is searched rather than scrolled. */
const COUNTRIES = ['Egypt',
  'Afghanistan', 'Albania', 'Algeria', 'Andorra', 'Angola', 'Antigua and Barbuda', 'Argentina', 'Armenia', 'Australia', 'Austria', 'Azerbaijan',
  'Bahamas', 'Bahrain', 'Bangladesh', 'Barbados', 'Belarus', 'Belgium', 'Belize', 'Benin', 'Bhutan', 'Bolivia', 'Bosnia and Herzegovina', 'Botswana', 'Brazil', 'Brunei', 'Bulgaria', 'Burkina Faso', 'Burundi',
  'Cambodia', 'Cameroon', 'Canada', 'Cape Verde', 'Central African Republic', 'Chad', 'Chile', 'China', 'Colombia', 'Comoros', 'Congo', 'Costa Rica', 'Croatia', 'Cuba', 'Cyprus', 'Czechia',
  'Democratic Republic of the Congo', 'Denmark', 'Djibouti', 'Dominica', 'Dominican Republic',
  'Ecuador', 'El Salvador', 'Equatorial Guinea', 'Eritrea', 'Estonia', 'Eswatini', 'Ethiopia',
  'Fiji', 'Finland', 'France', 'Gabon', 'Gambia', 'Georgia', 'Germany', 'Ghana', 'Greece', 'Grenada', 'Guatemala', 'Guinea', 'Guinea-Bissau', 'Guyana',
  'Haiti', 'Honduras', 'Hungary', 'Iceland', 'India', 'Indonesia', 'Iran', 'Iraq', 'Ireland', 'Israel', 'Italy', 'Ivory Coast',
  'Jamaica', 'Japan', 'Jordan', 'Kazakhstan', 'Kenya', 'Kiribati', 'Kosovo', 'Kuwait', 'Kyrgyzstan',
  'Laos', 'Latvia', 'Lebanon', 'Lesotho', 'Liberia', 'Libya', 'Liechtenstein', 'Lithuania', 'Luxembourg',
  'Madagascar', 'Malawi', 'Malaysia', 'Maldives', 'Mali', 'Malta', 'Marshall Islands', 'Mauritania', 'Mauritius', 'Mexico', 'Micronesia', 'Moldova', 'Monaco', 'Mongolia', 'Montenegro', 'Morocco', 'Mozambique', 'Myanmar',
  'Namibia', 'Nauru', 'Nepal', 'Netherlands', 'New Zealand', 'Nicaragua', 'Niger', 'Nigeria', 'North Korea', 'North Macedonia', 'Norway',
  'Oman', 'Pakistan', 'Palau', 'Palestine', 'Panama', 'Papua New Guinea', 'Paraguay', 'Peru', 'Philippines', 'Poland', 'Portugal', 'Qatar',
  'Romania', 'Russia', 'Rwanda', 'Saint Kitts and Nevis', 'Saint Lucia', 'Saint Vincent and the Grenadines', 'Samoa', 'San Marino', 'Sao Tome and Principe', 'Saudi Arabia', 'Senegal', 'Serbia', 'Seychelles', 'Sierra Leone', 'Singapore', 'Slovakia', 'Slovenia', 'Solomon Islands', 'Somalia', 'South Africa', 'South Korea', 'South Sudan', 'Spain', 'Sri Lanka', 'Sudan', 'Suriname', 'Sweden', 'Switzerland', 'Syria',
  'Taiwan', 'Tajikistan', 'Tanzania', 'Thailand', 'Timor-Leste', 'Togo', 'Tonga', 'Trinidad and Tobago', 'Tunisia', 'Turkey', 'Turkmenistan', 'Tuvalu',
  'Uganda', 'Ukraine', 'United Arab Emirates', 'United Kingdom', 'United States', 'Uruguay', 'Uzbekistan',
  'Vanuatu', 'Vatican City', 'Venezuela', 'Vietnam', 'Yemen', 'Zambia', 'Zimbabwe'];

/* Where somebody is, in the one word a list has room for: an Egyptian student's
   governorate, because every Egyptian shares the country, and anybody else's
   country, because that is the thing that tells them apart. */
function whereFrom(u) {
  if (!u) return '';
  if (u.country && u.country !== 'Egypt') return u.country;
  return u.governorate || (u.country || '');
}

/* generic form modal. fields: {name,label,type,options,required,value,accept,rows}
   and, for the one-page form:
     more: true/false — fold it under "More details" (or never). Without it, an
       empty optional vendor, note, dress or date (today) is folded on its own.
     money: true/false — the large amount box with the currency (amount, price,
       value, paid and paid_amount are money without saying so)
     currency — the code in that box (the studio's own currency otherwise)
     err — what to say under it when it is left empty
     when: { field, is } — shown only while that other field has that value
     html — for type 'html': ready markup the form does not draw itself */
const MONEY_FIELDS = ['amount', 'price', 'value', 'paid', 'paid_amount'];
const FOLD_FIELDS = ['vendor', 'vendor_id', 'note', 'notes', 'dress_id', 'date', 'spent_on', 'paid_on', 'paid_at'];
const isMoneyField = (f) => f.type === 'number' && (f.money === true || (f.money !== false && MONEY_FIELDS.includes(f.name)));
// "(optional)" written into a label by hand, as text or in a hint span
const OPT_RX = /\s*(<span class="hint">)?\s*\(optional\)\s*(<\/span>)?\s*$/i;
/* A field nobody has to fill says so after its name. A required one carries no
   star: what is not marked optional is needed. Selects always hold an answer,
   and an amount is never optional in spirit, so neither is marked. */
function fmOptional(f) {
  if (f.required || f.type === 'hidden' || isMoneyField(f)) return false;
  if (OPT_RX.test(String(f.label || ''))) return true;
  return !!f.more || ['text', 'textarea', 'image', 'file', 'date', 'dress', 'html', undefined].includes(f.type) || /vendor/.test(f.name || '');
}
function fmLabelHtml(f) {
  return String(f.label || '').replace(OPT_RX, '') + (fmOptional(f) ? '<span class="f-opt"> · optional</span>' : '');
}
/* the label as words, for the "More details: …" line */
function fmLabelWords(f) {
  const t = String(f.label || '').replace(OPT_RX, '').replace(/<[^>]*>/g, '').replace(/[?*]/g, '').trim().toLowerCase();
  if (f.type === 'date' && f.value) return `${t} (${f.value === today() ? 'today' : fmtDay(f.value)})`;
  return t;
}
/* folded only while it is empty: an edit that already has a note shows it */
function fmFolds(f) {
  if (f.required || f.more === false || f.type === 'hidden') return false;
  if (!f.more && !FOLD_FIELDS.includes(f.name)) return false;
  if (f.type === 'date') return !f.value || f.value === today();
  if (f.type === 'dress') return !f.value && !(Array.isArray(f.shares) && f.shares.length);
  return f.value == null || f.value === '';
}
function fmField(f) {
  if (f.type === 'hidden') return `<input type="hidden" name="${f.name}" value="${esc(f.value ?? '')}" />`;
  const when = f.when ? ` data-when-f="${esc(f.when.field)}" data-when-v="${esc(f.when.is)}" hidden` : '';
  return `<div class="fgrp" data-f="${esc(f.name || '')}"${when}>${fmFieldBody(f)}</div>`;
}
function fmFieldBody(f) {
  const v = f.value ?? '';
  const req = f.required ? ' data-req="1"' : '';
  const lab = fmLabelHtml(f);
  // f.auto: the field answers itself from another answer, until a hand changes it
  if (f.type === 'select') return `<label>${lab}</label><select name="${f.name}"${req}${f.auto ? ` data-auto="1" onchange="this.removeAttribute('data-auto')"` : ''}>${
    (f.options || []).map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  // A list you can search, instead of the phone's own wheel: with two dozen
  // clients that wheel is a scroll through wrapped text with no way to find a
  // name. Rows are ours, so they stay one line each and carry what is owed.
  if (f.type === 'pick') return pickFieldHtml(f, v, lab, req);
  // "For which dress?": one dress, none, or split over several (see dressFieldHtml)
  if (f.type === 'dress') return dressFieldHtml({ ...f, labelHtml: lab });
  // markup the caller drew (a picker that is not one of these kinds)
  if (f.type === 'html') return `<label>${lab}</label>${f.html || ''}`;
  if (f.type === 'textarea') return `<label>${lab}</label><textarea name="${f.name}"${req} ${f.rows ? `style="min-height:${f.rows * 22}px"` : ''}>${esc(v)}</textarea>`;
  if (f.type === 'image' || f.type === 'file') return `<label>${lab}</label>
    <div class="row fm-file"><button type="button" class="btn ghost sm" onclick="pickForField('${f.name}','${f.type}','${f.accept || ''}')">${ic('camera', 16, 'ic-lead')}Choose ${f.type === 'file' ? 'file' : 'image'}</button>
    <span class="hint" id="fh_${f.name}">${v ? 'Selected' : 'None'}</span></div>
    <input type="hidden" name="${f.name}" id="fi_${f.name}" value="${esc(v)}" />`;
  // Money: one large figure with its currency inside the box, and a line under
  // it that spells a big figure out ("100,000 EGP · 100 thousand"), so an extra
  // zero is seen before it is saved. formModal keeps that line up to date.
  if (isMoneyField(f)) return `<label>${lab}</label>
    <div class="money-field"><input name="${f.name}" type="number" inputmode="decimal" value="${esc(v)}"${req} ${f.step ? `step="${f.step}"` : 'step="any"'} placeholder="0" aria-describedby="mh_${f.name}" /><span class="cur" aria-hidden="true">${esc(f.currency || _cur())}</span></div>
    <div class="m-hint" id="mh_${f.name}" aria-live="polite"></div>`;
  // numeric fields pop the number keypad on mobile; phone fields the tel keypad
  const isPhone = /phone|tel|mobile/i.test(f.name);
  const im = f.inputmode || (f.type === 'number' ? 'decimal' : (isPhone ? 'tel' : ''));
  // A phone field gets the same contact/paste pair as the dress forms; the id is
  // only for those buttons, the form still reads the value by name.
  const pid = isPhone ? ` id="fp_${f.name}"` : '';
  const input = `<input name="${f.name}"${pid} type="${f.type || 'text'}" value="${esc(v)}"${req}${im ? ` inputmode="${im}"` : ''}${isPhone ? ' autocomplete="tel"' : ''} ${f.step ? `step="${f.step}"` : ''} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''} ${isPhone ? 'style="flex:1;min-width:0"' : ''} />`;
  const body = isPhone
    ? `<div class="row" style="gap:6px;align-items:center">${input}${phoneButtons('fp_' + f.name)}</div>`
    : input;
  return `<label>${lab}</label>${body}`;
}
/* The searchable list. options: { value, label, meta, metaCls, group, sets }.
   f.groups = [{ key, title, fold(n) }] puts the rows under headings ("Still
   owing · 4"); a group with fold is closed behind a "Show all" row while a
   group above it has rows. f.chosen: once a row is picked, the list closes to
   that one name with a Change button. Nothing is picked until a hand picks. */
function pickFieldHtml(f, v, lab, req) {
  const n = f.name;
  const opts = f.options || [];
  const on = (o) => v !== '' && String(o.value) === String(v);
  const row = (o) => `<div class="pick-row${on(o) ? ' on' : ''}" data-v="${esc(o.value)}"
      data-s="${esc(String(o.label).toLowerCase())}"${o.sets ? ` data-sets="${esc(JSON.stringify(o.sets))}"` : ''}
      onclick="pickOne('${n}',${jsq(o.value)})">
      <span class="pk-n" dir="auto">${esc(o.label)}</span>${o.meta ? `<span class="pk-m${o.metaCls ? ' ' + esc(o.metaCls) : ''}">${esc(o.meta)}</span>` : ''}
    </div>`;
  let list;
  if (f.groups) {
    let above = false;
    list = f.groups.map((g) => {
      const rows = opts.filter((o) => o.group === g.key);
      if (!rows.length) return '';
      const fold = !!g.fold && above && !rows.some(on);
      above = true;
      return `<div class="pk-g${fold ? ' pk-fold' : ''}"${fold ? ' hidden' : ''}><div class="pk-h">${esc(g.title)} · ${rows.length}</div>${rows.map(row).join('')}</div>`
        + (fold ? `<button type="button" class="pick-all" onclick="pickAll('${n}')">${esc(g.fold(rows.length))}</button>` : '');
    }).join('');
  } else list = opts.map(row).join('');
  const picked = f.chosen ? opts.find(on) : null;
  return `<label>${lab}</label>
    <input type="hidden" name="${n}" id="pk_${n}" value="${esc(v)}"${req} />
    ${f.chosen ? `<div class="pick-chosen" id="pc_${n}"${picked ? '' : ' hidden'}>
      <span class="pk-n" dir="auto">${picked ? esc(picked.label) : ''}</span><span class="pk-m${picked && picked.metaCls ? ' ' + esc(picked.metaCls) : ''}">${picked && picked.meta ? esc(picked.meta) : ''}</span>
      <button type="button" class="btn ghost sm" onclick="pickChange('${n}')">Change</button></div>` : ''}
    <div class="pick-body" id="pb_${n}"${picked ? ' hidden' : ''}>
      <div class="search-box pick-search"><span class="sb-ic" aria-hidden="true">${ic('search', 18)}</span><input class="pick-find" type="search" inputmode="search" autocomplete="off"
        placeholder="${esc(f.find || 'Type a name')}" aria-label="${esc(f.find || 'Type a name')}" oninput="pickFind('${n}', this.value)" /></div>
      <div class="pick-list" id="pl_${n}">${list}</div>
      <div class="hint pick-none" id="pn_${n}" style="display:none">${esc(f.none || 'No name like that.')}</div>
    </div>`;
}
window.pickOne = (name, value) => {
  const box = document.getElementById('pl_' + name);
  const hid = document.getElementById('pk_' + name);
  if (!box || !hid) return;
  hid.value = value;
  box.querySelectorAll('.pick-row').forEach((r) => r.classList.toggle('on', r.dataset.v === String(value)));
  // The row can answer another field for us — which client she is tells us
  // whether this is her deposit or an instalment. A field the hand has already
  // set keeps what the hand chose.
  const row = box.querySelector('.pick-row.on');
  if (row && row.dataset.sets) {
    try {
      const sets = JSON.parse(row.dataset.sets);
      for (const k of Object.keys(sets)) {
        const el = document.querySelector(`[name="${k}"][data-auto="1"]`);
        if (el) el.value = sets[k];
      }
    } catch (e) { /* a row that cannot answer simply does not */ }
  }
  // a list that closes to its choice: the one name, its figure and Change
  const chosen = document.getElementById('pc_' + name), body = document.getElementById('pb_' + name);
  if (chosen && body && row) {
    const n = row.querySelector('.pk-n'), m = row.querySelector('.pk-m');
    chosen.querySelector('.pk-n').textContent = n ? n.textContent : '';
    const cm = chosen.querySelector('.pk-m');
    cm.textContent = m ? m.textContent : '';
    cm.className = m ? m.className : 'pk-m';
    chosen.hidden = false;
    body.hidden = true;
  }
  const err = document.getElementById('fmErr'); if (err) err.classList.add('hidden');
  // A field that follows this one has to hear about it: a hidden input changed
  // by hand fires nothing of its own.
  hid.dispatchEvent(new Event('change', { bubbles: true }));
};
/* Typing searches every row, folded ones too; clearing the box puts the
   headings and the "Show all" row back as they were. */
window.pickFind = (name, q) => {
  const box = document.getElementById('pl_' + name);
  if (!box) return;
  const t = String(q || '').trim().toLowerCase();
  const all = box.dataset.all === '1';
  box.querySelectorAll('.pk-fold').forEach((g) => { g.hidden = !t && !all; });
  box.querySelectorAll('.pick-all').forEach((b) => { b.hidden = !!t || all; });
  box.querySelectorAll('.pk-h').forEach((h) => { h.hidden = !!t; });
  let shown = 0;
  box.querySelectorAll('.pick-row').forEach((r) => {
    const hit = !t || r.dataset.s.includes(t);
    r.style.display = hit ? '' : 'none';
    if (hit && !r.closest('[hidden]')) shown += 1;
  });
  const none = document.getElementById('pn_' + name);
  if (none) none.style.display = shown ? 'none' : '';
};
window.pickAll = (name) => {
  const box = document.getElementById('pl_' + name);
  if (!box) return;
  box.dataset.all = '1';
  box.querySelectorAll('.pk-fold').forEach((g) => { g.hidden = false; });
  box.querySelectorAll('.pick-all').forEach((b) => { b.hidden = true; });
};
window.pickChange = (name) => {
  const chosen = document.getElementById('pc_' + name), body = document.getElementById('pb_' + name);
  if (!chosen || !body) return;
  chosen.hidden = true;
  body.hidden = false;
  const find = body.querySelector('.pick-find');
  if (find) find.focus();
};
function canPickContacts() { return !!(window.ContactsManager && navigator.contacts && navigator.contacts.select); }

/* A phone number is read off a client's WhatsApp and typed in by hand, which is
   where the wrong digit gets in. Three ways to avoid typing it:
   - Android Chrome opens the real contact list (Contact Picker API).
   - iOS has no web API for that, but a tel field with autocomplete="tel" makes
     the keyboard offer the contact itself, which is the same gesture.
   - Paste, for a number copied from anywhere at all.
   The buttons render everywhere; each one explains itself if it cannot deliver. */
function phoneField(id, value, opts = {}) {
  const name = opts.name ? ` data-name-target="${opts.name}"` : '';
  return `<div class="row" style="gap:6px;align-items:center">
    <input id="${id}" type="tel" inputmode="tel" autocomplete="tel" value="${esc(value || '')}"${name} style="flex:1;min-width:0" ${opts.readonly ? 'readonly' : ''} />
    ${opts.readonly ? '' : phoneButtons(id)}
  </div>`;
}
/* The contact button only exists where a contact list can actually be opened.
   Safari has no such API at all, so on an iPhone it could never do more than
   apologise — and a button that apologises is worse than no button. There,
   paste is the whole story, and the keyboard offers the contact on its own. */
function phoneButtons(id) {
  return `${canPickContacts() ? `<button type="button" class="btn ghost sm" style="flex:0 0 auto" onclick="pickContact('${id}')" title="Choose from contacts">${ic('user')}</button>` : ''}
    <button type="button" class="btn ghost sm" style="flex:0 0 auto" onclick="pastePhone('${id}')" title="Paste a copied number">${ic('clipboard', 16, 'ic-lead')}Paste</button>`;
}
window.phoneButtons = phoneButtons;
window.phoneField = phoneField;
window.pickContact = async (id) => {
  const el = document.getElementById(id);
  if (!el) return;
  if (!canPickContacts()) return;
  let picked;
  try { [picked] = await navigator.contacts.select(['tel', 'name'], { multiple: false }); }
  catch (e) { return; } // dismissed
  if (!picked) return;
  const tel = (picked.tel || []).find(Boolean);
  if (!tel) return toast('That contact has no number saved', 'error');
  setPhone(el, tel);
  // Fill the client's name too, but never over something already typed.
  const nameSel = el.getAttribute('data-name-target');
  const nameEl = nameSel && document.getElementById(nameSel);
  const who = (picked.name || []).find(Boolean);
  if (nameEl && who && !nameEl.value.trim()) { nameEl.value = who; nameEl.dispatchEvent(new Event('input', { bubbles: true })); }
  toast(`${who || 'Number'} added ✓`);
};
window.pastePhone = async (id) => {
  const el = document.getElementById(id);
  if (!el) return;
  let text;
  try { text = await navigator.clipboard.readText(); }
  catch (e) { el.focus(); return toast('Long-press the field and choose Paste'); }
  if (!text || !text.trim()) return toast('Nothing copied yet');
  setPhone(el, text);
  toast('Pasted ✓');
};
/* Contacts hand back numbers spaced and bracketed however they were saved. */
function setPhone(el, raw) {
  el.value = String(raw).replace(/[^\d+]/g, '');
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

let _wiz = null;
/* A form in a sheet, on one page: what has to be answered stays in view, and
   the empty optional details (vendor, note, dress, a date that is today) are
   folded under "More details". The amount comes as one large box with its
   currency. A field left empty is marked where it is, with its own message,
   and the sheet scrolls to it. opts.keepSteps keeps the old few-at-a-time
   wizard (opts.perStep fields a step); without it perStep is not used.
   opts.moneyWarn(name, value, form) → '' or a sentence (or a list of them)
   shown in amber under an amount: a guide, never a block. */
function formModal(heading, fields, onSubmit, opts = {}) {
  const vis = fields.filter((f) => f.type !== 'hidden');
  const hid = fields.filter((f) => f.type === 'hidden');
  const wizard = !!opts.keepSteps;
  let folds = wizard ? [] : vis.filter(fmFolds);
  if (folds.length === vis.length) folds = []; // a form of nothing but details folds nothing
  const shown = vis.filter((f) => !folds.includes(f));
  const per = wizard ? (opts.perStep || 3) : Math.max(1, shown.length);
  const steps = [];
  for (let i = 0; i < shown.length; i += per) steps.push(shown.slice(i, i + per));
  if (!steps.length) steps.push([]);
  const multi = steps.length > 1;
  const more = folds.length
    ? `<details class="more"><summary><span class="more-ic" aria-hidden="true">${ic('plus', 18)}${ic('minus', 18)}</span><span>More details: ${esc(folds.map(fmLabelWords).filter(Boolean).join(', '))}</span></summary>${folds.map(fmField).join('')}</details>`
    : '';
  const stepsHtml = steps.map((grp, si) => `<div class="wstep" data-s="${si}" ${si ? 'style="display:none"' : ''}>${grp.map(fmField).join('')}${si === steps.length - 1 ? more : ''}</div>`).join('');
  const dots = multi ? `<div class="wdots">${steps.map((_, i) => `<span class="wdot ${i ? '' : 'on'}"></span>`).join('')}</div>` : '';
  // the Back / Next / Save row (.wnav) stays stuck to the foot of the sheet
  // through styles.css, so a long step never hides its Save below the fold
  modal(`<h3>${esc(heading)}</h3>${opts.hint ? `<p class="hint modal-intro">${esc(opts.hint)}</p>` : ''}${dots}<form id="fm" novalidate>${stepsHtml}${hid.map(fmField).join('')}
    <div class="err hidden" id="fmErr"></div>
    <div class="wnav">
      <button type="button" class="btn sec" id="wBack" onclick="wizNav(-1)" style="display:none">Back</button>
      <button type="button" class="btn" id="wNext" onclick="wizNav(1)" ${multi ? '' : 'style="display:none"'}>Next</button>
      <button class="btn" id="wSave" type="submit" ${multi ? 'style="display:none"' : ''}>${esc(opts.submitLabel || 'Save')}</button>
    </div></form>`);
  _wiz = { step: 0, count: steps.length, fields };
  const form = $('#fm');
  if (!form) return;
  fmWire(form, fields, opts);
  let saving = false;
  // The form's submit and the button's own click both lead here. A submit event
  // can be swallowed — by a browser that will not submit while something it
  // cannot focus is invalid, by anything that stops the event on its way up —
  // and when it is, a Save button does nothing at all and says nothing either.
  // The click is the one thing that cannot be missed, so it is listened for too,
  // and the flag keeps the two from both going.
  const submitNow = async (e) => {
    if (e) e.preventDefault();
    if (saving) return;
    // an empty required field is marked where it is, and nothing is sent
    if (!fmCheck(form, fields)) return;
    const data = {};
    fields.forEach((f) => {
      const el = $(`[name="${f.name}"]`, form); if (!el) return;
      let val = el.value;
      if (f.type === 'number') val = val === '' ? null : Number(val);
      data[f.name] = val;
    });
    // Sending a transfer screenshot takes seconds on a phone, and a button that
    // sits there saying Save through all of it looks like a button that did
    // nothing. It says what it is doing, and it cannot be pressed twice.
    const btn = $('#wSave');
    const label = btn ? btn.textContent : '';
    saving = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
    try {
      await onSubmit(data);
      closeModal();
    } catch (err) {
      const x = $('#fmErr');
      if (x) {
        x.textContent = err && err.message ? err.message : 'That did not save. Try again.';
        x.classList.remove('hidden');
        if (x.scrollIntoView) x.scrollIntoView({ block: 'nearest' });
      }
      if (btn) { btn.disabled = false; btn.textContent = label; }
    } finally { saving = false; }
  };
  form.onsubmit = submitNow;
  const saveBtn = $('#wSave');
  if (saveBtn) saveBtn.addEventListener('click', submitNow);
}
/* what the form does as it is filled in: the line under each amount, the
   fields that only show for one answer, and a marked field clearing itself */
function fmWire(form, fields, opts) {
  form.querySelectorAll('.money-field input').forEach((inp) => {
    const upd = () => fmMoneyHint(inp, opts.moneyWarn, form);
    inp.addEventListener('input', upd);
    // the warning can depend on another answer (the type of cost, the student)
    if (opts.moneyWarn) form.addEventListener('change', (e) => { if (e.target !== inp) upd(); });
    upd();
  });
  const whens = [...form.querySelectorAll('.fgrp[data-when-f]')];
  if (whens.length) {
    const sync = () => whens.forEach((g) => {
      const src = form.querySelector(`[name="${g.dataset.whenF}"]`);
      g.hidden = !src || String(src.value) !== g.dataset.whenV;
    });
    form.addEventListener('change', sync);
    sync();
  }
  const clear = (e) => {
    const g = e.target && e.target.closest && e.target.closest('.fgrp.invalid');
    if (!g) return;
    g.classList.remove('invalid');
    g.querySelectorAll('.f-err').forEach((x) => x.remove());
  };
  form.addEventListener('input', clear);
  form.addEventListener('change', clear);
}
/* "100,000 EGP · 100 thousand": the figure spelled out under the box once it
   is big enough to miscount, and the amber warning when one is due. Under a
   thousand it would only repeat the box, so then it shows only to warn. */
function moneyScale(n) {
  const f = (x) => x.toLocaleString('en-US', { maximumFractionDigits: 1 });
  if (n >= 1e6) return f(Math.round(n / 1e5) / 10) + ' million';
  if (n >= 1e5) return f(Math.round(n / 1e3)) + ' thousand';
  if (n >= 1e3) return f(Math.round(n / 100) / 10) + ' thousand';
  return '';
}
function fmMoneyHint(inp, warnFn, form) {
  const hint = document.getElementById('mh_' + inp.name);
  if (!hint) return;
  const v = Number(inp.value);
  if (!inp.value || !(v > 0)) { hint.textContent = ''; hint.classList.remove('warn'); return; }
  const curEl = inp.parentNode.querySelector('.cur');
  const sc = moneyScale(v);
  let warn = warnFn ? warnFn(inp.name, v, form) : '';
  warn = (Array.isArray(warn) ? warn : [warn]).filter(Boolean);
  hint.classList.toggle('warn', !!warn.length);
  hint.innerHTML = (sc || warn.length)
    ? `<div>${esc(`${_signed(v, v % 1 ? 2 : 0)} ${curEl ? curEl.textContent : _cur()}${sc ? ' · ' + sc : ''}`)}</div>`
      + warn.map((w) => `<div class="m-warn">${esc(w)}</div>`).join('')
    : '';
}
/* Is everything that must be answered answered? The first one that is not is
   marked in red with what it needs, scrolled to and focused. */
function fmCheck(scope, fields) {
  const byName = {};
  (fields || []).forEach((f) => { if (f && f.name) byName[f.name] = f; });
  const bad = [...scope.querySelectorAll('[data-req]')].find((el) => {
    const g = el.closest('.fgrp');
    if (g && g.closest('[hidden]')) return false; // a field not asked for now
    return !String(el.value || '').trim();
  });
  if (!bad) return true;
  const f = byName[bad.getAttribute('name')] || {};
  const g = bad.closest('.fgrp');
  const msg = f.err || (isMoneyField(f) ? 'Type the amount'
    : (f.type === 'select' || f.type === 'pick') ? 'Choose one from the list' : 'Fill this in');
  if (!g) { const x = $('#fmErr'); if (x) { x.textContent = msg; x.classList.remove('hidden'); } return false; }
  scope.querySelectorAll('.f-err').forEach((x) => x.remove());
  g.classList.add('invalid');
  const pc = g.querySelector('.pick-chosen');
  if (pc && !pc.hidden) pickChange(f.name);
  const after = g.querySelector('.money-field, .pick-search, select, textarea, input:not([type=hidden])');
  const err = `<div class="f-err" role="alert">${ic('alert', 16)}<span>${esc(msg)}</span></div>`;
  if (after) after.insertAdjacentHTML('afterend', err); else g.insertAdjacentHTML('beforeend', err);
  const focusEl = g.querySelector('.money-field input, .pick-find, select, textarea, input:not([type=hidden])');
  const det = g.closest('details'); if (det) det.open = true;
  if (focusEl) {
    if (focusEl.scrollIntoView) focusEl.scrollIntoView({ block: 'center' });
    try { focusEl.focus({ preventScroll: true }); } catch (e) { /* not focusable here */ }
  }
  buzz([40]);
  return false;
}
window.wizNav = (dir) => {
  if (!_wiz) return;
  const err = $('#fmErr'); if (err) err.classList.add('hidden');
  if (dir > 0) {
    const cur = document.querySelector(`.wstep[data-s="${_wiz.step}"]`);
    if (cur && !fmCheck(cur, _wiz.fields)) return;
  }
  _wiz.step = Math.max(0, Math.min(_wiz.count - 1, _wiz.step + dir));
  document.querySelectorAll('.wstep').forEach((d) => { d.style.display = Number(d.dataset.s) === _wiz.step ? '' : 'none'; });
  document.querySelectorAll('.wdot').forEach((d, i) => d.classList.toggle('on', i <= _wiz.step));
  const last = _wiz.step === _wiz.count - 1;
  const back = $('#wBack'), next = $('#wNext'), save = $('#wSave');
  if (back) back.style.display = _wiz.step ? '' : 'none';
  if (next) next.style.display = last ? 'none' : '';
  if (save) save.style.display = last ? '' : 'none';
};
/* The file goes up the moment it is chosen, as bytes, and the form carries only
   the name it was stored under. It used to ride inside the form as base64 — a
   third bigger than the file — so a transfer screenshot left Save sitting there
   for the best part of a minute on a phone and looked like a button that did
   nothing. If sending it fails, it falls back to the old way rather than losing
   the picture. */
window.pickForField = (name, type, accept) => pickImage(async (b64) => {
  const inp = $(`#fi_${name}`), hint = $(`#fh_${name}`);
  if (!inp) return;
  // a 'file' field is for video and already goes up its own way; this is the
  // photo case, which is the one that was riding inside the form
  if (type === 'file') { inp.value = b64; if (hint) hint.textContent = 'Selected ✓'; return; }
  try {
    if (hint) hint.textContent = 'Sending…';
    const up = await uploadDataUrl(b64, 'photo.jpg',
      (pc) => { if (hint) hint.textContent = `Sending… ${Math.round(pc * 100)}%`; });
    inp.value = up.file;
  } catch (e) {
    inp.value = b64;
  }
  if (hint) hint.textContent = 'Selected ✓';
}, accept || (type === 'file' ? 'video/*,image/*' : 'image/*'), type === 'file'); // file fields upload raw (HD, no compression)

// Asks first, then waits for the answer: a delete the server refused used to
// vanish without a word, and the item simply stayed on the screen.
// The question is the app's own sheet (askSheet): its first line is the
// heading, the rest the words under it, and the button says what it does.
async function confirmDel(msg, fn, o = {}) {
  const parts = String(msg || 'Delete this?').split(/\n\s*\n/);
  const title = parts.shift().trim();
  const yes = o.yes || (/^delete\b/i.test(title) ? 'Delete' : /^remove\b/i.test(title) ? 'Remove'
    : /^(take|drop)\b/i.test(title) ? 'Take it off' : 'Yes');
  const danger = o.danger != null ? o.danger : /^(delete|remove|take|drop)\b/i.test(title);
  if (!(await askSheet({ title, text: parts.join('\n\n'), yes, danger }))) return;
  try { await fn(); } catch (e) { toast(e.message || 'That could not be deleted', 'error'); }
}
window.confirmDel = confirmDel;
function dayEn(d) { return { friday: 'Friday', saturday: 'Saturday' }[d] || d || ''; }
function leaveEn(t) { return { annual: 'Annual', sick: 'Sick', unpaid: 'Unpaid' }[t] || t; }

/* The home cover photo was the backdrop of a banner the dashboard no longer
   carries — the top of Home is the books and the two houses now. The photo
   itself is kept on the server, and the studio's own photo and introduction
   live on the Dalia screen, so nothing of his is lost by its going. */

/* ============ HOME / DASHBOARD ============ */
/* What every shop has had out of us. Invoices carry either a vendor on the list
   or a shop typed by hand, so both are grouped by name — otherwise the halves
   never add up to the purchases total they sit under. */
function vendorSpendRows(invoices, expenses) {
  const by = {};
  const bucket = (name) => {
    const nm = String(name || '').trim() || 'No vendor named';
    const k = nm.toLowerCase();
    return (by[k] = by[k] || { name: nm, id: null, purchases: 0, costs: 0, invoices: 0 });
  };
  invoices.forEach((inv) => {
    const g = bucket(inv.vendor_name || inv.shop);
    if (!g.id && inv.vendor_id) g.id = inv.vendor_id;
    g.purchases += inv.total || 0;
    g.invoices += 1;
  });
  // a studio cost against a vendor belongs on its line too, told apart from materials
  (expenses || []).forEach((e) => {
    if (!e.vendor_name) return;
    const g = bucket(e.vendor_name);
    if (!g.id && e.vendor_id) g.id = e.vendor_id;
    g.costs += e.amount || 0;
  });
  return Object.values(by).sort((a, b) => (b.purchases + b.costs) - (a.purchases + a.costs));
}
/* What the studio's own costs went on, heading by heading. */
function expenseTypeRows(expenses) {
  const by = {};
  (expenses || []).forEach((e) => {
    const nm = String(e.type || '').trim() || 'Not filed under a type';
    const g = by[nm] = by[nm] || { name: nm, value: 0, n: 0 };
    g.value += e.amount || 0; g.n += 1;
  });
  return Object.values(by).sort((a, b) => b.value - a.value)
    .map((g) => ({ name: g.name, value: g.value, sub: `${g.n} entr${g.n === 1 ? 'y' : 'ies'}`, act: "go('expenses')" }));
}
/* Materials month by month, newest first — the shape of the buying, not a heap. */
function purchaseMonthRows(invoices) {
  const by = {};
  (invoices || []).forEach((i) => {
    const m = String(i.invoice_date || i.created_at || '').slice(0, 7);
    if (!m) return;
    const g = by[m] = by[m] || { m, value: 0, n: 0 };
    g.value += i.total || 0; g.n += 1;
  });
  return Object.values(by).sort((a, b) => b.m.localeCompare(a.m))
    .map((g) => ({ name: monthLabel(g.m), value: g.value, sub: `${g.n} invoice${g.n === 1 ? '' : 's'}`, act: "go('purchases')" }));
}
/* Vendors in the same shape as the other two, so one drawer reads like the next. */
function vendorBarRows(rows) {
  return rows.map((r) => ({
    name: r.name, value: r.purchases + r.costs,
    sub: `${r.invoices ? `${money(r.purchases)} · ${r.invoices} invoice${r.invoices === 1 ? '' : 's'}` : 'no invoices'}${r.costs ? ` · ${money(r.costs)} studio costs` : ''}`,
    act: r.id ? `openVendorReport(${r.id})` : "go('vendors')",
  }));
}
/* A list drawn as a bar each, so one glance says which takes the most. */
function spendBars(rows, limit, moreAct, moreLabel, emptyText) {
  const max = rows.reduce((a, r) => Math.max(a, r.value), 0) || 1;
  const n = limit || 6;
  const show = rows.slice(0, n);
  return `<div class="spend-pane">
    ${show.length ? show.map((r) => `<div class="sp-row"${r.act ? ` onclick="${r.act}"` : ''}>
      <div class="sp-top"><span class="sp-nm">${esc(r.name)}</span><span class="sp-v">${money0(r.value)}</span></div>
      <div class="sp-bar"><i style="width:${Math.max(3, Math.round((r.value / max) * 100))}%"></i></div>
      ${r.sub ? `<div class="sp-sub">${r.sub}</div>` : ''}
    </div>`).join('') : empty(emptyText || 'Nothing yet.', 'inbox', { sm: true })}
    ${rows.length > n ? `<div class="sp-more" onclick="${moreAct}">＋ ${rows.length - n} more · ${esc(moreLabel)} ›</div>` : ''}
  </div>`;
}

/* The spending rows open where they stand. Tapping one drops its own breakdown
   under it rather than throwing away the dashboard for another screen — and
   nothing is spread out until it is asked for. What is open is remembered, so a
   drawer left open is still open when the screen is drawn again. */
function spendAccordion(sections) {
  const open = window._spendOpen || (window._spendOpen = {});
  return `<div class="nav-list flush">${sections.map((s, i) => `
    <div class="acc${open[s.key] ? ' open' : ''}" data-k="${s.key}" style="${tintVars(s.page)}">
      <div class="nav-row" style="${tintVars(s.page)};--d:${(0.05 + i * 0.055).toFixed(3)}s" onclick="toggleSpend('${s.key}')">
        <span class="rail"></span>
        <span class="ic">${glyph(s.icon, 20)}</span>
        <span class="txt"><span class="nm">${esc(s.label)}</span><span class="meta">${s.meta || ''}</span></span>
        <span class="chev acc-chev">›</span>
      </div>
      <div class="acc-panel">
        ${s.panel}
        <div class="acc-open" onclick="go('${s.page}')">Open ${esc(s.label.toLowerCase())} ›</div>
      </div>
    </div>`).join('')}</div>`;
}
window.toggleSpend = (k) => {
  const el = document.querySelector(`.acc[data-k="${k}"]`);
  if (!el) return;
  window._spendOpen = window._spendOpen || {};
  window._spendOpen[k] = el.classList.toggle('open');
};

/* ============ THE BOOKS ============
   Money in, money out, what is left — set out the way a statement is, so the
   net profit is not a number to be taken on trust but the end of a sum you can
   follow line by line.

   A month is counted on the money that MOVED: payments that came in that month,
   invoices and costs dated to it. That is the only basis the records can carry
   honestly — a dress is not earned on any one day — so all time carries a second
   reading beside it: what everything is worth once what is owed comes in. The
   two answer different questions, and are never added together. */
function booksPeriod(books) {
  const key = window._booksMonth === undefined ? '' : window._booksMonth; // '' = all time
  return { key, b: (key && books.by[key]) ? books.by[key] : books.all, when: key ? monthLabel(key) : 'All time' };
}
/* ============ 3. THE TOTALS ============
   Sold, spent, left. Three lines, and the two screens behind them are a tap
   away. What has actually been collected is a different question, so it is a
   footnote here and a screen of its own. */
function booksCard(books, d) {
  const { key } = booksPeriod(books);
  const per = key && books.by[key] ? books.by[key] : books.all;
  // sales belong to the month a dress is delivered; spending to the month it is dated
  const inMonth = (x) => !key || String(x.delivery_date || '').slice(0, 7) === key;
  // the same reckoning the Sales screen uses, so the two never disagree: a dress
  // given up on sold for what really came in, and owes nothing more
  const rows = dressRows(d.dresses.filter(inMonth));
  const sold = rows.reduce((a, x) => a + x.sold, 0);
  const paid = rows.reduce((a, x) => a + x.paid, 0);
  const due = rows.reduce((a, x) => a + x.due, 0);
  const given = rows.reduce((a, x) => a + x.forgiven, 0);
  // Materials here are what the dresses USED (the user's rule: buying into
  // stock is not a dress cost until it is used). From the books: the cash
  // paid for materials in the period, less the part of it that went onto the
  // shelf (stock_in), plus what came off the shelf onto dresses in the period
  // (stock_used, each use at the average cost stored on it — opening-count
  // stock included, which never passed through a purchase). Stock written off
  // (count fixes; found extra comes off it) and stock on dresses since deleted
  // are a studio cost: their own line under Costs. So this card agrees with
  // each dress's own Profit, a big fabric buy does not sink the month it was
  // bought in, and nothing is counted twice: the cash for a stock buy is in
  // vendor spend and the payer's float (Purchases), the dress cost appears
  // only when it is used, and what is still on the shelf is in neither (the
  // note under the card gives it).
  const stockIn = Number(per.stock_in) || 0, stockUsed = Number(per.stock_used) || 0, stockOff = Number(per.stock_written_off) || 0;
  const mat = per.materials - stockIn + stockUsed, run = per.studio, spent = mat + run + stockOff;
  const profit = sold - spent;
  const chips = ['', ...books.months.slice(0, 11)];
  // Whole pounds throughout, so the three figures add up on the screen the way
  // they add up in his head — no ".97" under a "342,278.03".
  const head = (label, v, cls, act) => `<div class="bk-head-line ${cls || ''}"${act ? ` onclick="${act}" style="cursor:pointer"` : ''}>
    <span class="bk-k">${esc(label)}${act ? ' ›' : ''}</span><span class="bk-v">${money0(v)}</span></div>`;
  const sub = (icon, label, v) => `<div class="bk-sub-line">
    <span class="bk-ic">${ic(icon, 18)}</span><span class="bk-k">${esc(label)}</span>
    <span class="bk-v">${money0(v)}</span></div>`;
  return `<div class="books">
    <div class="bk-top">The dresses · ${key ? esc(monthLabel(key)) : 'all time'}</div>
    <div class="filters bk-chips">
      ${chips.map((k) => `<button type="button" class="chip ${key === k ? 'active' : ''}" onclick="setBooksMonth('${k}')">${k ? monthShort(k) : 'All time'}</button>`).join('')}
    </div>
    ${head('Sales', sold, 'in', "go('sales')")}
    ${head('Costs', spent, 'out')}
    ${sub('receipt', 'Materials', mat)}
    ${sub('home', 'Rent, bills, wages', run)}
    ${Math.abs(stockOff) >= 0.005 ? sub('package', stockOff > 0 ? 'Stock written off' : 'Stock found extra', stockOff) : ''}
    <div class="bk-line net ${profit >= 0 ? 'ok' : 'bad'}">
      <span class="bk-k">${profit >= 0 ? 'Profit' : 'Loss'}</span>
      <span class="bk-v" data-count="${Math.abs(profit)}" data-fmt="money0">${money0(0)}</span></div>
    <div class="bk-owed" onclick="go('collections')" style="cursor:pointer">
      <div class="bk-owed-r"><span>Paid so far ›</span><b class="ok">${money0(paid)}</b></div>
      <div class="bk-owed-r tot"><span>Left to collect</span><b class="${due ? 'warn' : 'ok'}">${money0(due)}</b></div>
      ${given ? `<div class="bk-owed-r"><span>Given up on</span><b class="bad">${money0(given)}</b></div>` : ''}
    </div>
    ${stockBooksNote(books, per, key)}
    <div class="bk-foot">Dresses only · course money is under Academy</div>
  </div>`;
}
/* The stock note under the card: the money paid INTO stock in the same period
   as the card (the chosen month, or all time) — cash that left, in Purchases
   and vendor spend, but not a dress cost until used — and what is on the shelf
   now (left × average cost; "now" whatever the month). Write-offs are not
   here: they are a line of their own under Costs, for the same period. */
function stockBooksNote(books, per, key) {
  const st = (books.worth && books.worth.stock) || {};
  const inStock = Number(per.stock_in) || 0;
  if (!inStock && !Number(st.on_hand)) return '';
  const bits = [];
  if (inStock) bits.push(`${money0(inStock)} paid went into stock ${key ? 'in ' + monthShort(key) : 'all time'} (a dress cost only when used)`);
  if (Number(st.on_hand)) bits.push(`${money0(st.on_hand)} on the shelf now`);
  return `<div class="bk-foot bk-stock">${bits.join(' · ')}</div>`;
}
window.setBooksMonth = (k) => { window._booksMonth = k; go(state.page || 'apps'); };

/* The admin's old dashboard. Its figures now live in the Overview tab of each
   app (Dresses, Academy, Finance) and Home is the apps screen for everybody, so
   an old link to it simply opens the apps. Where the apps screen is missing it
   still shows the three overviews one under the other. */
PAGES.home_admin = async (c) => {
  if (typeof PAGES.apps === 'function') return PAGES.apps(c);
  const parts = ['dresses_overview', 'academy_overview', 'finance_overview'].filter((p) => pageAllowed(p) && PAGES[p]);
  if (!parts.length) { c.innerHTML = empty('Nothing here for you', 'home'); return; }
  c.innerHTML = parts.map((p) => `<div class="ov-part" data-p="${p}"><div class="spinner"></div></div>`).join('');
  for (const p of parts) {
    const box = c.querySelector(`.ov-part[data-p="${p}"]`);
    try { await PAGES[p](box); } catch (e) { box.innerHTML = ''; }
  }
};

/* One list that may be refused or fail: it comes back empty and is counted, so
   the rest of the overview still shows, with a note that something is missing. */
function softLoader() {
  const o = { missing: 0 };
  o.soft = (p, emptyVal) => Promise.resolve(p).catch(() => { o.missing++; return emptyVal; });
  // a list this person has no right to read is not asked for at all
  o.maybe = (ok, url, emptyVal) => (ok ? o.soft(GET(url), emptyVal) : Promise.resolve(emptyVal));
  return o;
}
// the shared could-not-load block, so a missing list never reads as "nothing there"
function missingFigures(c, n) {
  if (!n) return;
  setTimeout(() => c.isConnected && c.insertAdjacentHTML('afterbegin',
    errorBlock('Some figures could not be loaded, so totals may be short.')));
}
/* the stat tiles at the top of an overview; a tile may open a page */
function ovStats(cells) {
  const show = cells.filter(Boolean);
  if (!show.length) return '';
  return `<div class="grid g2" style="margin-bottom:12px">${show.map(([n, l, act]) => `<div class="stat"${act ? ` onclick="${act}" style="cursor:pointer"` : ''}>
    <div class="n">${n}</div><div class="l">${esc(l)}</div></div>`).join('')}</div>`;
}
/* rows of a house that this person may open */
const ovRows = (rows) => rows.filter((r) => pageAllowed(r[0]));
const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;
const inNextDays = (d, days) => {
  const s = String(d || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = today();
  const end = new Date(t + 'T00:00:00Z'); end.setUTCDate(end.getUTCDate() + days);
  return s >= t && s <= end.toISOString().slice(0, 10);
};

/* ============ DRESSES — OVERVIEW ============ */
PAGES.dresses_overview = async (c) => {
  const L = softLoader();
  const dresses = await L.maybe(canApp('dresses', 'view'), '/api/dresses', []);
  const seeMoney = seesMoneyUI();
  const open = dresses.filter(isOpenDress);
  const clients = new Set(dresses.map((x) => String(x.customer_name || '').trim().toLowerCase()).filter(Boolean)).size;
  const nextFit = (d) => (d.fittings || []).filter((f) => !f.done && String(f.fitting_date || '').slice(0, 10) >= today())
    .map((f) => String(f.fitting_date).slice(0, 10)).sort()[0] || '';
  const fitsWeek = open.reduce((a, d) => a + (d.fittings || []).filter((f) => !f.done && inNextDays(f.fitting_date, 7)).length, 0);
  const due7 = open.filter((d) => inNextDays(d.delivery_date, 7)).length;
  const rows = seeMoney ? dressRows(dresses) : [];
  const owed = rows.reduce((a, x) => a + x.due, 0);
  const stats = ovStats([
    [big(open.length), 'Open dresses', pageAllowed('openwork') ? "go('openwork')" : "go('dresses')"],
    // without the client side the server sends no fittings (stripClient), so the
    // count would always read 0: show what the atelier has started instead
    seesClientsUI() ? [big(fitsWeek), 'Fittings this week']
      : [big(open.filter((d) => d.status === 'in_progress').length), 'In progress'],
    seeMoney && pageAllowed('owed') ? [money0(owed), 'Owed by clients', "go('owed')"]
      : seesClientsUI() ? [big(clients), 'Clients'] : [big(dresses.length), 'Dresses in all'],
    [big(due7), 'Due in 7 days'],
  ]);
  // the dresses that need her next: the nearest fitting or delivery first
  const soonest = (d) => [nextFit(d), String(d.delivery_date || '').slice(0, 10)].filter(Boolean).sort()[0] || '9999';
  const list = open.slice().sort((a, b) => soonest(a).localeCompare(soonest(b))).slice(0, 6);
  const st = { open: 'Not started', in_progress: 'In progress', delivered: 'Delivered' };
  const listHtml = list.length ? `<div class="sec-title">Coming up</div><div class="card list">${list.map((d) => {
    const f = nextFit(d);
    const bits = [f ? 'Fitting ' + fmtDay(f) : '', d.delivery_date ? 'due ' + fmtDay(d.delivery_date) : '', esc(st[d.status || 'open'] || d.status)].filter(Boolean);
    return listRow({ icon: 'dress', title: d.customer_name || 'Dress #' + d.id, sub: bits.join(' · '), onclick: `openDress(${Number(d.id)})` });
  }).join('')}</div>` : '';
  c.innerHTML = '<div class="home-lux">' + pageHead('Dresses', 'dress') + stats +
    brandGroup({
      name: 'Daliessa', kind: 'Dresses · Couture',
      c1: 'var(--accent-ink)', c2: 'var(--gold-light)', glow: 'var(--accent-ink-rgb)',
      // client names are stripped for those who may not see clients: no '0 clients'
      summary: `${plural(open.length, 'dress', 'dresses')} in progress` + (seesClientsUI() ? ` · ${plural(clients, 'client')}` : ''),
      rows: ovRows([
        ['dresses', 'dress', 'Dresses', `${big(open.length)} in progress · ${big(dresses.length)} in all`],
        ['openwork', 'spool', 'Open work', 'What the atelier is making now'],
        ['sales', 'line-chart', 'Profit', 'Price against every cost — materials, other costs, hours'],
        ['collections', 'banknote', 'Collections', 'What clients paid and what is left'],
      ]),
    }) + listHtml + '</div>';
  missingFigures(c, L.missing);
  runCounters(c);
};

/* ============ ACADEMY — which of the two courses ============
   The studio runs two academies in one: a round that meets online and a round
   that meets in the studio, each with its own students, its own money and its
   own rounds. The Academy opens by asking which, and every screen inside it
   answers for that one until he says otherwise.
   The choice is this phone's, not the studio's: it is where he is looking, not
   a setting anybody else is bound by. */
const ACAD_KEY = 'acadKind';
const ACAD_KINDS = [['online', 'Online course', 'globe'], ['onsite', 'In person', 'home'], ['all', 'Both', 'layers']];
function acadKind() {
  try { const v = localStorage.getItem(ACAD_KEY); return ACAD_KINDS.some(([k]) => k === v) ? v : null; }
  catch (e) { return null; }   // a private window still gets an Academy
}
window.setAcadKind = (k) => {
  try { localStorage.setItem(ACAD_KEY, k); } catch (e) { /* remembered for this screen only */ }
  go(state.page || 'academy_overview');
};
/* a round is online when it says so; everything else meets in the studio */
const roundIsOnline = (r) => String(r && r.kind) === 'online';
/* the rounds this choice covers — null when it covers all of them */
function acadRounds(rounds) {
  const k = acadKind();
  if (!k || k === 'all') return null;
  return new Set((rounds || []).filter((r) => (roundIsOnline(r) ? 'online' : 'onsite') === k).map((r) => Number(r.id)));
}
/* keep the rows whose round is in the chosen course. A row with no round at all
   belongs to neither, so it is only kept when both are being looked at. */
function acadKeep(rounds, rows, idOf) {
  const ids = acadRounds(rounds);
  if (!ids) return rows || [];
  return (rows || []).filter((x) => ids.has(Number(idOf(x))));
}
const acadLabel = () => (ACAD_KINDS.find(([k]) => k === acadKind()) || [, 'Both'])[1];
/* the strip along the top of every Academy screen, so the course being looked
   at is never a guess and is always one tap from the other */
function acadChips() {
  const cur = acadKind() || 'all';
  return `<div class="filters">${ACAD_KINDS.map(([k, label, icon]) =>
    `<span class="chip ${cur === k ? 'active' : ''}" onclick="setAcadKind('${k}')">${ic(icon, 15, 'ic-lead')}${esc(label)}</span>`).join('')}</div>`;
}
/* What the Academy opens on until one of them is picked. */
function acadChooser(rounds) {
  const n = (k) => (rounds || []).filter((r) => (roundIsOnline(r) ? 'online' : 'onsite') === k).length;
  const card = (k, label, icon, note) => `<button type="button" class="acad-pick" onclick="setAcadKind('${k}')">
      <span class="acad-pick-ic">${ic(icon, 26)}</span>
      <span class="acad-pick-t">${esc(label)}</span>
      <span class="acad-pick-s">${esc(note)}</span>
    </button>`;
  return pageHead('Academy', 'graduation-cap') +
    `<p class="hint" style="margin:0 2px 12px">Which course are you looking at?</p>
    <div class="acad-picks">
      ${card('online', 'Online course', 'globe', `${plural(n('online'), 'round')}`)}
      ${card('onsite', 'In person course', 'home', `${plural(n('onsite'), 'round')}`)}
    </div>
    <button class="btn sec" style="margin-top:12px" onclick="setAcadKind('all')">Show both together</button>
    <p class="hint" style="margin:10px 2px 0">You can switch at any time from the strip at the top of every Academy screen.</p>`;
}

/* ============ ACADEMY — OVERVIEW ============ */
PAGES.academy_overview = async (c) => {
  const L = softLoader();
  // course money is the Payments page's: academy Approve, and the money switch
  const courseMoney = canApp('academy', 'approve') && seesMoneyUI();
  const [sheet, students, allRounds, allHomeworks, allQuizzes, allVideos, reminders] = await Promise.all([
    L.maybe(courseMoney, '/api/finance/sheet', null),
    L.maybe(!courseMoney && canApp('academy', 'view'), '/api/users?role=trainee', []),
    L.maybe(canApp('academy', 'view') || canApp('classroom', 'own'), '/api/rounds', []),
    L.maybe(canApp('classroom', 'own'), '/api/homeworks', []),
    L.maybe(canApp('classroom', 'own') || canApp('academy', 'view'), '/api/quizzes', []),
    L.maybe(canApp('classroom', 'own') || canApp('academy', 'view'), '/api/videos', []),
    L.maybe(canApp('academy', 'edit') && seesMoneyUI(), '/api/reminders', []),
  ]);
  // Nothing is shown until he says which course he is looking at.
  if (!acadKind()) { c.innerHTML = acadChooser(allRounds); return; }

  // Every figure below counts only the chosen course. The sheet carries each
  // student's round, so its totals are added up here rather than taken whole.
  const rounds = acadKeep(allRounds, allRounds, (r) => r.id);
  const videos = acadKeep(allRounds, allVideos, (v) => v.round_id);
  const quizzes = acadKeep(allRounds, allQuizzes, (q) => q.round_id);
  const homeworks = acadKeep(allRounds, allHomeworks, (h) => h.round_id);
  const sheetRows = acadKeep(allRounds, (sheet && sheet.rows) || [], (r) => r.round_id);
  const tot = sheet && sheet.totals
    ? (acadRounds(allRounds)
      ? sheetRows.reduce((a, r) => ({ count: a.count + 1, total_fee: a.total_fee + (r.total_fee || 0),
        paid: a.paid + (r.paid || 0), remaining: a.remaining + (r.remaining || 0) }),
      { count: 0, total_fee: 0, paid: 0, remaining: 0 })
      : sheet.totals)
    : null;
  const nStudents = tot ? tot.count : acadKeep(allRounds, students, (u) => u.round_id).length;
  const open = acadKeep(allRounds, (reminders || []).filter((r) => !r.done), (r) => r.round_id);
  const stats = ovStats([
    [big(nStudents), 'Students', pageAllowed('students') ? "go('students')" : ''],
    [big(rounds.length), 'Rounds', pageAllowed('rounds') ? "go('rounds')" : ''],
    tot ? [money0(tot.paid), 'Paid in', "go('finance')"] : [big(homeworks.length), 'Tasks set'],
    tot ? [money0(tot.remaining), 'Still owed', "go('finance')"] : [big(videos.length), 'Videos'],
  ]);
  c.innerHTML = '<div class="home-lux">' + pageHead('Academy', 'graduation-cap') + acadChips() + stats +
    brandGroup({
      name: 'Academy', kind: 'Dalia Bassel',
      c1: 'var(--primary-deep)', c2: 'var(--primary-mid)', glow: 'var(--primary-deep-rgb)',
      summary: `${plural(nStudents, 'student')} · ${plural(rounds.length, 'round')} · ${plural(homeworks.length, 'task')}`,
      rows: ovRows([
        ['students', 'graduation-cap', 'Students', `${big(nStudents)} enrolled`],
        ['rounds', 'calendar', 'Rounds & groups', `${big(rounds.length)} round${rounds.length === 1 ? '' : 's'}`],
        ['courses', 'play', 'Courses', `${big(videos.length)} video${videos.length === 1 ? '' : 's'}`],
        ['homework', 'pen', 'Tasks', `${big(homeworks.length)} pattern${homeworks.length === 1 ? '' : 's'} set`],
        ['quizzes', 'file-text', 'Quizzes', `${big(quizzes.length)} quiz${quizzes.length === 1 ? '' : 'zes'}`],
        ...(tot ? [['finance', 'credit-card', 'Course money', `${big(moneyText(tot.total_fee))} the lot · ${big(moneyText(tot.remaining))} still owed`]] : []),
      ]),
    }) +
    (open.length ? `<div class="sec-title">Payment reminders (${open.length})</div><div class="card list">${
      open.slice(0, 6).map((r) => listRow({ icon: 'calendar', title: r.user_name,
        sub: `${fmtDay(r.due_date)}${r.note ? ' · ' + esc(r.note) : ''}`, amount: money(r.amount),
        end: `<button class="btn sm ghost" onclick="markReminder(${Number(r.id)})">Done</button>` })).join('')}</div>` : '') +
    '</div>';
  missingFigures(c, L.missing);
  runCounters(c);
};
window.markReminder = async (id) => {
  try { await PUT('/api/reminders/' + id, { done: 1 }); toast('Done'); } catch (e) { toast(e.message, 'error'); }
  go(state.page || 'apps');
};

/* ============ FINANCE — OVERVIEW ============
   The books card (sold, spent, left) and what the studio costs to run. */
PAGES.finance_overview = async (c) => {
  const L = softLoader();
  const finView = canApp('finance', 'view');
  // the books reckon sales from the dresses, so they need the dress money too
  const withBooks = finView && canApp('dresses', 'view') && seesMoneyUI();
  const [books, dresses, invoices, expenses] = await Promise.all([
    L.maybe(withBooks, '/api/books', null),
    L.maybe(withBooks, '/api/dresses', []),
    L.maybe(canApp('purchases', 'view'), '/api/purchases', []),
    L.maybe(finView, '/api/expenses', []),
  ]);
  const spendRows = vendorSpendRows(invoices, expenses);
  const sections = [
    pageAllowed('purchases') && { key: 'purchases', page: 'purchases', icon: 'receipt', label: 'Purchases',
      meta: `${big(invoices.length)} invoice${invoices.length === 1 ? '' : 's'}, by month`,
      panel: spendBars(purchaseMonthRows(invoices), 6, "go('purchases')", 'see every invoice', 'Nothing bought yet.') },
    pageAllowed('expenses') && { key: 'expenses', page: 'expenses', icon: 'home', label: 'Studio costs',
      meta: `${big(expenses.length)} cost${expenses.length === 1 ? '' : 's'}, by type`,
      panel: spendBars(expenseTypeRows(expenses), 8, "go('expenses')", 'see every cost', 'Nothing spent on the studio yet.') },
    pageAllowed('vendors') && { key: 'vendors', page: 'vendors', icon: 'store', label: 'Vendors',
      meta: `${big(spendRows.length)} shop${spendRows.length === 1 ? '' : 's'} supplied us`,
      panel: spendBars(vendorBarRows(spendRows), 6, "go('vendors')", 'see every vendor', 'Nobody has supplied us yet.') },
  ].filter(Boolean);
  const summary = [canApp('purchases', 'view') ? plural(invoices.length, 'invoice') : '', finView ? plural(expenses.length, 'studio cost') : ''].filter(Boolean).join(' · ');
  c.innerHTML = '<div class="home-lux">' + pageHead('Finance', 'bar-chart') +
    (books && books.all ? booksCard(books, { dresses }) : '') +
    (sections.length ? brandGroup({
      name: 'The studio', kind: 'What it costs to run',
      c1: 'var(--teal)', c2: 'var(--teal-2)', glow: 'var(--teal-rgb)',
      summary: summary ? summary + ' on record' : '',
      content: spendAccordion(sections),
    }) : '') +
    (!(books && books.all) && !sections.length ? empty('Nothing here for you yet', 'bar-chart') : '') +
    '</div>';
  missingFigures(c, L.missing);
  runCounters(c);
};

/* The owner's own day, on the owner's own home screen: where she stands right
   now, and the way through to the screen the studio checks in on. */
function myDayRow(att) {
  const rec = (att || []).find((a) => a.date === today());
  const state2 = (!rec || !rec.check_in) ? 'out' : (!rec.check_out ? 'in' : 'done');
  const said = state2 === 'in' ? `In at ${esc(rec.check_in)} · still working`
    : state2 === 'done' ? `${esc(rec.check_in)} → ${esc(rec.check_out)} · done for today`
      : 'Not in yet today';
  return `<div class="myday ${state2}" onclick="go('mycheck')">
    <span class="md-ic">${ic('clock')}</span>
    <span class="md-main"><b>Switch as employee</b><span>${said}</span></span>
    <span class="md-go">${state2 === 'out' ? 'Check in' : state2 === 'in' ? 'Check out' : 'Open'} ›</span></div>`;
}

/* ============ MEMBERS (everyone who registered) ============ */
PAGES.members = async (c) => {
  const users = await GET('/api/users');
  window._members = users;
  const roles = ['all', 'admin', 'manager', 'trainee', 'customer', 'staff', 'visitor'];
  const lbl = { all: 'All', admin: 'Admins', manager: 'Managers', trainee: 'Students', customer: 'Clients', staff: 'Staff', visitor: 'Visitors' };
  const f = window._memF || 'all';
  const list = users.filter((u) => f === 'all' || u.role === f);
  const canRights = canApp('settings', 'full'); // the server lets only full Settings change rights
  c.innerHTML = title('Members', '') +
    kpis([['Registered', String(users.length)], ['Students', String(users.filter((u) => u.role === 'trainee').length)]]) +
    chipsBar(roles.map((r) => [r, `${lbl[r]} (${r === 'all' ? users.length : users.filter((u) => u.role === r).length})`]), f, 'memFilter') +
    `<div class="card">${list.length ? list.map((u) => `<div class="item mem-item">
      <div class="av">${esc(initials(u.name))}</div>
      <div class="main"><div class="nm">${esc(u.name)}</div>
        <div class="sub">${u.job_title ? esc(u.job_title) + ' · ' : ''}${u.email ? esc(u.email) : 'no email'} · joined ${fmtDay(u.created_at)}</div>
        ${u.invited && u.email && u.role !== 'admin' ? `<div class="sub mem-warn">Has not chosen a password yet</div>` : ''}</div>
      ${u.invited && u.email && u.role !== 'admin' ? `<button type="button" class="btn sm ghost" onclick="getInviteLink(${u.id})">${ic('link', 16, 'ic-lead')}Invite link</button>` : ''}
      ${u.role !== 'admin' && canRights ? `<button type="button" class="btn sm ghost" onclick="openRights(${Number(u.id)})">${ic('lock', 16, 'ic-lead')}Rights</button>` : ''}
      <select class="mem-role" aria-label="Role" onchange="setRole(${u.id},this.value)" ${u.role === 'admin' ? 'disabled' : ''}>
        ${['visitor', 'trainee', 'customer', 'staff', 'manager', 'admin'].map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${lbl[r] || r}</option>`).join('')}
      </select></div>`).join('') : empty('No members', 'users', { sm: true })}</div>`;
};
// Her personal link: opening it lets her choose a password. The studio sends it
// itself, so it reaches her and nobody else can claim the account.
function showInviteLink(name, link, phone) {
  const msg = `Hello ${name}, this is Dalia Bassel. Open this link to choose your password and sign in: ${link}`;
  const wa = 'https://wa.me/' + String(phone || '').replace(/[^\d]/g, '') + '?text=' + encodeURIComponent(msg);
  modal(`<h3>Invite link for ${esc(name)}</h3>
    <p class="muted small">Send it to her only. She opens it, chooses a password and is signed in. It works once, for 14 days.</p>
    <input id="inv-link" readonly value="${esc(link)}" onclick="this.select()" />
    ${sheetFoot(`<a class="btn sec" href="${esc(wa)}" target="_blank" rel="noopener">Send on WhatsApp</a>
      <button type="button" class="btn" onclick="copyInviteLink()">Copy link</button>`)}`);
}
window.showInviteLink = showInviteLink;
window.copyInviteLink = async () => {
  const el = document.getElementById('inv-link');
  try { await navigator.clipboard.writeText(el.value); toast('Link copied'); }
  catch (e) { el.select(); toast('Select the link and copy it'); }
};
window.getInviteLink = async (id) => {
  try { const r = await POST('/api/users/' + id + '/invite-link', {}); showInviteLink(r.name, r.link, r.phone); }
  catch (e) { toast(e.message, 'error'); }
};
window.memFilter = (r) => { window._memF = r; go('members'); };
window.openMembers = (r) => { window._memF = r; go('members'); };
window.setRole = async (id, role) => {
  // on a refusal the list is drawn again, so the box shows the role she really has
  try { await PUT('/api/users/' + id, { role }); toast('Permission updated'); } catch (e) { toast(e.message, 'error'); }
  go('members');
};

/* ============ STUDENTS ============ */
PAGES.students = async (c) => {
  const [allUsers, allRounds, allGroups] = await Promise.all([GET('/api/users?role=trainee'), GET('/api/rounds'), GET('/api/groups')]);
  // only the course he is looking at: its students, its rounds, its groups
  const users = acadKeep(allRounds, allUsers, (u) => u.round_id);
  const rounds = acadKeep(allRounds, allRounds, (r) => r.id);
  const groups = acadKeep(allRounds, allGroups, (g) => g.round_id);
  const rMap = Object.fromEntries(rounds.map((r) => [r.id, r.name]));
  const gMap = Object.fromEntries(groups.map((g) => [g.id, g.name]));
  window._students = { users, rounds, groups };
  const filter = window._stF || 'all';
  const list = users.filter((u) => filter === 'all' || u.round_id == filter);
  const canEditStudents = canApp('academy', 'edit'); // view only: look, do not change
  c.innerHTML = pageHead('Students') + acadChips() +
    `${canEditStudents ? '<button class="btn list-add" onclick="editStudent()">＋ Add student</button>' : ''}
     ${chipsBar([['all', `All (${users.length})`], ...rounds.map((r) => [String(r.id), r.name])], String(filter), 'stFilter')}
     ${searchBox({ placeholder: 'Search student by name', value: window._stSearch || '', oninput: "window._stSearch=this.value; liveSearch(this.value,'#studentsList')" })}
     <div class="card list" id="studentsList">${list.length ? list.map((u) => listRow({
       icon: initials(u.name), title: u.name, onclick: `viewStudent(${Number(u.id)})`,
       attrs: `data-name="${esc((u.name || '').toLowerCase())}"`,
       sub: `${whereFrom(u) ? esc(whereFrom(u)) + ' · ' : ''}${u.phone ? esc(u.phone) + ' · ' : ''}${rMap[u.round_id] ? esc(rMap[u.round_id]) : 'No round'}${gMap[u.group_id] ? ' · ' + esc(gMap[u.group_id]) : ''}`,
     })).join('') : empty('No students yet', 'graduation-cap')}</div>`;
  if (window._stSearch) liveSearch(window._stSearch, '#studentsList');
  // arriving here to look at one student — from the money owed, say
  if (window._openStudent) { const id = window._openStudent; window._openStudent = null; viewStudent(id); }
};
window.viewStudent = async (id) => {
  const { rounds, groups } = window._students;
  const u = window._students.users.find((x) => x.id === id);
  const rMap = Object.fromEntries(rounds.map((r) => [r.id, r.name]));
  const gMap = Object.fromEntries(groups.map((g) => [g.id, g.name + (g.day ? ' · ' + dayEn(g.day) : '') + (g.time_slot ? ' · ' + g.time_slot : '')]));
  const canSeeMoney = canApp('academy', 'edit'); // course money goes with running the academy
  const canEdit = canApp('academy', 'view'); // view may still put contact details right
  const pays = canSeeMoney ? await GET('/api/payments?user_id=' + id) : [];
  const fin = canSeeMoney ? ((await GET('/api/finance/sheet')).rows.find((r) => r.id === id) || { total_fee: 0, paid: 0, remaining: 0 }) : null;
  // the sheet's header row carries her name, so the ✕ sits beside it
  modal(`<h3>${esc(u.name)}</h3>
    <div class="modal-who">
      <div class="av mw-av">${esc(initials(u.name))}</div>
      <div class="hint">${esc(rMap[u.round_id] || 'No round')}${gMap[u.group_id] ? ' · ' + esc(gMap[u.group_id]) : ''}</div>
    </div>
    ${canSeeMoney ? kpis([['Total', money0(fin.total_fee)], ['Paid', money0(fin.paid), 'ok'], ['Remaining', money0(fin.remaining), fin.remaining ? 'warn' : 'ok']]) : ''}
    <div class="card flat list">
      ${listRow({ title: u.phone || '—', sub: 'Phone' })}
      ${listRow({ title: u.country || '—', sub: 'Country' })}
      ${(!u.country || u.country === 'Egypt') ? listRow({ title: u.governorate || '—', sub: 'Governorate' }) : ''}
      ${u.email ? listRow({ title: u.email, sub: 'Email (login)' }) : ''}
    </div>
    ${canSeeMoney ? `<div class="sec-title">Payments (${pays.length})</div>
    <div class="card flat list">${pays.length ? pays.map((p) => listRow({
      avatar: p.image ? `<span class="lr-pic"><img src="${esc(mediaUrl(p.image))}" alt="Transfer" loading="lazy" onclick="lightbox(${jsq(mediaUrl(p.image))})"/></span>` : '',
      icon: 'banknote', title: p.kind === 'deposit' ? 'Deposit' : 'Instalment',
      sub: `${fmtDay(p.paid_at)}${p.note ? ' · ' + esc(p.note) : ''}`, amount: money(p.amount),
    })).join('') : empty('No payments yet', 'credit-card', { sm: true })}</div>` : ''}
    ${(canSeeMoney || canEdit) ? `${canSeeMoney ? `<div class="row sheet-acts">
      <button class="btn ghost" onclick="closeModal();addPaymentFor(${id})">＋ Payment</button>
      <button class="btn ghost" onclick="closeModal();addPlanFor(${id})">${ic('calendar', 16, 'ic-lead')}Set instalments</button></div>` : ''}
      ${canEdit ? sheetFoot(`<button class="btn sec" onclick="closeModal()">Close</button><button class="btn" onclick="closeModal();editStudent(${id})">Edit</button>`) : ''}` : ''}`);
};
window.addPaymentFor = async (id) => {
  if (!window._fin || !window._fin.sheet) {
    const [users, sheet, payments] = await Promise.all([
      GET('/api/users?role=trainee'), GET('/api/finance/sheet'), GET('/api/payments')]);
    window._fin = { users, sheet, payments };
  }
  addPayment();
  // picking her here must prefill the amount just as choosing her in the list would
  setTimeout(() => { const s = $('select[name="user_id"]'); if (s) { s.value = id; s.dispatchEvent(new Event('change')); } }, 50);
};
/* Two answers that only mean anything inside another: a group belongs to one
   round, and a governorate to Egypt. Offered all at once, the form asks him to
   put an online student into a Friday group in Cairo, and a woman in Dubai into
   Minya. Each one now follows the answer above it, and empties itself rather
   than keeping something that stopped making sense. */
function wireStudentForm(groups) {
  const round = $('select[name="round_id"]');
  const group = $('select[name="group_id"]');
  if (round && group) {
    const fillGroups = () => {
      const rid = String(round.value || '');
      const mine = rid ? groups.filter((g) => String(g.round_id) === rid) : [];
      const had = String(group.value || '');
      group.innerHTML = `<option value="">—</option>` + mine.map((g) =>
        `<option value="${g.id}">${esc(g.name + (g.day ? ' · ' + dayEn(g.day) : '') + (g.time_slot ? ' · ' + g.time_slot : ''))}</option>`).join('');
      // what was chosen stays chosen, but only if it is still one of this round's
      group.value = mine.some((g) => String(g.id) === had) ? had : '';
      const label = group.previousElementSibling;
      if (!rid) { if (label) label.textContent = 'Group (choose a round first)'; group.disabled = true; }
      else if (!mine.length) { if (label) label.textContent = 'Group — this round has none'; group.disabled = true; }
      else { if (label) label.textContent = 'Group'; group.disabled = false; }
    };
    round.onchange = fillGroups;
    fillGroups();
  }

  const country = $('#pk_country');
  const gov = $('select[name="governorate"]');
  if (country && gov) {
    const fillGov = () => {
      const inEgypt = !country.value || country.value === 'Egypt';
      const label = gov.previousElementSibling;
      if (label) label.style.display = inEgypt ? '' : 'none';
      gov.style.display = inEgypt ? '' : 'none';
      if (!inEgypt) gov.value = '';
      if (label && inEgypt) label.textContent = 'Governorate';
    };
    country.addEventListener('change', fillGov);
    fillGov();
  }
}

/* From her own record, where he is already looking at what she owes. */
window.addPlanFor = async (id) => {
  if (!window._fin || !window._fin.sheet) {
    const [users, sheet, payments] = await Promise.all([
      GET('/api/users?role=trainee'), GET('/api/finance/sheet'), GET('/api/payments')]);
    window._fin = { users, sheet, payments };
  }
  addPlan(id);
};
window.stFilter = (f) => { window._stF = f; go('students'); };
window.editStudent = async (id) => {
  const canManageFull = canApp('academy', 'edit'); // view: contact only, no money/round/group
  const { rounds, groups } = window._students;
  const u = id ? window._students.users.find((x) => x.id === id) : {};
  // Where she is: the country first, searched rather than scrolled, because an
  // online round is taken from anywhere. The governorate is an Egyptian thing
  // and stays beside it, for the students who have one.
  const countryField = { name: 'country', label: 'Country', type: 'pick', value: u.country || (id ? '' : 'Egypt'),
    find: 'Type a country', none: 'No country like that.',
    options: COUNTRIES.map((c) => ({ value: c, label: c })) };
  const govField = { name: 'governorate', label: 'Governorate (if she is in Egypt)', type: 'select', value: u.governorate, options: [{ value: '', label: '—' }, ...EG_GOV.map((g) => ({ value: g, label: g }))] };
  if (!canManageFull) {
    // staff: edit contact info only
    formModal('Edit student', [
      { name: 'name', label: 'Name', required: true, value: u.name },
      { name: 'phone', label: 'Phone', value: u.phone },
      countryField,
      govField,
    ], async (d) => { await PUT('/api/users/' + id, d); toast('Saved'); go(state.page); });
    wireStudentForm(groups);
    return;
  }
  let fee = 0;
  if (id) { try { const s = await GET('/api/finance/sheet'); fee = (s.rows.find((r) => r.id === id) || {}).total_fee || 0; } catch (e) {} }
  formModal(id ? 'Edit student' : 'New student', [
    { name: 'name', label: 'Name', required: true, value: u.name },
    { name: 'phone', label: 'Phone', value: u.phone },
    countryField,
    govField,
    { name: 'email', label: 'Email — she signs in with this one', type: 'email', value: u.email },
    { name: 'password', label: id ? 'Reset password (optional)' : 'Password (optional)', type: 'password', placeholder: id ? 'leave blank to keep current' : 'leave blank — she picks it from her invite link' },
    { name: 'round_id', label: 'Round', type: 'select', value: u.round_id, options: [{ value: '', label: '—' }, ...rounds.map((r) => ({ value: r.id, label: r.name }))] },
    { name: 'group_id', label: 'Group', type: 'select', value: u.group_id, options: [{ value: '', label: '—' }, ...groups.map((g) => ({ value: g.id, label: g.name + (g.day ? ' · ' + dayEn(g.day) : '') + (g.time_slot ? ' · ' + g.time_slot : '') }))] },
    { name: 'total_fee', label: 'Course fee (EGP)', type: 'number', value: fee },
  // four to a step, so where she is sits together and the round sits with its
  // own groups — a field and the one it follows on the same screen
  ], async (d) => {
    d.role = 'trainee';
    if (!d.password) delete d.password; // don't overwrite with a blank password on edit
    const r = id ? await PUT('/api/users/' + id, d) : await POST('/api/users', d);
    toast('Saved'); go(state.page);
    if (r && r.invite_link) setTimeout(() => showInviteLink(d.name, r.invite_link, d.phone)); // after the form closes itself
  }, { perStep: 4 });
  wireStudentForm(groups);
  // above the sticky Save row, not under it, so it scrolls with the fields
  if (id) $('#fm .wnav').insertAdjacentHTML('beforebegin', `<button type="button" class="btn danger sm fm-del" onclick="delStudent(${id})">${ic('trash', 16, 'ic-lead')}Delete student</button>`);
};
window.delStudent = (id) => confirmDel('Delete this student and all their data?', async () => { await DEL('/api/users/' + id); closeModal(); toast('Deleted'); go(state.page === 'round' ? 'round' : 'students'); });

/* ============ FINANCE (sheet + payments + reminders) ============ */
PAGES.finance = async (c) => {
  if (noRight(c, 'finance')) return;
  const [rawSheet, allPayments, allReminders, allUsers] = await Promise.all([
    GET('/api/finance/sheet'), GET('/api/payments'), GET('/api/reminders'), GET('/api/users?role=trainee'),
  ]);
  // the course he is looking at, and nothing else. A payment belongs to the
  // round its student is in, so it is kept by her round rather than its own.
  const allRounds = await GET('/api/rounds').catch(() => []);
  const inCourse = new Set(acadKeep(allRounds, allUsers, (u) => u.round_id).map((u) => Number(u.id)));
  const users = allUsers.filter((u) => inCourse.has(Number(u.id)));
  const payments = (allPayments || []).filter((x) => inCourse.has(Number(x.user_id)));
  const reminders = (allReminders || []).filter((x) => inCourse.has(Number(x.user_id)));
  const sheetRows = ((rawSheet && rawSheet.rows) || []).filter((r) => inCourse.has(Number(r.id)));
  const sheet = !rawSheet ? rawSheet : {
    ...rawSheet,
    rows: sheetRows,
    totals: acadRounds(allRounds)
      ? sheetRows.reduce((a, r) => ({ count: a.count + 1, total_fee: a.total_fee + (r.total_fee || 0),
        paid: a.paid + (r.paid || 0), remaining: a.remaining + (r.remaining || 0) }),
      { count: 0, total_fee: 0, paid: 0, remaining: 0 })
      : rawSheet.totals,
  };
  window._fin = { users, sheet, payments };
  const tab = window._finTab || 'sheet';
  let inner = '';
  if (tab === 'sheet') {
    const over = sheet.rows.filter((r) => r.over > 0);
    inner = `${over.length ? `<div class="card warn-card">
        <div class="wc-h">${over.length} student${over.length === 1 ? '' : 's'} paid more than the course fee</div>
        <div class="wc-s">Almost always an amount typed wrong. Open the Payments tab and delete the wrong entry, or raise her course fee if it really did go up.</div>
        <div class="wc-list">${over.map((r) => `<div class="wc-row"><span>${esc(r.name)}</span><b>+${money(r.over)}</b></div>`).join('')}</div>
      </div>` : ''}
      <div class="card"><div class="tbl-wrap"><table class="sheet-tbl">
      <thead><tr><th>Name</th><th>Total</th><th>Paid</th><th>Remaining</th></tr></thead>
      <tbody>${sheet.rows.map((r) => `<tr><td><span class="cell-clip">${esc(r.name)}</span></td><td>${money(r.total_fee)}</td>
        <td style="color:var(--${r.over ? 'bad' : 'ok'})">${money(r.paid)}${r.over ? ` <span class="over-tag">+${money(r.over)}</span>` : ''}</td>
        <td style="color:${r.remaining ? 'var(--bad)' : 'var(--ok)'}">${money(r.remaining)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total (${sheet.totals.count})</td><td>${money(sheet.totals.total_fee)}</td><td>${money(sheet.totals.paid)}</td><td>${money(sheet.totals.remaining)}</td></tr></tfoot>
      </table></div></div>`;
  } else if (tab === 'pay') {
    const pf = window._payMethod || 'all';
    const kf = window._payKind || 'all'; // all | installment | deposit
    const byKind = kf === 'all' ? payments : payments.filter((p) => (kf === 'deposit' ? p.kind === 'deposit' : p.kind !== 'deposit'));
    const cashTotal = byKind.filter((p) => p.method === 'cash').reduce((a, p) => a + (p.amount || 0), 0);
    const transferTotal = byKind.filter((p) => p.method !== 'cash').reduce((a, p) => a + (p.amount || 0), 0);
    const shown = pf === 'all' ? byKind : byKind.filter((p) => (pf === 'cash' ? p.method === 'cash' : p.method !== 'cash'));
    const shownTotal = shown.reduce((a, p) => a + (p.amount || 0), 0);
    const kfLbl = kf === 'installment' ? 'Instalments' : kf === 'deposit' ? 'Deposits' : '';
    inner = kpis([[`Cash${kfLbl ? ' · ' + kfLbl : ''}`, money0(cashTotal), 'ok'], [`Transferred${kfLbl ? ' · ' + kfLbl : ''}`, money0(transferTotal), 'ok']]) +
      // what kind, and how it came — two questions, one line
      // Short enough that all six sit on the phone at once: the total was on
      // the two cards above and on the line below the list before it was on a
      // chip as well, and "Bank" is the word every row in the list already uses.
      chipsRow([
        [[['all', 'All'], ['installment', 'Instalments'], ['deposit', 'Deposits']], kf, 'payKind'],
        [[['all', 'Any'], ['cash', 'Cash'], ['transfer', 'Bank']], pf, 'payFilter'],
      ]) +
      `<button class="btn list-add" onclick="addPayment()">＋ Record payment</button>
      <div class="t-label list-count">${shown.length} payment${shown.length === 1 ? '' : 's'}</div>
      <div class="card list">${shown.length ? shown.map((p) => listRow({
        avatar: p.image ? `<span class="lr-pic"><img src="${esc(mediaUrl(p.image))}" alt="Transfer" loading="lazy" onclick="event.stopPropagation();lightbox(${jsq(mediaUrl(p.image))},${jsq('Transfer ' + (p.user_name || ''))})"/></span>` : '',
        icon: p.method === 'cash' ? 'banknote' : 'landmark',
        title: p.user_name || '',
        sub: `${sentText(p) ? `<b>${esc(sentText(p))}</b> · ` : ''}${p.kind === 'deposit' ? 'Deposit' : 'Instalment'} · ${esc(methodEn(p.method).short)} · ${esc(fmtDay(p.paid_at))}${p.note ? ' · ' + esc(p.note) : ''}`,
        amount: money(p.amount),
        actions: [
          { label: 'Edit payment', icon: 'pen', onclick: `editPayment(${Number(p.id)})` },
          { label: 'Delete payment', icon: 'trash', danger: true, onclick: `delPayment(${Number(p.id)})` },
        ],
      })).join('') : empty('No payments match this filter', 'credit-card', { sm: true })}</div>
      <div class="total-row">
        <div class="lr-main"><div class="lr-t">Total${kfLbl ? ' · ' + kfLbl : ''}${pf === 'cash' ? ' · Cash' : pf === 'transfer' ? ' · Transferred' : ''}</div><div class="lr-d">${shown.length} payment${shown.length === 1 ? '' : 's'}</div></div>
        <div class="tr-v ok">${money0(shownTotal)}</div>
      </div>`;
  } else {
    // What is still to come, and when. The ones already paid are kept but fall to
    // the foot of the list: it is the money that has not arrived that is read.
    const kind = window._dueKind || 'all';
    const mine = reminders.filter((r) => kind === 'all' || (r.round_kind || 'onsite') === kind);
    const open = mine.filter((r) => !r.done);
    const t = today();
    const monthEnd = t.slice(0, 8) + '31';
    const late = open.filter((r) => dt(r.due_date) < t);
    const soon = open.filter((r) => dt(r.due_date) >= t && dt(r.due_date) <= monthEnd);
    const later = open.filter((r) => dt(r.due_date) > monthEnd);
    const sum = (a) => a.reduce((x, r) => x + (r.amount || 0), 0);
    const counts = { all: reminders.filter((r) => !r.done).length,
      online: reminders.filter((r) => !r.done && r.round_kind === 'online').length,
      onsite: reminders.filter((r) => !r.done && (r.round_kind || 'onsite') !== 'online').length };
    // grouped by the month it falls in, so a year of instalments reads as a year
    const byMonth = {};
    open.slice().sort((a, b) => dt(a.due_date).localeCompare(dt(b.due_date)))
      .forEach((r) => { const m = dt(r.due_date).slice(0, 7); (byMonth[m] = byMonth[m] || []).push(r); });
    const row = (r) => {
      const d = dt(r.due_date);
      const overdue = !r.done && d < t;
      return listRow({
        icon: r.done ? 'check' : overdue ? 'alert' : 'calendar',
        title: r.user_name,
        sub: `${fmtDay(d)}${overdue ? ' · ' + pillHtml('overdue', 'bad') : ''}${r.round_name ? ' · ' + esc(r.round_name) : ''}${r.round_kind === 'online' ? ' · online' : ''}${r.note ? ' · ' + esc(r.note) : ''}`,
        // one ••• for "paid" and "delete": a Paid button, the amount and a bin
        // side by side left the name a few letters wide on a phone
        amount: money(r.amount), amountCls: overdue ? 'bad' : '', amountSub: r.done ? '<span class="ok">paid</span>' : '',
        actions: [
          r.done ? null : { label: 'Mark as paid', icon: 'check', onclick: `markReminder2(${Number(r.id)})` },
          { label: 'Delete this payment due', icon: 'trash', danger: true, onclick: `delReminder(${Number(r.id)})` },
        ],
      });
    };
    inner = `<div class="btn-row">
        <button class="btn" onclick="addPlan()">${ic('calendar', 16, 'ic-lead')}Set instalments</button>
        <button class="btn sec" onclick="addReminder()">＋ One payment</button>
      </div>
      ${chipsBar([['all', `All · ${counts.all}`], ['online', `Online · ${counts.online}`], ['onsite', `In the studio · ${counts.onsite}`]], kind, 'dueKind')}
      ${kpis([['Overdue', money0(sum(late)), late.length ? 'bad' : ''], ['This month', money0(sum(soon))], ['Later', money0(sum(later))]])}
      ${figHero('Still to come in', money0(sum(open)), `${open.length} payment${open.length === 1 ? '' : 's'} not in yet`)}
      ${Object.keys(byMonth).length ? Object.keys(byMonth).sort().map((m) => `
        <div class="sec-title">${esc(monthLabel(m))} · ${money0(sum(byMonth[m]))}</div>
        <div class="card list">${byMonth[m].map(row).join('')}</div>`).join('')
    : empty(kind === 'all' ? 'Nothing is due' : 'Nothing is due for these', 'calendar')}
      ${mine.some((r) => r.done) ? `<div class="sec-title">Already paid</div>
        <div class="card list">${mine.filter((r) => r.done).map(row).join('')}</div>` : ''}`;
  }
  c.innerHTML = pageHead('Payments') + acadChips() +
    tabsBar([['sheet', 'Sheet', 'clipboard'], ['pay', 'Payments', 'credit-card'], ['rem', 'Coming in', 'calendar']], tab, 'finTab') + inner;
};
window.finTab = (t) => { window._finTab = t; go('finance'); };
window.payFilter = (m) => { window._payMethod = m; go('finance'); };
window.payKind = (k) => { window._payKind = k; go('finance'); };
/* What each student still owes, so the form can say it and stop an overpayment early. */
function owedMap() {
  const m = {};
  ((window._fin.sheet || {}).rows || []).forEach((r) => { m[r.id] = r; });
  return m;
}
/* What she has paid apart from the payment being edited (none, when adding a new one). */
function paidByOthers(row, editing) {
  const mine = editing && Number(editing.user_id) === Number(row.id) ? (editing.amount || 0) : 0;
  return Math.max(0, (row.paid || 0) - mine);
}
/* This becomes the text of an <option>, which shows tags rather than obeying
   them — so the plain figure, never money()'s marked-up one. */
function studentPayLabel(u, owed, editing) {
  const s = studentPayState(u, owed, editing);
  return s.meta ? `${u.name} · ${s.meta}` : u.name;
}
/* where she stands on her course fee: what is left, and that said in words */
function studentPayState(u, owed, editing) {
  const r = owed[u.id];
  if (!r || !r.total_fee) return { left: 0, meta: '' };
  const left = r.total_fee - paidByOthers(r, editing);
  if (left < 0) return { left, meta: `overpaid by ${moneyText(-left)}` };
  return { left, meta: left ? `${moneyText(left)} left` : 'paid in full' };
}
/* Record payment's student list: nobody is chosen until a hand chooses. The
   students who still owe come first, most owed first; the rest are folded
   behind "Show all", so a fully paid name is never the easy tap. */
function paymentStudentField(owed) {
  const rows = window._fin.users.map((u) => {
    const s = studentPayState(u, owed);
    return { value: u.id, label: u.name, meta: s.meta, metaCls: s.left > 0 ? 'owe' : '', group: s.left > 0 ? 'owing' : 'rest', left: s.left };
  });
  const owing = rows.filter((o) => o.group === 'owing').sort((a, b) => b.left - a.left);
  return { name: 'user_id', label: 'Student', type: 'pick', required: true, err: 'Choose the student',
    find: 'Type a name', none: 'No student by that name.', chosen: true,
    groups: [{ key: 'owing', title: 'Still owing' },
      { key: 'rest', title: 'Nothing owing', fold: (n) => `Show all · ${n} not owing` }],
    options: owing.concat(rows.filter((o) => o.group === 'rest')) };
}
/* The amber line under a payment: more than she still owes would be refused
   on Save anyway (guardPayment), so she is told while typing. */
function paymentWarn(owed, editing) {
  return (name, v, form) => {
    if (name !== 'amount') return '';
    const id = (form.querySelector('[name="user_id"]') || {}).value;
    const r = id && owed[id];
    if (!r || !r.total_fee) return '';
    const left = r.total_fee - paidByOthers(r, editing);
    if (v <= left) return '';
    return left > 0 ? `More than the ${moneyText(left)} she still owes` : 'Her course fee is already covered';
  };
}
/* One rule for both forms: a payment may never carry her past her course fee. */
function guardPayment(d, owed, editing) {
  const r = owed[d.user_id];
  if (!r || !r.total_fee) return;
  const left = r.total_fee - paidByOthers(r, editing);
  if (Number(d.amount) <= left) return;
  // the message is put on screen as text, so the figures go in plain
  throw new Error(left > 0
    ? `That is more than she still owes — only ${moneyText(left)} is left on her ${moneyText(r.total_fee)} course.`
    : `Her course fee of ${moneyText(r.total_fee)} is already covered.`);
}
window.addPayment = () => {
  const owed = owedMap();
  formModal('Record payment', [
  paymentStudentField(owed),
  { name: 'amount', label: 'Amount', type: 'number', required: true, step: '0.01', currency: 'EGP' },
  { name: 'currency', label: 'Paid in', type: 'select', value: 'EGP', options: PAY_CURRENCIES },
  { name: 'paid_amount', label: 'What she sent', type: 'number', step: '0.01', currency: 'EGP' },
  { name: 'kind', label: 'Type', type: 'select', options: [{ value: 'deposit', label: 'Deposit' }, { value: 'installment', label: 'Instalment' }] },
  { name: 'method', label: 'Payment method', type: 'select', value: 'transfer', options: PAY_METHODS },
  { name: 'paid_at', label: 'Date', type: 'date', value: today() },
  { name: 'note', label: 'Note', value: '' },
  { name: 'image', label: 'Photo of the transfer', type: 'image' },
  ], async (d) => {
    guardPayment(d, owed); // caught here as well as on the server, so she is told before it is sent
    await POST('/api/payments', d); toast('Recorded'); go(state.page);
  }, { moneyWarn: paymentWarn(owed) });
  prefillOwed(owed);
  wireCurrency();
};
/* the amount opens on whatever is still owed */
function prefillOwed(owed, editing) {
  const sel = $('#fm [name="user_id"]'), amt = $('#fm input[name="amount"]');
  if (!sel || !amt) return;
  const fill = () => {
    const r = owed[sel.value];
    const left = r && r.total_fee ? r.total_fee - paidByOthers(r, editing) : 0;
    // a student with nothing left opens on an empty box, not on the last one's figure
    if (left > 0) amt.value = left; else if (!editing) amt.value = '';
    amt.dispatchEvent(new Event('input', { bubbles: true }));
  };
  sel.onchange = fill;
  if (!editing) fill(); // an edit opens on the figure that was actually recorded
}

/* Paid in pounds, there is one figure and it is the one the books take. Paid in
   anything else, there are two: what she sent, and what landed — which he reads
   off the statement rather than off a rate this app would have to guess at and
   would have wrong by the afternoon. */
function wireCurrency() {
  const form = $('#fm');
  const grp = (n) => form && form.querySelector(`.fgrp[data-f="${n}"]`);
  const gCur = grp('currency'), gSent = grp('paid_amount'), gAmt = grp('amount');
  const cur = $('select[name="currency"]', form);
  const sent = $('input[name="paid_amount"]', form);
  if (!gCur || !gSent || !gAmt || !cur || !sent) return;
  const apply = () => {
    const foreign = cur.value && cur.value !== 'EGP';
    gSent.hidden = !foreign;
    if (!foreign) sent.value = '';
    // In pounds: the amount, then what it was paid in. In anything else, in
    // the order it happens: what it was paid in, what she sent, what landed.
    if (foreign) gAmt.before(gCur, gSent); else gAmt.after(gCur, gSent);
    const ls = gSent.querySelector('label'), la = gAmt.querySelector('label');
    if (ls) ls.textContent = `What she sent (${cur.value})`;
    if (la) la.textContent = foreign ? 'What it came to in pounds (EGP)' : 'Amount';
    const c = gSent.querySelector('.cur'); if (c) c.textContent = cur.value || '';
    sent.dispatchEvent(new Event('input', { bubbles: true }));
  };
  cur.onchange = apply;
  apply();
}

window.editPayment = (id) => {
  const p = (window._fin.payments || []).find((x) => x.id === id);
  if (!p) { toast('That payment is no longer here'); return; }
  const owed = owedMap();
  formModal('Edit payment', [
    { name: 'user_id', label: 'Student', type: 'select', required: true, value: p.user_id, options: window._fin.users.map((u) => ({ value: u.id, label: studentPayLabel(u, owed, p) })) },
    { name: 'amount', label: 'Amount', type: 'number', required: true, step: '0.01', currency: 'EGP', value: p.amount },
    { name: 'currency', label: 'Paid in', type: 'select', value: p.currency || 'EGP', options: PAY_CURRENCIES },
    { name: 'paid_amount', label: 'What she sent', type: 'number', step: '0.01', currency: p.currency || 'EGP', value: p.paid_amount || '' },
    { name: 'kind', label: 'Type', type: 'select', value: p.kind, options: [{ value: 'deposit', label: 'Deposit' }, { value: 'installment', label: 'Instalment' }] },
    { name: 'method', label: 'Payment method', type: 'select', value: p.method, options: PAY_METHODS },
    { name: 'paid_at', label: 'Date', type: 'date', value: dt(p.paid_at) },
    { name: 'note', label: 'Note', value: p.note || '' },
    { name: 'image', label: 'Photo of the transfer', type: 'image', value: p.image || '' },
  ], async (d) => {
    guardPayment(d, owed, p);
    await PUT('/api/payments/' + id, d); toast('Updated'); go(state.page);
  }, { submitLabel: 'Save changes', moneyWarn: paymentWarn(owed, p) });
  prefillOwed(owed, p);
  wireCurrency();
};
window.delPayment = (id) => confirmDel('Delete this payment?', async () => { await DEL('/api/payments/' + id); toast('Deleted'); go('finance'); });
/* The dates of what she still owes, agreed once and written down once. The
   amount opens on what is actually left on her account, so the plan and the
   books start from the same figure. */
window.addPlan = (uid) => {
  const owed = owedMap();
  const left = (id) => Math.max(0, Number((owed[id] || {}).remaining || 0));
  formModal('Instalments', [
    { name: 'user_id', label: 'Student', type: 'select', required: true, value: uid || '',
      options: window._fin.users.map((u) => ({ value: u.id, label: studentPayLabel(u, owed), sets: { total: left(u.id) } })) },
    { name: 'total', label: 'Over how much in all (EGP)', type: 'number', required: true, value: uid ? left(uid) : '' },
    { name: 'count', label: 'In how many instalments', type: 'number', required: true, value: 3 },
    { name: 'start_date', label: 'First one due', type: 'date', required: true, value: today() },
    { name: 'every', label: 'Then', type: 'select', value: 'month', options: [
      { value: 'month', label: 'Every month' },
      { value: 'fortnight', label: 'Every two weeks' },
      { value: 'week', label: 'Every week' },
    ] },
    { name: 'note', label: 'Note (optional)' },
  ], async (d) => {
    if (Number(d.count) < 1) throw new Error('One instalment at the least.');
    const r = await POST('/api/reminders/plan', { ...d, replace: true });
    toast(`${r.made.length} instalment${r.made.length === 1 ? '' : 's'} written down ✓`);
    go(state.page);
  }, { perStep: 6, hint: 'Anything still owed and not yet paid is replaced by this plan.', submitLabel: 'Write them down' });
  // choosing her fills in what she still owes
  const sel = $('select[name="user_id"]'), tot = $('input[name="total"]');
  if (sel && tot) {
    const fill = () => { const v = left(Number(sel.value)); if (v) tot.value = v; };
    sel.onchange = fill;
    if (!uid) fill();
  }
};

window.addReminder = () => formModal('Payment reminder', [
  { name: 'user_id', label: 'Student', type: 'select', required: true, options: window._fin.users.map((u) => ({ value: u.id, label: u.name })) },
  { name: 'due_date', label: 'Due date', type: 'date', required: true, value: today() },
  { name: 'amount', label: 'Expected amount', type: 'number' },
  { name: 'note', label: 'Note', value: '' },
], async (d) => { await POST('/api/reminders', d); toast('Added'); go('finance'); });
window.markReminder2 = async (id) => { await PUT('/api/reminders/' + id, { done: 1 }); go('finance'); };
window.dueKind = (k) => { window._dueKind = k; go('finance'); };
window.delReminder = (id) => confirmDel('Delete reminder?', async () => { await DEL('/api/reminders/' + id); go('finance'); });

/* ============ ROUNDS & GROUPS ============ */
PAGES.rounds = async (c) => {
  const [allRounds, allGroups, users] = await Promise.all([GET('/api/rounds'), GET('/api/groups'), GET('/api/users?role=trainee')]);
  const rounds = acadKeep(allRounds, allRounds, (r) => r.id);
  const groups = acadKeep(allRounds, allGroups, (g) => g.round_id);
  const cnt = (rid) => users.filter((u) => u.round_id === rid).length;
  const gcnt = (gid) => users.filter((u) => u.group_id === gid).length;
  c.innerHTML = pageHead('Rounds & Groups') + acadChips() +
    `<div class="btn-row"><button class="btn" onclick="addRound()">＋ Round</button><button class="btn sec" onclick="addGroup()">＋ Group</button></div>
    ${rounds.length ? rounds.map((r) => `<div class="card list">
      ${listRow({ icon: String(r.number || '#'), onclick: `openRound(${Number(r.id)})`,
        titleHtml: `${esc(r.name)} ${pillHtml(r.kind === 'online' ? 'Online' : 'In‑person', r.kind === 'online' ? 'muted' : 'ok')}`,
        sub: [r.start_date ? 'Starts ' + fmtDay(r.start_date) : '', `${cnt(r.id)} students`, r.description ? esc(r.description) : ''].filter(Boolean).join(' · '),
        actions: [{ label: 'Delete round', icon: 'trash', danger: true, onclick: `delRound(${Number(r.id)})` }] })}
      ${groups.filter((g) => g.round_id === r.id).map((g) => listRow({ icon: 'users', title: g.name, cls: 'lr-nested',
        onclick: `openGroup(${Number(g.id)})`,
        sub: [g.day ? dayEn(g.day) : '', g.time_slot ? esc(g.time_slot) : '', `${gcnt(g.id)}/${g.capacity || '∞'}`].filter(Boolean).join(' · '),
        actions: [{ label: 'Delete group', icon: 'trash', danger: true, onclick: `delGroup(${Number(g.id)})` }] })).join('')}
    </div>`).join('') : empty('No rounds yet', 'calendar', 'Start by adding a round')}`;
  window._rounds = rounds;
};
window.addRound = (kind) => formModal('New round', [
  { name: 'number', label: 'Round number', type: 'number' },
  { name: 'name', label: 'Name', required: true, placeholder: 'August Round' },
  // opened from a Courses tab the kind is already decided, so it stops being a question
  (kind === 'online' || kind === 'onsite')
    ? { name: 'kind', type: 'hidden', value: kind }
    : { name: 'kind', label: 'Course type', type: 'select', value: 'onsite', options: [{ value: 'online', label: 'Online Course' }, { value: 'onsite', label: 'In‑person' }] },
  { name: 'start_date', label: 'Start date', type: 'date' },
  { name: 'description', label: 'Description', type: 'textarea' },
], async (d) => { await POST('/api/rounds', d); toast('Added'); go(state.page); }, { perStep: 6 });
window.delRound = (id) => confirmDel('Delete round?', async () => { await DEL('/api/rounds/' + id); go('rounds'); });
window.addGroup = async (presetRound) => {
  const rounds = window._rounds || await GET('/api/rounds');
  formModal('New group', [
    { name: 'round_id', label: 'Round', type: 'select', value: presetRound || '', options: rounds.map((r) => ({ value: r.id, label: r.name })) },
    { name: 'name', label: 'Group name', required: true, placeholder: 'Group 1' },
    { name: 'day', label: 'Day', type: 'select', options: [{ value: 'friday', label: 'Friday' }, { value: 'saturday', label: 'Saturday' }] },
    { name: 'time_slot', label: 'Time', type: 'select', options: [{ value: '11-3', label: '11 AM – 3 PM' }, { value: '5-9', label: '5 PM – 9 PM' }] },
    { name: 'capacity', label: 'Capacity', type: 'number', value: 6 },
  ], async (d) => { await POST('/api/groups', d); toast('Added'); go(state.page); });
};
window.delGroup = (id) => confirmDel('Delete group?', async () => { await DEL('/api/groups/' + id); go(state.page); });

/* open a group -> manage which students of the round are in it */
window.openGroup = async (gid) => {
  const canSeeMoney = canApp('academy', 'edit'); // view only: no money
  const [groups, users, sheet] = await Promise.all([GET('/api/groups'), GET('/api/users?role=trainee'), canSeeMoney ? GET('/api/finance/sheet') : Promise.resolve({ rows: [] })]);
  const g = groups.find((x) => x.id === gid);
  if (!g) return;
  const fin = {}; (sheet.rows || []).forEach((r) => { fin[r.id] = r; });
  const roundStudents = users.filter((u) => u.round_id === g.round_id);
  const members = roundStudents.filter((u) => u.group_id === gid);
  const available = roundStudents.filter((u) => u.group_id !== gid);
  const gFee = members.reduce((a, u) => a + ((fin[u.id] || {}).total_fee || 0), 0);
  const gPaid = members.reduce((a, u) => a + ((fin[u.id] || {}).paid || 0), 0);
  const gRem = members.reduce((a, u) => a + ((fin[u.id] || {}).remaining || 0), 0);
  modal(`<h3>${esc(g.name)}</h3>
    <div class="hint modal-intro">${[g.day ? dayEn(g.day) : '', g.time_slot ? esc(g.time_slot) : '', `${members.length}/${g.capacity || '∞'} students`].filter(Boolean).join(' · ')}</div>
    ${(canSeeMoney && members.length) ? kpis([['Fees', money0(gFee)], ['Paid', money0(gPaid), 'ok'], ['Remaining', money0(gRem), gRem ? 'warn' : 'ok']]) : ''}
    <div class="sec-title">In this group</div>
    <div class="card flat list">${members.length ? members.map((u) => { const f = fin[u.id] || { total_fee: 0, paid: 0, remaining: 0 }; return listRow({
      icon: initials(u.name), title: u.name,
      sub: canSeeMoney ? `Paid ${money(f.paid)}` : (u.phone ? esc(u.phone) : ''),
      amount: canSeeMoney ? money(f.remaining) : '', amountCls: canSeeMoney ? (f.remaining ? 'warn' : 'ok') : '',
      amountSub: canSeeMoney ? 'remaining' : '',
      end: canSeeMoney ? iconBtn('x', 'Take her out of this group', `setStudentGroup(${Number(u.id)},'',${Number(gid)})`, 'plain') : '' }); }).join('') : empty('No students yet', 'graduation-cap', { sm: true })}</div>
    ${canSeeMoney ? `<div class="sec-title">Add students from this round</div>
    <div class="card flat list">${available.length ? available.map((u) => listRow({
      icon: initials(u.name), title: u.name, sub: u.group_id ? 'in another group' : 'no group',
      end: `<button class="btn sm ghost" onclick="setStudentGroup(${Number(u.id)},${Number(gid)},${Number(gid)})">Add</button>` })).join('') : empty('All round students are already in this group', 'check', { sm: true })}</div>` : ''}`);
};
window.setStudentGroup = async (uid, gid, reopenGid) => {
  await PUT('/api/users/' + uid, { group_id: gid });
  toast('Updated'); await openGroup(reopenGid);
  if (state.page === 'round' || state.page === 'rounds') go(state.page); // refresh counts behind the modal
};

/* ============ COURSES / VIDEOS ============ */
PAGES.courses = async (c) => {
  if (!canApp('academy', 'view')) return PAGES.courses_trainee(c);
  const canManage = canApp('academy', 'edit');
  const [rounds, students, vids] = await Promise.all([GET('/api/rounds'), GET('/api/users?role=trainee'),
    GET('/api/videos').catch(() => [])]);
  window._rounds = rounds;
  const cnt = (rid) => students.filter((u) => u.round_id === rid).length;
  // how much of the course is actually up there. A round with no lessons in
  // it is the thing he most needs to see from this screen.
  const lessons = (rid) => (vids || []).filter((v) => Number(v.round_id) === Number(rid)).length;

  const kinds = [
    { key: 'online', icon: 'laptop', name: 'Online', full: 'Online course',
      c1: 'var(--primary-deep)', c2: 'var(--primary-mid)', glow: 'var(--primary-deep-rgb)',
      blurb: 'Taught over video — she follows the round from wherever she is' },
    { key: 'onsite', icon: 'landmark', name: 'In‑person', full: 'In‑person course',
      c1: 'var(--teal)', c2: 'var(--teal-soft)', glow: 'var(--teal-rgb)',
      blurb: 'Taught at the studio — patterns, fittings and the machines' },
  ];
  const of = (k) => rounds.filter((r) => (r.kind || 'onsite') === k);
  const tab = kinds.some((k) => k.key === window._courseTab) ? window._courseTab : 'online';
  window._courseTab = tab;
  const k = kinds.find((x) => x.key === tab);
  const list = of(tab);
  const enrolled = list.reduce((a, r) => a + cnt(r.id), 0);

  c.innerHTML = '<div class="home-lux">' + pageHead('Courses') +
    `${rounds.length ? `<div class="card">
      <div class="t-card">${rounds.length} round${rounds.length === 1 ? '' : 's'} in the academy</div>
      <div class="hint">${students.length ? `${students.length} student${students.length === 1 ? '' : 's'} on the books` : 'No students enrolled yet'}</div>
    </div>` : ''}
    <div class="cat-row two">
      ${kinds.map((x) => {
        const n = of(x.key).length;
        return `<button class="cat${x.key === tab ? ' on' : ''}" style="--c1:${x.c1};--c2:${x.c2};--glow:${x.glow}"
          onclick="courseTab('${x.key}')" aria-pressed="${x.key === tab}">
          <span class="cat-ic">${glyph(x.icon, 22)}</span>
          <span class="cat-n">${x.name}</span>
          <span class="cat-c">${n ? n + (n === 1 ? ' round' : ' rounds') : 'none yet'}</span>
        </button>`;
      }).join('')}
    </div>
    <div class="cat-head">
      <div class="ch-name">${esc(k.full)}</div>
      <div class="ch-sub">${esc(k.blurb)}${enrolled ? ` · ${enrolled} student${enrolled === 1 ? '' : 's'}` : ''}</div>
    </div>
    ${canManage && list.length ? `<button class="btn list-add" onclick="addRound('${tab}')">＋ New ${k.name.toLowerCase()} round</button>
      <button class="btn sec list-add" onclick="addVideo('${tab}','')">${ic('play', 16, 'ic-lead')}Upload a lesson</button>` : ''}
    ${list.length ? `<div class="card rnd-list" style="--c1:${k.c1};--c2:${k.c2};--glow:${k.glow}">${list.map((r) => `<div class="item rnd" onclick="openRound(${r.id})">
        <div class="rnd-no">${esc(String(r.number || '#'))}</div>
        <div class="main"><div class="nm">${esc(r.name)}</div>
          <div class="sub">${cnt(r.id)} student${cnt(r.id) === 1 ? '' : 's'} · ${lessons(r.id)} lesson${lessons(r.id) === 1 ? '' : 's'}${r.start_date ? ' · starts ' + fmtDay(r.start_date) : ''}${r.description ? ' · ' + esc(r.description) : ''}</div></div>
        <span class="chev" aria-hidden="true">›</span></div>`).join('')}</div>`
      : `<div class="card">${empty(`No ${k.name.toLowerCase()} round yet`, k.icon, {
          hint: canManage ? 'Open one and the students you add to it will see their lessons, tasks and fees here.' : 'Nothing has been opened in this part of the academy yet.',
          action: canManage ? `<button class="btn" onclick="addRound('${tab}')">＋ Open the first one</button>` : '',
        })}</div>`}
    </div>`;
};
window.courseTab = (t) => { window._courseTab = t; go('courses'); };
window.openRound = (id) => { window._roundId = id; window._roundTab = 'students'; go('round'); };

/* Staff course space: view + upload videos/photos per group (no money, no student management) */
PAGES.courses_staff = async (c) => {
  const [videos, rounds] = await Promise.all([GET('/api/videos'), GET('/api/rounds')]);
  window._rounds = rounds;
  const rf = window._staffCourseRound || 'all';
  const list = rf === 'all' ? videos : videos.filter((v) => String(v.round_id) === String(rf));
  c.innerHTML = pageHead('Courses') +
    `<button class="btn list-add" onclick="addVideo('onsite','')">＋ Add video / photo</button>
     ${chipsBar([['all', 'All'], ...rounds.map((r) => [String(r.id), r.name])], String(rf), 'staffCourseRound')}
     ${list.length ? `<div class="media-list">${list.map((v) => mediaCard(v,
        v.group_name ? v.group_name : (v.round_name || 'All rounds'), `delVideoStaff(${Number(v.id)})`)).join('')}</div>`
      : empty('No course media yet', 'play', 'Add a video or photo')}`;
};
/* One course video or photo. On a phone they go one to a row: two to a row
   left each card 160 px wide, with the title wrapping and the frame tiny. The
   delete is one round 🗑 in the corner rather than a full-width red button. */
function mediaCard(v, badge, delCode) {
  return `<div class="card media-card">
    <div class="mc-top"><div class="mc-t">${esc(v.title)}</div>${delCode ? iconBtn('trash', 'Delete', delCode, 'plain danger') : ''}</div>
    <div>${pillHtml(badge, v.group_name ? 'muted' : 'ok')}</div>
    ${v.description ? `<div class="mc-d">${esc(v.description)}</div>` : ''}
    ${videoEmbed(v)}</div>`;
}
window.staffCourseRound = (r) => { window._staffCourseRound = r; go('courses'); };
window.delVideoStaff = (id) => confirmDel('Delete this item?', async () => { await DEL('/api/videos/' + id); go('courses'); });

/* ---- Round detail: students / groups / payments / videos / attendance / quizzes ---- */
PAGES.round = async (c) => {
  const id = window._roundId;
  if (!id) return go('courses');
  const canSeeMoney = canApp('academy', 'edit'); // course money: academy edit and up (not view)
  const canManage = canSeeMoney; // add/edit students, groups, payments
  const [rounds, groups, students, videos, quizzes, sheet, attendance] = await Promise.all([
    GET('/api/rounds'), GET('/api/groups'), GET('/api/users?round_id=' + id), GET('/api/videos'),
    GET('/api/quizzes'), canSeeMoney ? GET('/api/finance/sheet') : Promise.resolve({ rows: [] }), GET('/api/attendance?round_id=' + id),
  ]);
  const round = rounds.find((r) => r.id === id) || { name: 'Round' };
  window._rounds = rounds;
  window._students = { users: students, rounds, groups };  // enable viewStudent / editStudent
  window._fin = { users: students };                       // enable addPaymentFor
  const gList = groups.filter((g) => g.round_id === id);
  const vList = videos.filter((v) => v.round_id === id);
  const qList = quizzes.filter((q) => q.round_id === id);
  const finRows = sheet.rows.filter((r) => r.round_id === id);
  const gcnt = (gid) => students.filter((u) => u.group_id === gid).length;
  const isAdmin = state.user.role === 'admin';
  let tab = window._roundTab || 'students';
  if (tab === 'pay' && !canSeeMoney) tab = 'students'; // no Payments tab for staff
  let inner = '';
  if (tab === 'students') {
    const payMap = {}; finRows.forEach((r) => { payMap[r.id] = r; });
    // One money status a student, read from the sheet the round already has
    // (so only for those who may see course money): paid, partial, owed — or
    // overpaid, more than the fee, which is a figure to check, not good news.
    const payStatus = (uid) => {
      const r = payMap[uid];
      if (!r || !r.total_fee) return null;
      if (r.over > 0) return 'overpaid';
      if (r.remaining <= 0) return 'paid';
      return r.paid > 0 ? 'partial' : 'owed';
    };
    const isExc = (k) => k === 'partial' || k === 'owed' || k === 'overpaid';
    // An online round is taken from anywhere, so the filter offers whatever the
    // round actually holds — governorates for a room in Cairo, countries for a
    // round of students who have never been in it.
    const govs = [...new Set(students.map((s) => whereFrom(s)).filter(Boolean))].sort();
    const gf = window._roundGov || 'all';
    // 'unpaid' was the old name of the Owed chip; a saved choice still works
    let pf = canSeeMoney ? (window._roundPay || 'all') : 'all';
    if (pf === 'unpaid') pf = 'owed';
    let list = students.slice();
    if (gf !== 'all') list = list.filter((s) => whereFrom(s) === gf);
    // what the strip above the list counts: the students of this place, any status
    const ct = { paid: 0, partial: 0, owed: 0, overpaid: 0 };
    let toCollect = 0;
    if (canSeeMoney) {
      list.forEach((s) => {
        const k = payStatus(s.id);
        if (k) ct[k] += 1;
        if (k === 'partial' || k === 'owed') toCollect += payMap[s.id].remaining || 0;
      });
    }
    const excN = ct.partial + ct.owed + ct.overpaid;
    if (pf !== 'all') list = list.filter((s) => payStatus(s.id) === pf);
    if (window._roundSortGov) list.sort((a, b) => (whereFrom(a) || 'zzzz').localeCompare(whereFrom(b) || 'zzzz') || a.name.localeCompare(b.name));
    // the students who need something — still owe, or paid too much — come
    // first (kept in their own order), unless the list is sorted by place
    else if (canSeeMoney) list = list.filter((s) => isExc(payStatus(s.id))).concat(list.filter((s) => !isExc(payStatus(s.id))));
    const excOnly = canSeeMoney && pf === 'all' && excN > 0 && !!window._roundExc;
    if (excOnly) list = list.filter((s) => isExc(payStatus(s.id)));
    // "28 paid · 1 partial · 2 overpaid — 5,000 EGP to collect": the whole
    // list in one line, and when something needs doing the line is a button
    // that shows only those students (and again shows all)
    let strip = '';
    if (canSeeMoney && pf === 'all' && (ct.paid + excN) > 0) {
      const bits = [`${ct.paid} paid`];
      if (ct.partial) bits.push(`${ct.partial} partial`);
      if (ct.owed) bits.push(`${ct.owed} owed`);
      if (ct.overpaid) bits.push(`${ct.overpaid} overpaid`);
      const main = toCollect ? `<b>${money0(toCollect)}</b> to collect`
        : ct.overpaid ? `<b>${ct.overpaid}</b> paid more than the fee` : 'Everyone has paid';
      const body = `<span class="ss-l"><span class="ss-t">${bits.map((x, i) => `<span class="nw">${esc(x)}${i < bits.length - 1 ? ' ·' : ''}</span>`).join(' ')}</span><span class="ss-v">${main}</span></span>`;
      strip = excN
        ? `<button type="button" class="sum-strip has" aria-pressed="${excOnly}" onclick="toggleRoundExc()">${body}<span class="ss-go">${excOnly ? 'Show all' : 'Show only these'}</span></button>`
        : `<div class="sum-strip">${body}</div>`;
    }
    const payChips = [['all', 'All'], ['paid', 'Paid'], ['partial', 'Partial'], ['owed', 'Owed'], ...(ct.overpaid || pf === 'overpaid' ? [['overpaid', 'Overpaid']] : [])];
    inner = `${canManage ? '<button class="btn list-add" onclick="editStudent()">＋ Add student</button>' : ''}
      ${/* One row of filters: the place picker drawn as a chip, Sort by place
           beside it, then the payment chips. They were three uneven rows — a
           full-size box, a lone chip, then the chips. */ ''}
      <div class="list-tools"><span class="t-label">${list.length} ${excOnly ? 'to see to' : 'registered'}</span></div>
      <div class="filters round-filters">
        <select class="lt-sel chip-sel${gf !== 'all' ? ' has' : ''}" aria-label="Where from" onchange="setRoundGov(this.value)">
          <option value="all">Everywhere</option>${govs.map((g) => `<option value="${esc(g)}" ${gf === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
        <button type="button" class="chip${window._roundSortGov ? ' active' : ''}" aria-pressed="${!!window._roundSortGov}" onclick="toggleGovSort()">Sort by place</button>
        ${canSeeMoney ? payChips.map(([k, l]) => `<button type="button" class="chip${k === pf ? ' active' : ''}" aria-pressed="${k === pf}" onclick="setRoundPay(${jsq(k)})">${esc(l)}</button>`).join('') : ''}</div>
      ${strip}
      ${searchBox({ placeholder: 'Search student by name', value: window._roundSearch || '', oninput: "window._roundSearch=this.value; liveSearch(this.value,'#roundStudentsList')" })}
      <div class="card list" id="roundStudentsList">${list.length ? list.map((u) => {
        const k = canSeeMoney ? payStatus(u.id) : null;
        const pr = payMap[u.id];
        // The right-hand side says only what needs saying: what is left (amber),
        // or Overpaid (red). A paid student says nothing — "✓ Paid" on 28 rows
        // hid the one who was not — and one with no fee set says so. The line
        // under the name keeps the place and the phone, and no "no phone".
        const amount = !canSeeMoney ? ''
          : k === 'overpaid' ? statusPill('money', 'overpaid', '+' + num0(pr.over))
            : k === 'partial' || k === 'owed' ? money(pr.remaining)
              : k === 'paid' ? '' : 'No fee';
        return listRow({
          icon: initials(u.name), onclick: `viewStudent(${Number(u.id)})`, attrs: `data-name="${esc((u.name || '').toLowerCase())}"`,
          title: u.name,
          sub: [k === 'partial' || k === 'owed' ? statusPill('money', k) : '', whereFrom(u) ? esc(whereFrom(u)) : '', u.phone ? esc(u.phone) : ''].filter(Boolean).join(' · '),
          amount,
          amountCls: k === 'partial' || k === 'owed' ? 'warn' : (!k && canSeeMoney ? 'muted' : ''),
          amountSub: k === 'partial' || k === 'owed' ? 'left' : '' });
      }).join('') : empty(pf !== 'all' ? 'No students match this filter' : 'No students in this round', 'graduation-cap', { sm: true })}</div>`;
  } else if (tab === 'groups') {
    inner = `${canManage ? `<button class="btn list-add" onclick="addGroup(${id})">＋ Group</button>` : ''}
      <div class="card list">${gList.length ? gList.map((g) => listRow({ icon: 'users', title: g.name, onclick: `openGroup(${Number(g.id)})`,
        sub: [g.day ? dayEn(g.day) : '', g.time_slot ? esc(g.time_slot) : '', `${gcnt(g.id)}/${g.capacity || '∞'}`].filter(Boolean).join(' · '),
        actions: canManage ? [{ label: 'Delete group', icon: 'trash', danger: true, onclick: `delGroup(${Number(g.id)})` }] : null })).join('') : empty('No groups yet', 'users', { sm: true })}</div>`;
  } else if (tab === 'pay') {
    const tot = finRows.reduce((a, r) => { a.fee += r.total_fee; a.paid += r.paid; a.rem += r.remaining; return a; }, { fee: 0, paid: 0, rem: 0 });
    // Paid counts every pound that came in, so money paid over a fee makes it
    // more than the Total; the line under the figures says by how much.
    const over = finRows.filter((r) => r.over > 0);
    const overSum = over.reduce((a, r) => a + r.over, 0);
    // overpaid first (a figure to check), then those who still owe, then the paid
    const rank = (r) => (r.over > 0 ? 0 : r.remaining > 0 ? 1 : 2);
    const rows = finRows.slice().sort((a, b) => rank(a) - rank(b));
    // A paid student shows a quiet "✓ Paid" and no "＋ Pay" — not "0 EGP
    // remaining" in green with a button to pay more. What is left is amber;
    // only an overpayment is red.
    const payRow = (r) => listRow({ icon: initials(r.name), title: r.name,
      sub: `Paid ${money(r.paid)}`,
      amount: r.over > 0 ? statusPill('money', 'overpaid', '+' + num0(r.over))
        : r.remaining > 0 ? money(r.remaining) : r.total_fee ? '✓ Paid' : 'No fee',
      amountCls: r.over > 0 ? '' : r.remaining > 0 ? 'warn' : 'muted',
      amountSub: r.over <= 0 && r.remaining > 0 ? 'left' : '',
      // how much of her fee is in. An overpayment fills the bar and no more —
      // the figure beside it is already saying "+2,000 overpaid".
      bar: r.total_fee ? { done: r.paid, total: r.total_fee,
        label: `${moneyText(r.paid)} of ${moneyText(r.total_fee)} paid` } : null,
      end: r.over > 0 || (r.total_fee && r.remaining <= 0) ? ''
        : `<button class="btn sm ghost" onclick="addPaymentFor(${Number(r.id)})">＋ Pay</button>` });
    inner = kpis([['Total', money0(tot.fee)], ['Paid', money0(tot.paid), 'ok'], ['Remaining', money0(tot.rem), tot.rem ? 'warn' : 'ok']]) +
      (overSum ? `<div class="hint list-note">Paid includes ${money0(overSum)} paid over the fee by ${over.length} student${over.length === 1 ? '' : 's'}.</div>` : '') +
      `<div class="card list">${rows.length ? rows.map(payRow).join('') : empty('No students yet', 'graduation-cap', { sm: true })}</div>`;
  } else if (tab === 'videos') {
    inner = `<button class="btn list-add" onclick="addVideo('${round.kind || 'onsite'}',${id})">＋ Add video</button>
      ${vList.length ? `<div class="media-list">${vList.map((v) => mediaCard(v, v.group_name ? v.group_name : 'Whole round', `delVideo(${Number(v.id)})`)).join('')}</div>`
      : empty('No videos yet', 'play')}`;
  } else if (tab === 'att') {
    inner = `<p class="hint page-intro">Students check themselves in/out from their own account.</p>
      <div class="card"><div class="tbl-wrap"><table><thead><tr><th>Student</th><th>Day</th><th>In</th><th>Out</th></tr></thead>
      <tbody>${attendance.length ? attendance.map((a) => `<tr><td>${esc(a.user_name)}</td><td>${fmtDay(a.date)}</td><td>${esc(a.check_in || '—')}</td><td>${esc(a.check_out || '—')}</td></tr>`).join('') : `<tr><td colspan="4">${empty('No attendance yet', 'clock', { sm: true })}</td></tr>`}</tbody></table></div></div>`;
  } else {
    inner = `${canSeeMoney ? `<button class="btn list-add" onclick="newQuiz(${id})">＋ New quiz</button>` : ''}
      ${qList.length ? `<div class="card list">${qList.map((q) => listRow({ icon: 'file-text',
        titleHtml: `${esc(q.title)} ${pillHtml(q.ref_code, 'muted')}`, sub: `${q.questions_count} questions · ${q.duration_min} min`,
        end: canSeeMoney ? `<button class="btn sm sec" onclick="quizResults(${Number(q.id)},${jsq(q.title)})">Results</button>` : '',
        actions: canSeeMoney ? [{ label: 'Delete quiz', icon: 'trash', danger: true, onclick: `delQuiz(${Number(q.id)})` }] : null })).join('')}</div>`
      : empty('No quizzes yet', 'file-text')}`;
  }
  c.innerHTML = title(round.name, '') +
    `<p class="hint page-intro">${round.kind === 'online' ? 'Online Course' : 'In‑person'}${round.start_date ? ' · Starts ' + fmtDay(round.start_date) : ''}</p>
    ${tabsBar([['students', 'Students', 'graduation-cap'], ['groups', 'Groups', 'users'], ...(canSeeMoney ? [['pay', 'Payments', 'credit-card']] : []), ['videos', 'Videos', 'play'], ['att', 'Attendance', 'clock'], ['quiz', 'Quizzes', 'file-text']], tab, 'roundTab')}` + inner;
  if (window._roundSearch) liveSearch(window._roundSearch, '#roundStudentsList');
};
window.roundTab = (t) => { window._roundTab = t; window._roundSearch = ''; go('round'); };
window.setRoundGov = (v) => { window._roundGov = v; go('round'); };
window.setRoundPay = (v) => { window._roundPay = v; go('round'); };
/* the strip over a round's students: only those who still owe or paid too much, or all */
window.toggleRoundExc = () => { window._roundExc = !window._roundExc; go('round'); };
window.toggleGovSort = () => { window._roundSortGov = !window._roundSortGov; go('round'); };
/* A dress photo row is one of three things: a picture, an uploaded clip, or a
   link to a video living on Instagram, YouTube or TikTok. Each of those three
   offers an /embed address that plays inside an iframe, so the video plays in
   the app rather than throwing the studio out into another app. Anything else
   falls back to a button that opens it. */
function embedSrc(raw) {
  const u = String(raw || '');
  const yt = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const ig = u.match(/instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/);
  if (ig) return `https://www.instagram.com/${ig[1] === 'reels' ? 'reel' : ig[1]}/${ig[2]}/embed`;
  const tt = u.match(/tiktok\.com\/.*\/video\/(\d+)/);
  if (tt) return `https://www.tiktok.com/embed/v2/${tt[1]}`;
  return null;
}
window.isVideoFile = (f) => /\.(mp4|mov|webm)$/i.test(String(f || ''));
/* Instagram's embed is a post card, not a 16:9 frame — it needs the taller box. */
function linkedVideo(url, opts = {}) {
  const src = embedSrc(url);
  if (!src) return `<a class="btn sec sm" href="${esc(url)}" target="_blank" rel="noopener">${ic('play-tri', 16, 'ic-lead')}Open the video</a>`;
  const pad = /instagram\.com/.test(src) ? '125%' : '56.25%';
  return `<div class="media-frame${pad === '125%' ? ' tall' : ''}">
    <iframe src="${esc(src)}"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture" allowfullscreen
      referrerpolicy="strict-origin-when-cross-origin" title="${esc(opts.title || 'Video')}"></iframe></div>`;
}
window.linkedVideo = linkedVideo;

function videoEmbed(v) {
  if (v.file) {
    if (/\.(png|jpe?g|webp|gif)$/i.test(v.file)) return `<img class="media-img" src="${esc(mediaUrl(v.file))}" onclick="lightbox(${jsq(mediaUrl(v.file))})" alt="" loading="lazy"/>
      <a class="btn sec sm media-dl" href="${esc(mediaUrl(v.file))}" download>${ic('download', 16, 'ic-lead')}Download</a>`;
    return `<video class="media-img" controls src="${esc(mediaUrl(v.file))}"></video>
      <a class="btn sec sm media-dl" href="${esc(mediaUrl(v.file))}" download>${ic('download', 16, 'ic-lead')}Download</a>`;
  }
  if (v.url) {
    const yt = v.url.match(/(?:youtu\.be\/|v=)([\w-]{11})/);
    if (yt) return `<div class="media-frame"><iframe src="https://www.youtube.com/embed/${yt[1]}" allowfullscreen></iframe></div>`;
    return `<a class="btn sec sm media-dl" href="${esc(v.url)}" target="_blank">${ic('play-tri', 16, 'ic-lead')}Open video</a>`;
  }
  return '';
}
window.addVideo = async (kind, presetRound) => {
  const [rounds, groups] = await Promise.all([
    window._rounds ? Promise.resolve(window._rounds) : GET('/api/rounds'),
    GET('/api/groups'),
  ]);
  window._vidGroups = groups;
  const grpOpts = [{ value: '', label: 'Whole round (all groups)' },
    ...groups.filter((g) => !presetRound || g.round_id === Number(presetRound)).map((g) => ({ value: g.id, label: g.name }))];
  formModal('New video / photo', [
    { name: 'title', label: 'Title', required: true },
    { name: 'kind', label: 'Course type', type: 'select', value: kind === 'onsite' ? 'onsite' : 'online', options: [{ value: 'online', label: 'Online Course' }, { value: 'onsite', label: 'In‑person' }] },
    { name: 'round_id', label: 'Round', type: 'select', value: presetRound || '', options: [{ value: '', label: 'All rounds' }, ...rounds.map((r) => ({ value: r.id, label: r.name }))] },
    { name: 'group_id', label: 'Group (optional)', type: 'select', options: grpOpts },
    { name: 'position', label: 'Lesson number', type: 'number', placeholder: 'Leave blank to put it last',
      hint: 'The order she watches them in — 1, 2, 3…' },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'url', label: 'Link (YouTube or any URL)', placeholder: 'https://...' },
    { name: 'file', label: 'Upload a video', type: 'file', accept: 'video/*' },
    { name: 'photo', label: 'Or upload a photo (HD)', type: 'file', accept: 'image/*' },
  ], async (d) => {
    if (d.photo) { d.file = d.photo; } // a photo, if given, is the media file
    delete d.photo;
    if (d.group_id) { const g = (window._vidGroups || []).find((x) => x.id === Number(d.group_id)); if (g) d.round_id = g.round_id; } // group implies its round
    await POST('/api/videos', d); toast('Uploaded'); go(state.page);
  });
};
window.delVideo = (id) => confirmDel('Delete video?', async () => { await DEL('/api/videos/' + id); go('courses'); });

/* ============ CLASSROOM — tasks, quizzes and notes in one screen ============
   The three used to be three lines in the menu and three screens. They are the
   same work seen three ways, so they are now one screen with three tabs. The
   pages below are unchanged apart from their heading: when one is drawn inside
   this screen the screen carries the title, so the page leaves it out. */
function groupPage(key) {
  return async (c) => {
    const g = GROUPS[key];
    const tabs = groupTabs(key);
    if (!g || !tabs.length) { c.innerHTML = empty('Nothing here for you', (g && g.icon) || 'inbox'); return; }
    // The app's own head (its name, large) when the shell provides one;
    // otherwise the plain title the screen always had.
    const hasHead = typeof window.appHead === 'function';
    const head = () => { if (hasHead) { try { return window.appHead(key); } catch (e) {} } return title(g.title, g.icon); };
    // one tab is not a choice — show that page as itself. Without the app head it
    // carries its own heading as before; with it, the app head stands in for it,
    // so there is still a way back to the apps.
    if (tabs.length === 1 && !hasHead) return PAGES[tabs[0][0]](c);
    let tab = state.groupTab[key];
    if (!tabs.some(([k]) => k === tab)) tab = tabs[0][0];
    state.groupTab[key] = tab;
    c.innerHTML = head() +
      (tabs.length > 1 ? `<div class="dtabs grp-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === tab}" class="dtab${k === tab ? ' on' : ''}" onclick="groupTab(${jsq(key)},${jsq(k)})">${esc(l)}</button>`).join('')}</div>` : '') +
      `<div id="grpBody" class="grp-body"><div class="spinner"></div></div>`;
    const body = c.querySelector('#grpBody');
    window._inGroup = key;
    try { await PAGES[tab](body); } finally { window._inGroup = null; }
    lazyImgs('#grpBody'); watchVideos(body);
  };
}
/* Picking a tab goes through go() like any other link — it is the same page it
   always was, so the back button and the saved route keep working. */
window.groupTab = (key, k) => { state.groupTab[key] = k; go(k); };

/* The heading belongs to whoever is showing the page: on its own it carries it,
   inside a merged screen the screen above it already has. */
function pageHead(t, ic) { return window._inGroup ? '' : title(t, ic || ''); }
/* The '‹ Back' row a detail page used to draw above its title. The arrow at the
   left of the top bar does exactly the same (goBack), so it was a second back
   control on the same screen; one is enough. Kept as a name so the pages that
   call it need no change. */
function backRow() { return ''; }

/* A page drawn from inside another (a tab, an old link) checks the same right
   the menu does, and says so kindly when it is missing. */
function noRight(c, page) {
  if (pageAllowed(page)) return false;
  noAccessPage(c);
  return true;
}

PAGES.academy = groupPage('academy');
PAGES.me = groupPage('me');
PAGES.classroom = groupPage('classroom');
/* Spending was split into Finance and Purchases. An old link to it opens
   whichever of the two this person has, drawn in place (no second visit, so the
   back button does not bounce straight back here). */
PAGES.spending = async (c) => {
  // the apps that took its tabs over, found by what they hold (Finance first)
  const holds = (k, pages) => (GROUPS[k].tabs || []).some(([p]) => pages.includes(p));
  const keys = Object.keys(GROUPS).filter((k) => k !== 'spending');
  const pick = [...keys.filter((k) => holds(k, ['expsum', 'expenses', 'finance_overview'])),
    ...keys.filter((k) => holds(k, ['purchases', 'vendors']))]
    .find((k) => typeof PAGES[k] === 'function' && groupTabs(k).length);
  return pick ? PAGES[pick](c) : groupPage('spending')(c);
};

/* A row of the months that actually have something in them, newest first.
   An empty <input type="month"> reads as a broken field — "-------- ----" —
   and these are the only months there is anything to look at anyway. */
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/* The name of the day a date fell on. Read at noon UTC so the day cannot slip
   to the one before it on a phone set behind us. */
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function weekdayOf(d) {
  const s = String(d || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const t = new Date(s + 'T12:00:00Z');
  return isNaN(t) ? '' : (DAY_SHORT[t.getUTCDay()] || '');
}
function monthLabel(m) {
  const [y, mo] = String(m).split('-');
  return `${MONTH_SHORT[Number(mo) - 1] || mo} ${y}`;
}
/* "Oct" for this year and "Oct 2025" for another. "Oct 26" read as the 26th
   of October, not as 2026; the year is only written when it is needed. */
function monthShort(m) {
  const [y, mo] = String(m).split('-');
  const name = MONTH_SHORT[Number(mo) - 1] || mo;
  return String(y) === String(today()).slice(0, 4) ? name : `${name} ${y}`;
}
function monthChips(dates, current, fn) {
  const months = [...new Set(dates.filter(Boolean).map((d) => String(d).slice(0, 7)))].sort().reverse();
  if (months.length < 2) return '';
  return chipsBar([['', 'All'], ...months.map((m) => [m, monthShort(m)])], current || '', fn);
}

/* ============ HOMEWORK / TASKS ============ */
PAGES.homework = async (c) => {
  if (!canApp('classroom', 'view')) return PAGES.homework_trainee(c);
  const canSend = canApp('classroom', 'edit');
  // deleting a task takes every student's handed-in work with it, so the
  // server asks Full; a manager's Edit sends tasks but does not see the bin
  const canDel = canApp('classroom', 'full');
  const [hw, rounds, groups] = await Promise.all([GET('/api/homeworks'), GET('/api/rounds'), GET('/api/groups')]);
  const rMap = Object.fromEntries(rounds.map((r) => [r.id, r.name]));
  const gMap = Object.fromEntries(groups.map((g) => [g.id, g.name]));
  window._rounds = rounds; window._hwGroups = groups;
  c.innerHTML = pageHead('Tasks (Patterns)') +
    `${canSend ? '<button class="btn list-add" onclick="addHomework()">＋ Send task</button>' : ''}
    ${hw.length ? hw.map((h) => {
      const done = h.submitted_count || 0, all = h.expected_count || 0;
      const pct = all ? Math.round((done / all) * 100) : 0;
      return `<div class="card">
      ${listRow({ icon: 'pen', title: h.title, cls: 'lr-flush',
        sub: `${h.mode === 'online' ? 'Online' : 'Studio'} · ${h.round_id ? esc(rMap[h.round_id] || '') : 'All rounds'}${h.group_id ? ' · ' + esc(gMap[h.group_id] || '') : ''}${h.due_date ? ' · due ' + fmtDay(h.due_date) : ''}`,
        end: canDel ? iconBtn('trash', 'Delete task', `delHomework(${Number(h.id)})`, 'plain danger') : '' })}
      <div class="prog" onclick="viewSubs(${h.id})">
        <div class="prog-top"><span class="prog-n">${done} of ${all}</span><span class="prog-l">handed in</span></div>
        <div class="prog-bar"><span style="width:${pct}%"></span></div>
      </div>
      ${h.measurements ? `<div class="hint">Measurements: ${esc(h.measurements)}</div>` : ''}
      ${h.instructions ? `<div class="hint">${esc(h.instructions)}</div>` : ''}
      <button class="btn sec card-act" onclick="viewSubs(${h.id})">See who handed in</button>
    </div>`;
    }).join('') : empty('No tasks yet', 'pen')}`;
  // arriving from a "handed in" notification opens that task straight away
  const jump = window._openTaskAfter; window._openTaskAfter = null;
  if (jump && hw.some((h) => h.id === jump)) viewSubs(jump);
};
window.addHomework = async () => {
  const [rounds, groups] = await Promise.all([
    window._rounds ? Promise.resolve(window._rounds) : GET('/api/rounds'), GET('/api/groups'),
  ]);
  window._hwGroups = groups;
  modal(`<h3>New task</h3>
    <label>Title</label>
    <input id="hTitle" placeholder="Basic bodice pattern" />
    <label>Round</label>
    <select id="hRound" onchange="hwFillGroups()">
      <option value="">All rounds</option>
      ${rounds.map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}
    </select>
    <label>Group</label>
    <select id="hGroup" onchange="hwWho()"><option value="">Every group in the round</option></select>
    <span class="hint" id="hWho">Everyone will get it</span>
    <label>How is it taught?</label>
    <select id="hMode">
      <option value="onsite">In the studio (onsite)</option>
      <option value="online">Online</option>
    </select>
    <label>Measurements sent</label>
    <textarea id="hMeas" placeholder="Bust 90 / Waist 70 / Length 160 ..."></textarea>
    <label>Instructions</label>
    <textarea id="hInstr"></textarea>
    <label>Due date</label>
    <input id="hDue" type="date" />
    ${sheetFoot('<button class="btn sec" onclick="closeModal()">Cancel</button><button class="btn" id="hSend" onclick="sendHomework()">Send task</button>')}`);
  hwFillGroups();
};
/* the group list only ever shows the groups inside the chosen round */
window.hwFillGroups = () => {
  const rid = $('#hRound').value;
  const list = (window._hwGroups || []).filter((g) => !rid || String(g.round_id) === String(rid));
  const sel = $('#hGroup');
  sel.innerHTML = `<option value="">${rid ? 'Every group in this round' : 'Every group'}</option>` +
    list.map((g) => `<option value="${g.id}">${esc(g.name)}${g.day ? ' · ' + dayEn(g.day) : ''}${g.time_slot ? ' · ' + esc(g.time_slot) : ''}</option>`).join('');
  sel.disabled = !list.length;
  hwWho();
};
window.hwWho = async () => {
  const hint = $('#hWho'); if (!hint) return;
  const rid = $('#hRound').value, gid = $('#hGroup').value;
  const users = window._hwStudents || (window._hwStudents = await GET('/api/users?role=trainee'));
  // same rule as the server: a chosen group decides on its own, otherwise the round does
  const n = users.filter((u) => (gid ? String(u.group_id) === String(gid)
    : (!rid || String(u.round_id) === String(rid)))).length;
  hint.textContent = `${n} student${n === 1 ? '' : 's'} will get this task`;
};
window.sendHomework = async () => {
  const title = $('#hTitle').value.trim();
  if (!title) return toast('Give the task a title');
  const btn = $('#hSend'); btn.disabled = true; btn.textContent = 'Sending…';
  try {
    await POST('/api/homeworks', {
      title, round_id: $('#hRound').value || null, group_id: $('#hGroup').value || null,
      mode: $('#hMode').value, measurements: $('#hMeas').value, instructions: $('#hInstr').value,
      due_date: $('#hDue').value || null,
    });
    closeModal(); toast('Sent ✓'); go('classroom');
  } catch (e) { btn.disabled = false; btn.textContent = 'Send task'; toast(e.message); }
};
window.delHomework = (id) => confirmDel('Delete task?', async () => { await DEL('/api/homeworks/' + id); go('classroom'); });
/* Who handed a task in — a screen, not a pop-up */
window.viewSubs = (id) => { window._taskId = id; go('task'); };

PAGES.task = async (c) => {
  const id = window._taskId;
  if (!id) return go('classroom');
  const [r, groups] = await Promise.all([GET(`/api/homeworks/${id}/submissions`), GET('/api/groups')]);
  window._hwGroups = groups;
  const canGrade = canApp('classroom', 'edit');
  const pct = r.expected ? Math.round((r.submitted.length / r.expected) * 100) : 0;
  const gName = r.homework.group_id ? (groups.find((g) => g.id === r.homework.group_id) || {}).name : null;
  const tab = window._taskTab === 'waiting' ? 'waiting' : 'done';

  c.innerHTML = '<div class="home-lux">' +
    `<div class="task-head">
      <div class="th-name">${esc(r.homework.title)}</div>
      <div class="th-sub">${r.homework.mode === 'online' ? 'Online' : 'In the studio'}${gName ? ' · ' + esc(gName) : ''}${r.homework.due_date ? ' · due ' + fmtDay(r.homework.due_date) : ''}</div>
      ${r.homework.measurements ? `<div class="th-note">Measurements: ${esc(r.homework.measurements)}</div>` : ''}
      ${r.homework.instructions ? `<div class="th-note">${esc(r.homework.instructions)}</div>` : ''}
      <div class="prog" style="margin:14px 0 0">
        <div class="prog-top"><span class="prog-n">${r.submitted.length} of ${r.expected}</span><span class="prog-l">handed in · ${pct}%</span></div>
        <div class="prog-bar"><span style="width:${pct}%"></span></div>
      </div>
    </div>
    ${tabsBar([['done', `Handed in (${r.submitted.length})`, 'check'], ['waiting', `Still waiting (${r.pending.length})`, 'clock']], tab, 'taskTab')}
    <div class="card list">
    ${tab === 'done'
      ? (r.submitted.length ? r.submitted.map((s) => `<div class="sub-row done">
          <div class="st-row">
            <span class="av">${esc(initials(s.user_name))}</span>
            <span class="st-txt"><span class="nm">${esc(s.user_name)}</span>
              <span class="st-grp">${esc(s.group_name || 'No group')}</span>
              <span class="st-when">${fmtDay(s.submitted_at)} · ${s.images.length} photo${s.images.length === 1 ? '' : 's'}${s.grade ? ' · ' + esc(s.grade) : ''}</span></span>
            ${canGrade ? `<button class="btn sm ghost" onclick="gradeSub(${Number(s.id)},${jsq(s.grade || '')})">Grade</button>` : '<span class="st-tick">✓</span>'}
          </div>
          ${s.images.length ? `<div class="scan-strip">${s.images.map((im) => `
            <img class="scan-thumb" src="${esc(mediaUrl(im.image))}" onclick="lightbox(${jsq(mediaUrl(im.image))},${jsq(s.user_name)})" alt=""/>`).join('')}</div>` : ''}
          ${s.note ? `<div class="hint">“${esc(s.note)}”</div>` : ''}
        </div>`).join('') : empty('Nobody has handed in yet', 'inbox', { sm: true }))
      : (r.pending.length ? r.pending.map((u) => `<div class="st-row waiting">
          <span class="av">${esc(initials(u.name))}</span>
          <span class="st-txt"><span class="nm">${esc(u.name)}</span>
            <span class="st-grp">${esc(u.group_name || 'No group')}</span></span>
          <span class="st-dot"></span>
        </div>`).join('') : empty('Everyone has handed in', 'check', { sm: true }))}
    </div></div>`;
};
window.taskTab = (t) => { window._taskTab = t; go('task'); };

window.gradeSub = (id, cur) => formModal('Grade submission', [
  { name: 'grade', label: 'Grade', value: cur },
  { name: 'feedback', label: 'Feedback', type: 'textarea' },
], async (d) => { await PUT('/api/submissions/' + id, d); toast('Saved'); closeModal(); go(state.page === 'task' ? 'task' : 'classroom'); });

/* ============ QUIZZES ============ */
PAGES.quizzes = async (c) => {
  if (!canApp('classroom', 'view')) return PAGES.quizzes_trainee(c);
  const [quizzes, rounds] = await Promise.all([GET('/api/quizzes'), GET('/api/rounds')]);
  const rMap = Object.fromEntries(rounds.map((r) => [r.id, r.name]));
  window._rounds = rounds;
  c.innerHTML = pageHead('Quizzes') +
    `<button class="btn list-add" onclick="newQuiz()">＋ New quiz</button>
    ${quizzes.length ? `<div class="card list">${quizzes.map((q) => listRow({ icon: 'file-text',
      titleHtml: `${esc(q.title)} ${pillHtml(q.ref_code, 'muted')}`,
      sub: `${q.questions_count} questions · ${q.duration_min} min · ${q.round_id ? esc(rMap[q.round_id] || '') : 'All'} · ${pillHtml(q.active ? 'Active' : 'Off', q.active ? 'ok' : 'muted')}`,
      end: `<button class="btn sm sec" onclick="quizResults(${Number(q.id)},${jsq(q.title)})">Results</button>`,
      actions: [{ label: 'Delete quiz', icon: 'trash', danger: true, onclick: `delQuiz(${Number(q.id)})` }] })).join('')}</div>` : empty('No quizzes yet', 'file-text')}`;
};
window.delQuiz = (id) => confirmDel('Delete quiz?', async () => { await DEL('/api/quizzes/' + id); go('classroom'); });
window.quizResults = async (id, tt) => {
  const rows = await GET(`/api/quizzes/${id}/results`);
  // a row each rather than a table: four short columns scrolled sideways in a
  // sheet, and the name slid away from its score
  modal(`<h3>Results: ${esc(tt)}</h3>${rows.length ? `<div class="card flat list">${rows.map((r, i) => listRow({
    icon: String(i + 1), title: r.user_name, sub: fmtDay(r.submitted_at), amount: esc(`${r.score}/${r.total}`) })).join('')}</div>`
    : empty('No attempts yet', 'file-text', { sm: true })}`);
};
let _qDraft = [];
window.newQuiz = async () => {
  const rounds = window._rounds || await GET('/api/rounds');
  _qDraft = [];
  modal(`<h3>New quiz</h3>
    <label>Title *</label><input id="qTitle" />
    <label>Round</label><select id="qRound"><option value="">All</option>${rounds.map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select>
    <label>Duration (minutes)</label><input id="qDur" type="number" inputmode="numeric" value="15" />
    <label>Reference code (optional)</label><input id="qRef" placeholder="auto-generated" />
    <div class="divider"></div>
    <div class="sec-title">Questions</div>
    <div id="qList"></div>
    <button class="btn ghost sm" onclick="addQ()">＋ Question</button>
    <div class="err hidden" id="qErr"></div>
    ${sheetFoot('<button class="btn sec" onclick="closeModal()">Cancel</button><button class="btn" onclick="saveQuiz()">Save quiz</button>')}`);
  addQ();
};
window.addQ = () => {
  const i = _qDraft.length; _qDraft.push({ text: '', options: ['', '', '', ''], correct_index: 0 });
  // the "correct" tick comes first and the answer takes the rest of the line,
  // so the field is not squeezed beside its label on a phone
  $('#qList').insertAdjacentHTML('beforeend', `<div class="card flat q-card" id="q_${i}">
    <label>Question ${i + 1}</label><input oninput="_qDraft[${i}].text=this.value" />
    ${[0, 1, 2, 3].map((o) => `<div class="q-ans">
      <label class="q-tick"><input type="radio" name="correct_${i}" ${o === 0 ? 'checked' : ''} onchange="_qDraft[${i}].correct_index=${o}" aria-label="Answer ${o + 1} is the correct one" title="The correct answer"/></label>
      <input placeholder="Answer ${o + 1}" oninput="_qDraft[${i}].options[${o}]=this.value" />
    </div>`).join('')}<div class="hint">Tick the correct answer.</div></div>`);
};
window.saveQuiz = async () => {
  const t = $('#qTitle').value.trim();
  if (!t) { const e = $('#qErr'); e.textContent = 'Enter a title'; e.classList.remove('hidden'); return; }
  const qs = _qDraft.filter((q) => q.text.trim());
  try {
    await POST('/api/quizzes', { title: t, round_id: $('#qRound').value || null, duration_min: Number($('#qDur').value) || 15, ref_code: $('#qRef').value || null, questions: qs });
    closeModal(); toast('Saved'); go('classroom');
  } catch (e) { const x = $('#qErr'); x.textContent = e.message; x.classList.remove('hidden'); }
};

/* ============ NOTES ============ */
PAGES.notes = async (c) => {
  if (!canApp('classroom', 'view')) return PAGES.notes_trainee(c);
  const [notes, rounds, users] = await Promise.all([GET('/api/notes'), GET('/api/rounds'), GET('/api/users?role=trainee')]);
  window._noteRef = { rounds, users };
  const rMap = Object.fromEntries(rounds.map((r) => [r.id, r.name]));
  const uMap = Object.fromEntries(users.map((u) => [u.id, u.name]));
  c.innerHTML = pageHead('Notes & Instructions') +
    `<button class="btn list-add" onclick="addNote()">＋ Send note</button>
    ${notes.length ? notes.map((n) => `<div class="card">
      ${listRow({ icon: 'pin', title: n.title, cls: 'lr-flush',
        sub: `${n.scope === 'all' ? 'All students' : n.scope === 'round' ? esc(rMap[n.round_id] || 'Round') : esc(uMap[n.user_id] || 'Student')} · ${fmtDay(n.created_at)}`,
        end: iconBtn('trash', 'Delete note', `delNote(${Number(n.id)})`, 'plain danger') })}
      ${n.body ? `<div class="card-body">${esc(n.body)}</div>` : ''}</div>`).join('') : empty('No notes yet', 'pin')}`;
};
window.addNote = () => {
  const { rounds, users } = window._noteRef;
  formModal('Note / instructions', [
    { name: 'title', label: 'Title', required: true },
    { name: 'body', label: 'Text', type: 'textarea', rows: 4 },
    { name: 'scope', label: 'Send to', type: 'select', options: [{ value: 'all', label: 'All students' }, { value: 'round', label: 'A specific round' }, { value: 'user', label: 'A specific student' }] },
    { name: 'round_id', label: 'Round (if round)', type: 'select', options: [{ value: '', label: '—' }, ...rounds.map((r) => ({ value: r.id, label: r.name }))] },
    { name: 'user_id', label: 'Student (if specific)', type: 'select', options: [{ value: '', label: '—' }, ...users.map((u) => ({ value: u.id, label: u.name }))] },
  ], async (d) => { await POST('/api/notes', d); toast('Sent'); go('classroom'); });
};
window.delNote = (id) => confirmDel('Delete note?', async () => { await DEL('/api/notes/' + id); go('classroom'); });

/* ============ ABOUT (edit) ============ */
PAGES.about = async (c) => {
  const a = await GET('/api/about');
  if (!canApp('feed', 'approve')) return PAGES.about_view(c, a); // the server takes Approve to change About (access.js)
  c.innerHTML = pageHead('About the Academy', '') + `<div class="card">
    ${a.image ? `<div class="ph-frame" style="margin-bottom:10px;${frameStyle(frameVars(a))}">
      <i style="background-image:url('${esc(mediaUrl(a.image))}')" onclick="lightbox(${jsq(mediaUrl(a.image))})"></i></div>` : ''}
    <label>Title</label><input id="abT" value="${esc(a.title || '')}" />
    <label>Description</label><textarea id="abB" style="min-height:140px">${esc(a.body || '')}</textarea>
    <div class="row card-act"><button class="btn ghost" onclick="abPic()">${ic('camera', 16, 'ic-lead')}Cover image</button>
    ${a.image ? `<button class="btn ghost" onclick="frameAbout()">${ic('maximize', 16, 'ic-lead')}Frame it</button>` : ''}
    <button class="btn" onclick="saveAbout()">Save</button></div>
    <span class="hint" id="abH"></span></div>`;
  window._abImg = null;
};
window.abPic = () => pickImage((b) => { window._abImg = b; $('#abH').textContent = 'Image selected ✓'; });
window.saveAbout = async () => { await PUT('/api/about', { title: $('#abT').value, body: $('#abB').value, image: window._abImg }); toast('Saved'); go('about'); };

/* ===== The studio photo and how it sits in its frame =====
   The file is never cut. We only remember a focal point, a zoom and the shape
   of the frame, so the framing can be redone at any time. */
window.frameVars = (a) => {
  const p = String((a && a.img_pos) || '50 50').split(/\s+/);
  const x = Number(p[0]); const y = Number(p[1]);
  return {
    x: isFinite(x) ? x : 50,
    y: isFinite(y) ? y : 50,
    z: Math.min(3, Math.max(1, Number((a && a.img_zoom) || 1) || 1)),
    shape: (a && a.img_shape) || '16/10',
  };
};
function frameStyle(f) {
  return `--ar:${f.shape};--pos:${f.x}% ${f.y}%;--z:${f.z}`;
}
function shPhoto(a, admin) {
  const f = frameVars(a), url = esc(mediaUrl(a.image));
  return `<div class="sh-photo" style="${frameStyle(f)}">
    <i style="background-image:url('${url}')" onclick="lightbox('${url}')"></i>
    ${admin ? `<button class="sh-frame" onclick="event.stopPropagation();frameAbout()">Frame photo</button>` : ''}
  </div>`;
}
window.shPhoto = shPhoto;

const FRAME_SHAPES = [['16/10', 'Wide'], ['3/2', 'Classic'], ['1/1', 'Square'], ['4/5', 'Portrait']];

window.frameAbout = async () => {
  const a = await GET('/api/about');
  if (!a.image) { toast('Add a photo first'); return; }
  const f = frameVars(a), url = esc(mediaUrl(a.image));
  modal(`<h3>Frame the photo</h3>
    <div class="hint modal-intro">Drag the photo to choose what shows. Nothing is cut from the original.</div>
    <div class="sh-photo fr-stage" id="frStage" style="${frameStyle(f)}">
      <i id="frImg" style="background-image:url('${url}')"></i>
      <div class="fr-grid"></div>
    </div>
    <label class="fr-lab">Zoom</label>
    <input id="frZoom" type="range" min="1" max="3" step="0.01" value="${f.z}" />
    <label>Shape of the frame</label>
    <div class="filters wrap" id="frShapes">
      ${FRAME_SHAPES.map(([v, l]) => `<button type="button" class="chip ${v === f.shape ? 'active' : ''}" data-sh="${v}">${l}</button>`).join('')}
    </div>
    ${sheetFoot(`<button class="btn sec" onclick="frameReset()">Centre it again</button>
      <button class="btn" onclick="frameSave()">Save the framing</button>`)}`);

  const st = window._fr = { ...f };
  const stage = document.getElementById('frStage');
  const apply = () => { stage.setAttribute('style', frameStyle(st)); };
  window._frApply = apply;

  let drag = null;
  const at = (e) => ({ x: e.clientX, y: e.clientY });
  stage.addEventListener('pointerdown', (e) => {
    drag = at(e); stage.setPointerCapture(e.pointerId); stage.classList.add('fr-hold');
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = at(e), r = stage.getBoundingClientRect();
    // Dragging down should bring the top of the photo into view.
    st.x = Math.min(100, Math.max(0, st.x - ((p.x - drag.x) / r.width) * 100 / st.z));
    st.y = Math.min(100, Math.max(0, st.y - ((p.y - drag.y) / r.height) * 100 / st.z));
    drag = p; apply(); e.preventDefault();
  });
  const drop = () => { drag = null; stage.classList.remove('fr-hold'); };
  stage.addEventListener('pointerup', drop);
  stage.addEventListener('pointercancel', drop);

  document.getElementById('frZoom').oninput = (e) => { st.z = Number(e.target.value); apply(); };
  document.getElementById('frShapes').onclick = (e) => {
    const chip = e.target.closest('.chip'); if (!chip) return;
    st.shape = chip.dataset.sh; apply();
    [...chip.parentNode.children].forEach((n) => n.classList.toggle('active', n === chip));
  };
};
window.frameReset = () => {
  const st = window._fr; if (!st) return;
  st.x = 50; st.y = 50; st.z = 1;
  document.getElementById('frZoom').value = 1;
  window._frApply();
};
window.frameSave = async () => {
  const st = window._fr;
  await PUT('/api/about/frame', { x: st.x, y: st.y, zoom: st.z, shape: st.shape });
  closeModal(); toast('Framing saved'); go(state.page || 'dalia');
};

/* ============ DALIA POSTS ============ */
PAGES.dalia = async (c) => {
  const [posts, about] = await Promise.all([GET('/api/dalia'), GET('/api/about')]);
  window._daliaPosts = posts;
  const admin = canApp('feed', 'approve'); // may post and edit the feed: Approve, as the server checks (a manager's Edit only reads)
  const of = (sec) => posts.filter((p) => (p.section || 'studio') === sec);

  const houses = [
    { key: 'all', icon: 'sparkles', name: 'All', full: 'Everything from the studio',
      c1: 'var(--primary)', c2: 'var(--accent)', glow: 'var(--primary-rgb)', blurb: 'The atelier, the academy and the studio' },
    { key: 'couture', icon: 'dress', name: 'Couture', full: 'Daliessa Couture',
      c1: 'var(--accent-ink)', c2: 'var(--gold-light)', glow: 'var(--accent-ink-rgb)', blurb: 'Gowns, fittings and the work coming out of the atelier' },
    { key: 'academy', icon: 'graduation-cap', name: 'Academy', full: 'Dalia Bassel Academy',
      c1: 'var(--primary-deep)', c2: 'var(--primary-mid)', glow: 'var(--primary-deep-rgb)', blurb: 'Rounds, patterns and the students’ work' },
    { key: 'studio', icon: 'megaphone', name: 'News', full: 'Studio news',
      c1: 'var(--teal)', c2: 'var(--teal-soft)', glow: 'var(--teal-rgb)', blurb: 'Openings, hours and announcements' },
  ];
  const pick = houses.some((h) => h.key === window._daliaHouse) ? window._daliaHouse : 'all';
  window._daliaHouse = pick;
  const h = houses.find((x) => x.key === pick);
  const list = pick === 'all' ? posts : of(pick);
  const countOf = (k) => k === 'all' ? posts.length : of(k).length;

  c.innerHTML = '<div class="home-lux">' +
    `<div class="studio-head">
      ${about.image ? shPhoto(about, admin) : ''}
      <div class="sh-body">
        <div class="sh-eyebrow">The Studio</div>
        <div class="sh-name">Dalia Bassel</div>
        <div class="sh-kind">Haute Couture · Cairo</div>
        <div class="sh-intro">${esc(about.body || 'Where fabric becomes feeling. Hand-crafted couture and a design academy — dressing you for the moments you will never forget.')}</div>
        <div class="sh-pills">
          <span class="sh-pill">${ic('dress', 16, 'ic-lead')}Couture atelier</span>
          <span class="sh-pill">${ic('graduation-cap', 16, 'ic-lead')}Design academy</span>
        </div>
        ${admin ? `<button class="btn sm sec card-act" onclick="go('about')">Edit this introduction</button>` : ''}
      </div>
    </div>
    ${admin ? '<button class="btn list-add" onclick="addDalia()">＋ New post</button>' : ''}
    ${/* The sections are filters, so they look like the filter chips (outlined,
         the chosen one dark), not like four stat tiles in capitals under the
         tab strip — a third look for one more row of choices. */ ''}
    <div class="filters dalia-chips">
      ${houses.map((x) => {
        const n = countOf(x.key);
        return `<button type="button" class="chip${x.key === pick ? ' active' : ''}"
          onclick="daliaHouse('${x.key}')" aria-pressed="${x.key === pick}">
          ${ic(x.icon, 15, 'ic-lead')}${x.name} <span class="ct">${n}</span>
        </button>`;
      }).join('')}
    </div>
    <div class="cat-head">
      <div class="ch-name">${esc(h.full)}</div>
      <div class="ch-sub">${esc(h.blurb)}</div>
    </div>
    ${list.length ? list.map((p) => renderDaliaPost(p, admin)).join('')
      : empty('Nothing here yet', 'newspaper', admin
        ? (pick === 'all' ? 'Start with ＋ New post.' : 'Add a post and pick this section.')
        : 'Check back soon.')}
    ${reachBlock(pick)}
    </div>`;
};

/* The way in matches whichever house you are reading */
function reachBlock(pick) {
  const studio = canApp('messages', 'view'); // reads the studio's inbox
  if (studio) return `<div class="reach">
      <div class="reach-h">Customer service</div>
      <div class="reach-s">Everything clients, students and visitors have written to the studio.</div>
      <button class="btn card-act" onclick="go('chats')">Open the inbox</button>
    </div>`;
  const dress = `<button class="reach-btn dress" onclick="askStudio('dress')">
      <span class="rb-ic">${ic('dress')}</span><span class="rb-t">Book an appointment</span><span class="rb-h">A consultation or a fitting</span></button>`;
  const course = `<button class="reach-btn course" onclick="askStudio('course')">
      <span class="rb-ic">${ic('graduation-cap')}</span><span class="rb-t">Book a course</span><span class="rb-h">Pick a round and hold your place</span></button>`;
  const only = { couture: dress, academy: course };
  const heads = {
    couture: ['Book your appointment', 'Tell us about the occasion and when suits you — we confirm your consultation.'],
    academy: ['Book your place', 'Pick the round that suits you and we hold a place for you.'],
  };
  const [h, sub] = heads[pick] || ['Talk to the studio', 'Tell us what you need and we answer you inside the app.'];
  return `<div class="reach">
    <div class="reach-h">${esc(h)}</div>
    <div class="reach-s">${esc(sub)}</div>
    <div class="reach-btns">${only[pick] || (dress + course)}</div>
    <button class="btn sec card-act" onclick="go('help')">All my conversations</button>
  </div>`;
}
window.daliaHouse = (k) => { window._daliaHouse = k; go('dalia'); };

function renderDaliaPost(p, admin) {
  const tpl = p.template || 'below';
  const media = p.media || [];
  const img = p.image ? esc(mediaUrl(p.image)) : '';
  const cap = jsq(p.title || ''); // a quoted, attribute-safe string for lightbox()
  const imgTag = media.length ? gallery(media) : '';
  const heads = `${p.title ? `<div class="ttl">${esc(p.title)}</div>` : ''}${p.subtitle ? `<div class="sub2">${esc(p.subtitle)}</div>` : ''}`;
  const txt = p.body ? `<div class="txt">${esc(p.body)}</div>` : '';
  let tbl = ''; try { const t = p.table_data && JSON.parse(p.table_data); if (t && t.rows) tbl = renderMiniTable(t); } catch (e) {}
  const date = `<div class="date">${fmtDay(p.created_at)}</div>`;
  // one ••• for the post's own actions; Delete sits last in it, in red, and still asks
  const del = admin ? `<div class="post-acts">${iconBtn('•••', 'Post actions', `daliaMenu(${Number(p.id)})`, 'plain')}</div>` : '';
  if (tpl === 'hero') {
    const single = media.length === 1 && media[0].kind === 'image';
    const cover = single ? esc(mediaUrl(media[0].file)) : '';
    return `<div class="feed-post fp-hero">${single
      // the brand gradient lies under the photo: if the photo cannot load, the
      // title sits on the gradient instead of on an empty pale-pink block
      ? `<div class="hero-img" style="background-image:url('${cover}'),var(--grad)" onclick="lightbox(${jsq(mediaUrl(media[0].file))},${cap})"><div class="hero-ov">${heads}</div></div>`
      : `${imgTag}<div class="body">${heads}</div>`}<div class="body">${date}${txt}${tbl}${del}</div></div>`;
  }
  if (tpl === 'text') {
    return `<div class="feed-post fp-text"><div class="body">${date}${heads}${txt}${tbl}${del}</div></div>`;
  }
  if (tpl === 'side' && media.length === 1 && media[0].kind === 'image') {
    return `<div class="feed-post fp-side"><img class="ph" src="${esc(mediaUrl(media[0].file))}" alt="" onclick="lightbox(${jsq(mediaUrl(media[0].file))},${cap})" onerror="this.remove()"/><div class="body">${date}${heads}${txt}${tbl}${del}</div></div>`;
  }
  if (tpl === 'side') {
    return `<div class="feed-post">${imgTag}<div class="body">${date}${heads}${txt}${tbl}${del}</div></div>`;
  }
  return `<div class="feed-post fp-below">${imgTag}<div class="body">${date}${heads}${txt}${tbl}${del}</div></div>`;
}
function renderMiniTable(t) {
  return `<div class="tbl-wrap mini-tbl"><table><thead><tr>${(t.cols || []).map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${(t.rows || []).map((r) => `<tr>${r.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
window.daliaMenu = (id) => actionSheet([
  { label: 'Edit / add photo', icon: 'pen', onclick: `editDalia(${Number(id)})` },
  { label: 'Delete post', icon: 'trash', danger: true, onclick: `delDalia(${Number(id)})` },
], { title: 'This post' });
window.addDalia = () => daliaForm(null);
window.editDalia = (id) => daliaForm((window._daliaPosts || []).find((x) => x.id === id) || null);
function daliaForm(p) {
  p = p || {};
  window._dImg = p.image || null; window._dEditId = p.id || null;
  const tpls = [['below', 'Image on top · text below'], ['side', 'Image beside text'], ['hero', 'Big image · title on it'], ['text', 'Text only (info block)']];
  const prev = p.image ? (String(p.image).startsWith('data:') ? p.image : esc(mediaUrl(p.image))) : '';
  const secs = [['couture', 'Daliessa Couture'], ['academy', 'Dalia Bassel Academy'], ['studio', 'Studio news']];
  modal(`<h3>${p.id ? 'Edit post' : 'New post'}</h3>
    <label>Where does it belong?</label>
    <select id="dSec">${secs.map(([k, l]) => `<option value="${k}" ${(p.section || 'studio') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <label>Template</label>
    <select id="dTpl">${tpls.map(([k, l]) => `<option value="${k}" ${(p.template || 'below') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <label>Title</label><input id="dT" value="${esc(p.title || '')}" placeholder="Heading" />
    <label>Subtitle</label><input id="dSub" value="${esc(p.subtitle || '')}" placeholder="Second heading (optional)" />
    <label>Text / description</label><textarea id="dB" placeholder="Write about the dress, the collection, or Dalia...">${esc(p.body || '')}</textarea>
    <label>Photos & video</label>
    <p class="hint">Add as many as you like — people swipe through them. Videos keep their full quality and play in place.</p>
    <button class="btn ghost sm" onclick="dAddMedia()">＋ Add photos or video</button>
    <div class="up-bar hidden" id="dUp"><span id="dUpFill"></span></div>
    <div id="dMedia" class="scan-grid"></div>
    ${sheetFoot(`<button class="btn sec" onclick="closeModal()">Cancel</button><button class="btn" id="dSave" onclick="saveDalia()">${p.id ? 'Save' : 'Publish'}</button>`)}`);
  window._dOld = p.media || [];
  window._dNew = [];
  dPaintMedia();
}
function dPaintMedia() {
  const g = $('#dMedia'); if (!g) return;
  const cell = (src, kind, del, tag) => `<div class="scan-cell">
      ${kind === 'video'
        ? `<video src="${src}" muted playsinline preload="metadata"></video><span class="scan-play">${ic('play-tri')}</span>`
        : `<img src="${src}" alt=""/>`}
      <button class="scan-del" onclick="${del}" aria-label="Remove">✕</button>
      <span class="scan-tag${tag === 'new' ? ' new' : ''}">${tag}</span></div>`;
  const old = (window._dOld || []).filter((m) => m.id).map((m) => {
    const c = cell(m.kind === 'video' && m.poster ? esc(mediaUrl(m.poster)) : esc(mediaUrl(m.file)),
      m.kind === 'video' && m.poster ? 'image' : m.kind, `dDelOld(${m.id})`, m.kind === 'video' ? 'video' : 'live');
    // a video can be given a cover of your choosing
    return m.kind === 'video'
      ? c.replace('</div>', `<button class="scan-cover" onclick="setPoster(${m.id})">Cover</button></div>`)
      : c;
  }).join('');
  const fresh = (window._dNew || []).map((m, i) =>
    cell(esc(mediaUrl(m.file)), m.kind, `dDelNew(${i})`, 'new')).join('');
  g.innerHTML = (old + fresh) || empty('No photos yet', 'camera', { sm: true });
}
window.dAddMedia = () => {
  const bar = $('#dUp'), fill = $('#dUpFill');
  pickMedia((m) => { window._dNew.push(m); if (bar) bar.classList.add('hidden'); dPaintMedia(); },
    (pct) => { if (bar && fill) { bar.classList.remove('hidden'); fill.style.width = Math.round(pct * 100) + '%'; } });
};
window.dDelNew = (i) => { window._dNew.splice(i, 1); dPaintMedia(); };
window.setPoster = (mediaId) => pickImage(async (b64) => {
  await PUT('/api/dalia-media/' + mediaId, { poster: b64 });
  toast('Cover set ✓');
  const post = (window._daliaPosts || []).find((x) => (x.media || []).some((m) => m.id === mediaId));
  if (post) { const m = post.media.find((x) => x.id === mediaId); if (m) m.poster = null; }
  window._daliaPosts = await GET('/api/dalia');
  const p2 = (window._daliaPosts || []).find((x) => (x.media || []).some((m) => m.id === mediaId));
  window._dOld = p2 ? p2.media : window._dOld;
  dPaintMedia();
});
window.dDelOld = (id) => confirmDel('Remove this from the post?', async () => {
  await DEL('/api/dalia-media/' + id);
  window._dOld = window._dOld.filter((m) => m.id !== id);
  dPaintMedia(); toast('Removed');
});
window.saveDalia = async () => {
  const btn = $('#dSave'); if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  const body = { template: $('#dTpl').value, section: $('#dSec').value, title: $('#dT').value,
    subtitle: $('#dSub').value, body: $('#dB').value, media: window._dNew || [] };
  try {
    if (window._dEditId) await PUT('/api/dalia/' + window._dEditId, body);
    else await POST('/api/dalia', body);
    closeModal(); toast('Saved'); go('dalia');
  } catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Save'; } toast(e.message); }
};
window.delDalia = (id) => confirmDel('Delete post?', async () => { await DEL('/api/dalia/' + id); go('dalia'); });

/* ============ DRESSES ============ */
/* A dress for someone not told whose it is: its number, the one they search by
   ("Gown No. 16"), never the maker's name, which reads like the bride's. */
const gownNo = (id) => 'Gown No. ' + Number(id);
/* A dress with no photo, or one that will not load: her initials in serif on
   the page colour with a thin hanger, never the old dress emoji. Initials only
   for those who may know her name; everyone else gets the hanger alone.
   Arabic letters join when written side by side, so an Arabic name gives one. */
function dressInitials(name) {
  const w = String(name || '').replace(/\s*-\s*$/, '').trim().split(/\s+/).filter((x) => /^\p{L}/u.test(x));
  if (!w.length) return '';
  if (/^[\u0600-\u06FF]/.test(w[0])) return w[0][0];
  return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
}
function noPhotoTile(name) {
  const i = dressInitials(name);
  return `<span class="dr-ini" aria-hidden="true">${i ? `<b>${esc(i)}</b>` : ''}${ic('hanger', 20)}</span>`;
}
/* Every dress picture is a 4:5 portrait framed on the face: a photo's own
   framing (set with Adjust preview) wins, else the top fifth stays in view. */
const coverPos = (d) => d.cover_pos || '50% 20%';
PAGES.dresses = async (c) => {
  if (!canApp('dresses', 'view')) return PAGES.mydresses(c); // own only: her own dresses
  // rights, not role, as the server checks: the dress desk takes Dresses Edit and the
  // clients flag (a booking carries a client's name)
  const canEdit = canApp('dresses', 'edit') && seesClientsUI(); // else browse + read-only detail
  const isStaff = !seesClientsUI(); // sees the garment, never whose it is
  // the people lists only fill the pickers; someone without Academy or HR view may
  // not read them, and that must not take the whole Dresses page down
  const [dresses, customers, allUsers] = await Promise.all([GET('/api/dresses'),
    GET('/api/users?role=customer').catch(() => []), GET('/api/users').catch(() => [])]);
  const staff = allUsers.filter((u) => u.role === 'staff' || u.role === 'manager');
  window._dressRef = { customers, staff };
  window._dresses = dresses;
  const stEn = { open: 'New', in_progress: 'In progress', delivered: 'Delivered' };
  const f = window._dressF || { status: 'all', month: '', assigned: false };
  let list = dresses.slice();
  if (f.status !== 'all') list = list.filter((d) => d.status === f.status);
  if (f.assigned) list = list.filter((d) => d.assigned_to);
  if (f.month) list = list.filter((d) => (d.delivery_date || '').slice(0, 7) === f.month);
  // sort: soonest UPCOMING delivery first, then past (most recent first), no-date last
  const tday = today();
  list.sort((a, b) => {
    const A = a.delivery_date || '', B = b.delivery_date || '';
    if (!A && !B) return 0; if (!A) return 1; if (!B) return -1;
    const au = A >= tday, bu = B >= tday;
    if (au && bu) return A < B ? -1 : 1;
    if (au) return -1; if (bu) return 1;
    return A > B ? -1 : 1;
  });
  const statuses = [['all', 'All'], ['open', 'New'], ['in_progress', 'In progress'], ['delivered', 'Delivered']];
  // One dress per row (the owner's choice): the photo, whose it is, where it
  // stands and what is still owed, all readable at a glance — two photo cards
  // to a row left the labels at 7–8 px. The whole row opens the dress.
  const seeMoney = seesMoneyUI();
  // said once above the list, not repeated inside every dress
  const noMat = seeMoney ? list.filter((d) => d.price > 0 && !d.material_cost).length : 0;
  const dressRow = (d) => {
    // the initials tile sits under the photo, so a photo not loaded yet (or
    // missing) shows her initials rather than an empty square
    const pic = `<span class="lr-pic lr-fb dr-pic">${noPhotoTile(isStaff ? '' : d.customer_name)}${d.cover_image
      ? `<img src="${esc(mediaUrl(d.cover_image))}" style="object-position:${esc(coverPos(d))}" alt="" loading="lazy" decoding="async" onerror="this.remove()"/>` : ''}</span>`;
    const st = d.status || 'open';
    const when = d.delivery_date ? (st === 'delivered' ? fmtDay(d.delivery_date) : 'due ' + fmtDay(d.delivery_date)) : '';
    const who = d.assignee_name ? esc(d.assignee_name) : '<span class="warn-t">Unassigned</span>';
    const left = d.remaining || 0;
    return listRow({
      avatar: pic, cls: 'big', onclick: `openDress(${Number(d.id)})`,
      // staff find a dress by its number, written either way
      attrs: `data-name="${esc(isStaff ? `${gownNo(d.id).toLowerCase()} dress #${Number(d.id)}` : (d.customer_name || '').toLowerCase())}"`,
      titleHtml: `${isStaff ? gownNo(d.id) : esc(d.customer_name || '—')}${d.unread ? ' ' + pillHtml(`${d.unread} new`, 'bad') : ''}`,
      sub: [pillHtml(stEn[st] || st, DRESS_PILL[st] || 'muted'), when, who].filter(Boolean).join(' · '),
      amount: !seeMoney ? '' : d.price ? money(d.price) : '<span class="muted">—</span>',
      amountSub: !seeMoney ? '' : !d.price ? 'no price yet'
        : left ? `<span class="warn">${num0(left)} left</span>` : '<span class="ok">paid</span>',
      // how much of this dress is paid for. Not for staff, who are not shown money.
      bar: seeMoney && d.price ? { done: Math.max(0, (d.price || 0) - left), total: d.price,
        label: `${moneyText(Math.max(0, (d.price || 0) - left))} of ${moneyText(d.price)} paid` } : null,
    });
  };
  c.innerHTML = pageHead('Dresses', 'dress') +
    dressTotals(list) +
    `${canEdit ? '<button class="btn list-add" onclick="addDress()">＋ Register a dress</button>' : ''}
    <div class="filters">${statuses.map(([k, l]) => `<button type="button" class="chip${f.status === k && !f.assigned ? ' active' : ''}" onclick="dressFilter('status','${k}')">${l}</button>`).join('')}
      <button type="button" class="chip${f.assigned ? ' active' : ''}" aria-pressed="${!!f.assigned}" onclick="dressFilter('assigned','x')">${ic('user', 16, 'ic-lead')}Assigned</button>
      ${monthBox({ chip: true, value: f.month, onchange: "dressFilter('month',this.value)", label: 'Delivery month' })}
      ${f.month ? `<button type="button" class="chip" onclick="dressFilter('month','')">✕ Clear month</button>` : ''}</div>
    ${searchBox({ placeholder: isStaff ? 'Search by dress number' : 'Search by client name', value: window._dressSearch || '', oninput: "window._dressSearch=this.value; liveSearch(this.value,'#dressList')" })}
    <div class="list-head"><span class="t-label">${list.length} dress${list.length === 1 ? '' : 'es'}</span></div>
    ${noMat ? `<div class="hint list-note">${ic('alert', 16, 'ic-lead')}${noMat} dress${noMat === 1 ? ' has' : 'es have'} no materials put against ${noMat === 1 ? 'it' : 'them'} yet</div>` : ''}
    ${list.length ? `<div class="card list" id="dressList">${list.map(dressRow).join('')}</div>` : `<div id="dressList">${empty('No dresses match this filter', 'dress')}</div>`}`;
  if (window._dressSearch) liveSearch(window._dressSearch, '#dressList');
  if (window._openDressAfter) { const oid = window._openDressAfter; window._openDressAfter = null; if (dresses.some((x) => x.id === oid)) setTimeout(() => openDress(oid), 30); }
};
/* The whole filtered list added up: what it is worth, what came in, what the
   fabric cost and what is left over. Follows the filters, so a month chosen
   above is the month these totals are for. Admin only — nobody else has prices. */
function dressTotals(list) {
  if (!seesMoneyUI() || !list.length) return '';
  const val = list.reduce((a, x) => a + (x.price || 0), 0);
  const paid = list.reduce((a, x) => a + (x.paid || 0), 0);
  const rem = list.reduce((a, x) => a + (x.remaining || 0), 0);
  // a balance given up on is neither collected nor still owed, so without this
  // line the three figures do not add up to the price agreed
  const given = dressRows(list).reduce((a, x) => a + x.forgiven, 0);
  // Three tiles: what the dresses in view are worth, what came in, what is
  // still to come. The profit is its own tab (Profit), one tap away — the old
  // note sending him to Home for it was no longer true.
  return kpis([['Value', money0(val)], ['Collected', money0(paid), 'ok'], [rem ? 'To collect' : 'Settled', money0(rem), rem ? 'warn' : 'ok']])
    + `${given ? `<div class="hint list-note">${money0(given)} given up on</div>` : ''}`
    // only for whoever may open Profit (it asks the dress book at Approve as
    // well as the money); a link that ends on "no access" is no way in
    + (pageAllowed('sales') ? `<div class="link-row" role="button" tabindex="0" onclick="go('sales')">${ic('line-chart', 16, 'ic-lead')}Profit, dress by dress <span class="lr-chev" aria-hidden="true">›</span></div>` : '');
}
/* the status of a dress as the one pill: new is grey, in progress amber, delivered green */
const DRESS_PILL = { open: 'muted', in_progress: 'warn', delivered: 'ok' };

/* ============ DRESS PROFIT ============
   Every dress: what it sold for, what its fabric cost, what it left. One screen
   that answers "which dresses actually made money" — which the dashboard, built
   on the money that moved in a month, can never answer on its own, because a
   dress is paid for over months and its fabric is bought in a lump. */
/* THE THREE SCREENS, each answering one question and no more.

   Sales       — what every dress sold for, what was spent on it, what it left.
   Collections — what every dress sold for, what has come in, what is still due.
   The totals   — sales, spending, profit, on the Home card.

   One screen that tried to answer all three at once is what made this hard to
   read, so none of them is allowed to drift into another's job. */

/* a dress, with everything either screen needs worked out once */
/* 8 Oct, not 2026-10-08. A delivery date beside two money figures should not be
   the longest thing on the line. */
/* 100,000 — no currency. The figure beside it on the line above already says
   EGP, and repeating it three times a row is what pushed the date off the end. */
// Whole pounds, as every total is: these are sums (paid, spent, cost, labour),
// and "43,347.53" beside "100,000" was piastres nobody reads on a summary.
const num0 = (n) => Math.round(Number(n || 0)).toLocaleString('en-US', { maximumFractionDigits: 0 });
function shortDate(d) {
  const s = String(d || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  return `${Number(s.slice(8, 10))} ${MONTH_SHORT[Number(s.slice(5, 7)) - 1] || ''}`;
}
function dressRows(dresses) {
  return dresses.filter((d) => d.price > 0).map((d) => {
    const price = d.price || 0, spent = d.material_cost || 0;
    const paid = d.paid || 0;
    // written off: the balance is never coming, so it sold for what came in and
    // owes nothing more. The price she agreed is kept, and what was given up
    // with it, because a debt let go is a loss and should be visible as one.
    const off = !!d.written_off;
    const sold = off ? paid : price;
    const forgiven = off ? Math.max(0, price - paid) : 0;
    // `spent`/`profit` stay materials-only: Home takes the studio costs off as a
    // whole (wages included), so the full dress cost there would count twice.
    // The Profit screen reads `cost`/`net` — materials, other costs and hours.
    const other = d.other_cost || 0, labour = d.labour_cost || 0;
    const cost = d.total_cost != null ? d.total_cost : spent + other + labour;
    return { ...d, price, spent, paid, off, sold, forgiven,
      profit: sold - spent, due: off ? 0 : Math.max(0, price - paid),
      pct: sold ? (sold - spent) / sold : 0,
      other, labour, cost, net: sold - cost, netPct: sold ? (sold - cost) / sold : 0 };
  });
}
/* the three figures at the top of either screen */
// the shared three tiles (kpis), totals in whole pounds; a note, if given, is
// said once under them
function threeTotals(cells) {
  const notes = cells.filter((x) => x[3]).map(([k, , , note]) => `${esc(k)}: ${esc(note)}`);
  return kpis(cells.map(([k, v, cls]) => [k, money0(v), cls || ''])) + (notes.length ? `<div class="hint list-note">${notes.join(' · ')}</div>` : '');
}
/* what is missing is said, never quietly counted as nothing */
function missingNote(dresses, kind) {
  const noPrice = dresses.filter((d) => !d.price).length;
  const noMat = dresses.filter((d) => d.price > 0 && !d.material_cost).length;
  const bits = [];
  if (kind === 'sales' && noMat) bits.push(`<div>${ic('alert', 16, 'ic-lead')}<b>${noMat} dress${noMat === 1 ? '' : 'es'}</b> ${noMat === 1 ? 'has' : 'have'} nothing spent against ${noMat === 1 ? 'it' : 'them'} yet, so ${noMat === 1 ? 'its' : 'their'} profit here is the whole price. Put the invoices on ${noMat === 1 ? 'it' : 'them'} under Purchases.</div>`);
  if (noPrice) bits.push(`<div>${ic('dress', 16, 'ic-lead')}<b>${noPrice} dress${noPrice === 1 ? '' : 'es'}</b> ${noPrice === 1 ? 'has' : 'have'} no price yet, so ${noPrice === 1 ? 'it is' : 'they are'} left out.</div>`);
  return bits.length ? `<div class="card dp-note">${bits.join('')}</div>` : '';
}

/* ============ 1. SALES ============
   What each dress sold for, what was spent on it, what it left. */
/* ============ THE DRESSES BEING MADE NOW ============
   The delivered ones are finished business. What he wants to check is the work
   in hand: what it is all worth, what has gone into it, what has come in and
   what is still to come. A dress is "in hand" until it is marked delivered. */
const isOpenDress = (d) => (d.status || 'open') !== 'delivered';
PAGES.openwork = async (c) => {
  if (noRight(c, 'openwork')) return;
  const dresses = await GET('/api/dresses');
  window._dresses = dresses;
  const open = dresses.filter(isOpenDress);
  const rows = dressRows(open).sort((a, b) => b.due - a.due || b.price - a.price);
  const price = rows.reduce((a, x) => a + x.price, 0);
  const spent = rows.reduce((a, x) => a + x.spent, 0);
  const paid = rows.reduce((a, x) => a + x.paid, 0);
  const due = rows.reduce((a, x) => a + x.due, 0);
  const noPrice = open.filter((d) => !d.price).length;
  c.innerHTML = backRow() +
    pageHead('Being made now', 'dress') +
    `<p class="hint page-intro">The dresses still in the atelier — new and in progress. Delivered ones are left out.</p>
     <div class="fee-list">
       ${feeRow(`Their price · ${rows.length} dress${rows.length === 1 ? '' : 'es'}`, price, 'ink', false, '', true)}
       ${feeRow('Spent on them so far', spent, 'cost', false, '', true)}
       ${feeRow('Collected', paid, 'ok', false, 'cash', true)}
       ${feeRow('Still to come', due, due ? 'warn' : 'ok', true, '', true)}
     </div>
     ${noPrice ? `<div class="card dp-note"><div>${ic('dress', 16, 'ic-lead')}<b>${noPrice} dress${noPrice === 1 ? '' : 'es'}</b> in the atelier ${noPrice === 1 ? 'has' : 'have'} no price yet, so ${noPrice === 1 ? 'it is' : 'they are'} left out of these figures.</div></div>` : ''}
     ${rows.length ? `<div class="card list">${rows.map((d) => listRow({
      // the flag and the date first: at the end of the line they were the first thing cut off
      icon: 'dress', title: d.customer_name || 'Dress #' + d.id, onclick: `openDress(${Number(d.id)})`,
      sub: [(d.status || 'open') === 'open' ? pillHtml('not started', 'warn') : '', d.delivery_date ? 'due ' + fmtDay(d.delivery_date) : '',
        `${num0(d.paid)} of ${num0(d.price)} paid`, `${num0(d.spent)} spent`].filter(Boolean).join(' · '),
      amount: d.due ? money(d.due) : 'paid', amountCls: d.due ? 'warn' : 'ok', amountSub: d.due ? 'still to come' : '',
    })).join('')}</div>` : empty('Nothing in the atelier with a price on it', 'dress')}`;
};
/* (There used to be a second strip here — All dresses / Being made now / Owed
   to us — under the intro of these screens and in the Finance overview card.
   The Dresses app strip above already has those places, so it showed the same
   way round twice, and inside Finance it walked you out into Dresses.) */
/* ============ THE MONEY OWED TO US ============
   Two sides of the same question: a client who has not finished paying for her
   dress, and a student who has not finished paying for her course. Both are
   money promised and not in the bank, so they are counted in one place and
   named one by one. Nobody's overpayment cancels anybody's debt — each is
   counted from zero up. A dress given up on owes nothing: it is a loss, not a
   debt, and it is already written off the sales. */
PAGES.owed = async (c) => {
  if (noRight(c, 'owed')) return;
  const [dresses, sheet] = await Promise.all([GET('/api/dresses'), GET('/api/finance/sheet')]);
  window._dresses = dresses;
  const dressDebts = dressRows(dresses).filter((d) => d.due > 0).map((d) => ({
    kind: 'dress', id: d.id, name: d.customer_name, due: d.due, price: d.price, paid: d.paid,
    when: d.delivery_date, open: isOpenDress(d) }));
  const courseDebts = (sheet.rows || []).filter((r) => r.remaining > 0).map((r) => ({
    kind: 'course', id: r.id, name: r.name, due: r.remaining, price: r.total_fee, paid: r.paid }));
  const all = [...dressDebts, ...courseDebts].sort((a, b) => b.due - a.due);
  const fromDresses = dressDebts.reduce((a, x) => a + x.due, 0);
  const fromCourses = courseDebts.reduce((a, x) => a + x.due, 0);
  const given = dressRows(dresses).filter((d) => d.off).reduce((a, d) => a + d.forgiven, 0);
  c.innerHTML = backRow() +
    pageHead('Owed to us', 'coins') +
    `<p class="hint page-intro">Money promised and not in the bank yet — clients and students both.</p>
     <div class="fee-list">
       ${feeRow(`From dresses · ${dressDebts.length}`, fromDresses, fromDresses ? 'warn' : 'ok', false, '', true)}
       ${feeRow(`From the academy · ${courseDebts.length}`, fromCourses, fromCourses ? 'warn' : 'ok', false, '', true)}
       ${feeRow(`Total owed · ${all.length}`, fromDresses + fromCourses, (fromDresses + fromCourses) ? 'warn' : 'ok', true, '', true)}
     </div>
     ${given ? `<div class="card dp-note"><div>✕ <b>${moneyText(given)}</b> was given up on and is not counted here — it is off the sales as a loss.</div></div>` : ''}
     ${all.length ? `<div class="card list">${all.map((x) => listRow({
      icon: x.kind === 'dress' ? 'dress' : 'graduation-cap', title: x.name,
      onclick: x.kind === 'dress' ? `openDress(${Number(x.id)})` : `openOwedStudent(${Number(x.id)})`,
      sub: (x.kind === 'dress'
        ? [x.open ? '' : pillHtml('delivered', 'ok'), x.when ? fmtDay(x.when) : '']
        : [pillHtml('course', 'muted')]).concat([`${num0(x.paid)} of ${num0(x.price)} paid`]).filter(Boolean).join(' · '),
      amount: money(x.due), amountCls: 'warn', amountSub: 'owed',
    })).join('')}</div>` : empty('Nobody owes anything', 'sparkles', 'Every dress and every course is paid up')}`;
};
/* Her record opens on the students screen, which is where everything about her
   lives; this only says which one to open when it gets there. */
window.openOwedStudent = (id) => { window._openStudent = id; go('students'); };
/* ============ PROFIT, DRESS BY DRESS ============
   What each dress sold for against everything it really cost: the materials
   bought for it, the other costs put on it (beading done outside, the driver,
   cleaning) and the hours the team spent on it, each hour at that person's own
   hourly cost. The year is the year it was delivered, as on Home. */
PAGES.sales = async (c) => {
  if (noRight(c, 'sales')) return;
  const dresses = await GET('/api/dresses');
  window._dresses = dresses;
  const all = dressRows(dresses);
  const years = [...new Set(all.map((d) => String(d.delivery_date || '').slice(0, 4)).filter((y) => /^\d{4}$/.test(y)))].sort().reverse();
  const yr = years.includes(window._dpYear) ? window._dpYear : '';
  const rows = yr ? all.filter((d) => String(d.delivery_date || '').slice(0, 4) === yr) : all;
  const sort = window._dpSort || 'profit';
  rows.sort((a, b) => sort === 'pct' ? b.netPct - a.netPct : sort === 'price' ? b.price - a.price : sort === 'loss' ? a.net - b.net : b.net - a.net);
  const sum = (k) => rows.reduce((a, x) => a + (x[k] || 0), 0);
  const sold = sum('sold'), mat = sum('spent'), other = sum('other'), lab = sum('labour');
  const profit = sold - mat - other - lab;
  const losses = rows.filter((d) => d.net < 0).length;
  const sorts = [['profit', 'Most profit'], ['pct', 'Best %'], ['loss', 'Losses first'], ['price', 'Priciest']];
  c.innerHTML = backRow() +
    pageHead('Profit', 'line-chart') +
    `<p class="hint page-intro">What each dress sold for, less its materials, its other costs and the hours spent on it.</p>
     ${years.length > 1 ? chipsBar([['', 'All years'], ...years.map((y) => [y, y])], yr, 'dpYear') : ''}
     ${dcHero({ label: `${yr ? 'Dresses delivered in ' + yr : 'Every dress'} · ${rows.length}`, profit, sold, mat, other, lab,
       sub: `Sold ${num0(sold)} · materials ${num0(mat)} · other ${num0(other)} · labour ${num0(lab)} ${_cur()}${sold ? ` · margin ${Math.round((profit / sold) * 1000) / 10}%` : ''}${losses ? ` · ${losses} at a loss` : ''}` })}
     ${missingNote(dresses, 'sales')}
     ${chipsBar(sorts, sort, 'dpSort')}
     ${rows.length ? rows.map((d) => {
      const base = Math.max(d.sold, d.cost, 1);
      const w = (v) => Math.max(0, Math.min(100, (v / base) * 100)).toFixed(2);
      const pc = d.sold ? Math.round(d.netPct * 100) : null;
      return `<div class="dp-row" onclick="openDress(${d.id})">
        <div class="dp-top"><span class="dp-nm">${esc(d.customer_name || 'Dress #' + d.id)}</span>
          <span class="dp-v ${d.net >= 0 ? 'ok' : 'bad'}">${money0(d.net)}</span></div>
        <div class="dp-bar" style="display:flex">${dcBarSegs([[d.spent, DC_COL.mat], [d.other, DC_COL.other], [d.labour, DC_COL.lab], [Math.max(0, d.net), DC_COL.profit]], w)}</div>
        <div class="dp-sub">${d.cost ? '' : pillHtml('nothing on it yet', 'warn') + ' '}${d.off ? pillHtml(`${num0(d.forgiven)} given up`, 'bad') + ' ' : ''}<b>${num0(d.sold)}</b> − <b>${num0(d.cost)} ${_cur()}</b>${pc != null ? ` · <b class="${d.net >= 0 ? 'ok' : 'bad'}">${pc >= 0 ? '+' : ''}${pc}%</b>` : ''}</div>
        <div class="dp-sub muted">${ic('spool', 16, 'ic-lead')}${num0(d.spent)} · ${num0(d.other)} · ${num0(d.labour)} ${_cur()}</div>
      </div>`;
    }).join('') : empty(yr ? 'No dress with a price was delivered that year' : 'No dress has a price on it yet', 'line-chart')}
     <p class="hint page-intro">Rent, bills and the other studio costs that are on no dress are in Finance, not here.</p>`;
};
window.dpSort = (k) => { window._dpSort = k; go('sales'); };
window.dpYear = (y) => { window._dpYear = y; go('sales'); };
PAGES.dressprofit = (c) => PAGES.sales(c); // the old name still works

/* ============ A DRESS IS A PROJECT: WHAT IT REALLY COST ============
   Three kinds of cost land on a dress: material lines from Purchases, shares of
   studio costs (beading done outside, the driver…) and logged hours. The shared
   bits below draw the cost bar, offer the dresses a cost can go on, and split a
   cost or a material line over several dresses. */
// the four colours of a cost bar, from the palette (styles.css --c-mat …)
const DC_COL = { mat: 'var(--c-mat)', other: 'var(--c-other)', lab: 'var(--c-lab)', profit: 'var(--c-profit)' };
function dcBarSegs(parts, w) {
  return parts.filter(([v]) => v > 0).map(([v, col]) => `<i style="display:block;height:100%;width:${w(v)}%;background:${col}"></i>`).join('');
}
/* the headline on the Costs tab and the Profit screen: a plain figure block
   whose figure alone is coloured — green for profit, red for a loss */
function dcHero(o) {
  const cost = o.mat + o.other + o.lab;
  const base = Math.max(o.sold, cost, 1);
  const w = (v) => Math.max(0, Math.min(100, (v / base) * 100)).toFixed(2);
  const dot = (col, l) => `<span class="dc-key"><i style="background:${col}"></i>${l}</span>`;
  // the one headline-figure block (fig-hero); money0 writes the minus itself
  return `<div class="fig-hero dc-hero">
    <div class="t-label">${esc(o.label)}</div>
    <div class="t-fig ${o.profit < 0 ? 'bad' : 'ok'}">${money0(o.profit)} ${o.word === false ? '' : `<span class="dc-word">${o.profit < 0 ? 'loss' : 'profit'}</span>`}</div>
    <div class="fh-s">${o.sub}</div>
    <div class="dc-bar">${dcBarSegs([[o.mat, DC_COL.mat], [o.other, DC_COL.other], [o.lab, DC_COL.lab], [Math.max(0, o.profit), DC_COL.profit]], w)}</div>
    <div class="dc-keys">${dot(DC_COL.mat, 'Materials')}${dot(DC_COL.other, 'Other')}${dot(DC_COL.lab, 'Labour')}${dot(DC_COL.profit, 'Profit')}</div>
  </div>`;
}
// hours on a dress, written the one way the whole app writes a length of time
function dcHm(min) { return fmtDur(min); }
const dcCents = (v) => Math.round((Number(v) || 0) * 100) / 100;

/* The dresses a cost or an hour can go on: the ones still being made, hers
   first, then the soonest due. The server words the label, by number for
   whoever may not see clients. Fetched as a form opens, so a dress finished a
   minute ago is not offered. */
async function loadLogDresses() {
  try { const r = await GET('/api/my-dresses-to-log'); window._logDresses = (r && r.dresses) || []; }
  catch (e) { window._logDresses = window._logDresses || []; }
  return window._logDresses;
}
/* A dress already carrying a cost may be delivered by now and so missing from
   the open list; it is still named, the same way the server would name it. */
function dressLabelById(id) {
  const o = (window._logDresses || []).find((x) => x.id === Number(id));
  if (o) return o.label;
  const d = (window._dresses || window._allDressesForPurchase || []).find((x) => x.id === Number(id));
  // "due 8 Oct": this label also shows in the Studio costs list rows
  const due = d && d.delivery_date ? ' · due ' + fmtDay(d.delivery_date) : '';
  if (d && seesClientsUI() && d.customer_name) return d.customer_name + due;
  return 'Dress #' + id + due;
}
function dressChoiceOptions(keep) {
  const list = (window._logDresses || []).map((d) => ({ value: d.id, label: d.label }));
  (keep || []).forEach((id) => {
    if (id && !list.some((o) => String(o.value) === String(id))) list.push({ value: Number(id), label: dressLabelById(id) });
  });
  return list;
}
/* Every split editor on screen keeps its dress list and its wording here, so
   "＋ Another dress" can add a row like the ones already there. */
window._dsCfg = window._dsCfg || {};
function splitRowHtml(n, dressId, amount) {
  const cfg = window._dsCfg[n] || { opts: [], none: '— which dress —' };
  // the ✕ keeps its own 40 px; the dress and the amount share what is left
  return `<div class="ds-row">
    <select class="ds-d" aria-label="Dress" onchange="dressSplitLeft('${n}')"><option value="">${esc(cfg.none)}</option>${cfg.opts.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(dressId || '') ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>
    <input class="ds-a" type="number" step="0.01" inputmode="decimal" aria-label="Amount" value="${amount == null || amount === '' ? '' : esc(amount)}" placeholder="0" oninput="dressSplitLeft('${n}')" />
    ${iconBtn('x', 'Remove this dress', `this.parentNode.remove();dressSplitLeft('${n}')`, 'plain')}</div>`;
}
/* "For which dress?" inside a form. Empty keeps it a studio cost (rent,
   coffee…); one dress takes the whole amount; "split over several" opens rows
   of dress + amount underneath. The total is the form's own Amount field, or
   f.total when the form has none (changing an existing cost's dresses). */
function dressFieldHtml(f) {
  const n = f.name;
  const total = Number(f.total) || 0;
  const shares = Array.isArray(f.shares) ? f.shares : [];
  const partial = shares.length === 1 && total > 0 && Math.abs((Number(shares[0].amount) || 0) - total) > 0.005;
  const splitOn = shares.length > 1 || partial;
  const one = !splitOn && shares.length === 1 ? shares[0].dress_id : (f.value || '');
  const opts = dressChoiceOptions(shares.map((s) => s.dress_id).concat(one ? [one] : []));
  // a form with its own Amount field shares that out as it is typed; f.fixed
  // is for a cost whose amount is not on the form (changing its dresses only)
  window._dsCfg[n] = { opts, none: '— which dress —', total: f.fixed ? total || null : null };
  return `<label>${f.labelHtml || esc(f.label || 'For which dress? (optional)')}</label>
    <select name="${n}" id="dsel_${n}" onchange="dressFieldPick('${n}')">
      <option value="">— no dress · a studio cost —</option>
      ${opts.map((o) => `<option value="${esc(o.value)}" ${!splitOn && String(o.value) === String(one) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
      ${f.split === false ? '' : `<option value="__split" ${splitOn ? 'selected' : ''}>＋ Split over several dresses</option>`}
    </select>
    <div id="dsplit_${n}" ${splitOn ? '' : 'style="display:none"'}>
      <div id="dsrows_${n}">${splitOn ? shares.map((s) => splitRowHtml(n, s.dress_id, s.amount)).join('') : ''}</div>
      <div class="row ds-acts">
        <button type="button" class="btn ghost sm" onclick="dressSplitAdd('${n}')">＋ Another dress</button>
        <button type="button" class="btn ghost sm" onclick="dressSplitEven('${n}')">＝ Share evenly</button></div>
      <div class="hint" id="dsleft_${n}">${splitOn ? splitLeftText(n, shares.reduce((a, s) => a + (Number(s.amount) || 0), 0)) : ''}</div>
    </div>
    ${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}`;
}
function splitTotal(n) {
  const cfg = window._dsCfg[n] || {};
  if (cfg.total) return Number(cfg.total) || 0;
  const amt = document.querySelector('#fm [name="amount"]');
  return amt ? Number(amt.value) || 0 : 0;
}
function splitLeftText(n, sum) {
  const total = splitTotal(n), cfg = window._dsCfg[n] || {};
  sum = dcCents(sum);
  if (!total) return `${moneyText(sum)} shared so far`;
  const left = dcCents(total - sum);
  if (cfg.exact) return Math.abs(left) < 0.005 ? `✓ The parts add up to ${moneyText(total)}`
    : left > 0 ? `${moneyText(left)} still to share out — the parts must come to ${moneyText(total)}` : `${moneyText(-left)} too much — the parts must come to ${moneyText(total)}`;
  return left < -0.004 ? `${moneyText(-left)} more than the cost itself`
    : left > 0.004 ? `${moneyText(sum)} on dresses · ${moneyText(left)} stays a studio cost` : `✓ All ${moneyText(total)} is on dresses`;
}
window.dressSplitLeft = (n) => {
  const sum = [...document.querySelectorAll(`#dsrows_${n} .ds-a`)].reduce((a, el) => a + (Number(el.value) || 0), 0);
  const h = document.getElementById('dsleft_' + n);
  if (h) h.textContent = splitLeftText(n, sum);
};
window.dressSplitAdd = (n, dressId, amount) => {
  const box = document.getElementById('dsrows_' + n); if (!box) return;
  box.insertAdjacentHTML('beforeend', splitRowHtml(n, dressId, amount));
  dressSplitLeft(n);
};
/* the same amount on every row, cents and all — the last row takes the odd piastre */
window.dressSplitEven = (n) => {
  const box = document.getElementById('dsrows_' + n); if (!box) return;
  while (box.querySelectorAll('.ds-row').length < 2) dressSplitAdd(n);
  const ins = [...box.querySelectorAll('.ds-a')];
  const total = splitTotal(n);
  if (!total) return toast('Put the amount in first');
  const each = Math.floor((total / ins.length) * 100) / 100;
  ins.forEach((el, i) => { el.value = i === ins.length - 1 ? dcCents(total - each * (ins.length - 1)) : each; });
  dressSplitLeft(n);
};
window.dressFieldPick = (n) => {
  const sel = document.getElementById('dsel_' + n), box = document.getElementById('dsplit_' + n);
  if (!sel || !box) return;
  const on = sel.value === '__split';
  box.style.display = on ? '' : 'none';
  if (on && !box.querySelectorAll('.ds-row').length) { dressSplitAdd(n); dressSplitAdd(n); }
};
/* What a "For which dress?" field says, as the server's shares list: [] for no
   dress, one share of the whole amount, or the split rows. Throws a plain
   sentence when a row is half filled, so the form shows it and stays open. */
function readDressChoice(d, n, total) {
  n = n || 'dress_id';
  const v = d[n]; delete d[n];
  total = dcCents(total);
  if (v === '__split') {
    const shares = [];
    for (const r of document.querySelectorAll(`#dsrows_${n} .ds-row`)) {
      const id = r.querySelector('.ds-d').value;
      const a = dcCents(r.querySelector('.ds-a').value);
      if (!id && !a) continue;
      if (!id) throw new Error('Pick a dress for every share');
      if (!(a > 0)) throw new Error('Every dress needs an amount above zero');
      if (shares.some((s) => s.dress_id === Number(id))) throw new Error('Each dress only once — put its whole share on one line');
      shares.push({ dress_id: Number(id), amount: a });
    }
    if (!shares.length) throw new Error('Add the dresses to split it over, or choose no dress');
    const sum = dcCents(shares.reduce((a, s) => a + s.amount, 0));
    if (total && sum > total + 0.004) throw new Error(`The dress shares come to ${moneyText(sum)} — more than the cost itself (${moneyText(total)})`);
    return shares;
  }
  if (v) return [{ dress_id: Number(v), amount: total }];
  return [];
}
/* A wage never goes on a dress (its hours are the labour): a salary sent
   through payroll, or one typed in by hand under Salaries — as the server says */
const dcIsWage = (e) => !!(e && e.salary_payment_id) || /^salar(y|ies)$/i.test(String((e && e.type) || '').trim());
window.dcIsWage = dcIsWage;
/* May she change which dresses this cost is on? The server's rule for
   PUT /api/expenses/:id/dresses: the books (finance Edit), or her own cash spend
   from today; either way she needs the dress book, and never for a wage. */
function canDressCost(e) {
  if (!e || dcIsWage(e) || !canApp('dresses', 'view')) return false;
  if (canApp('finance', 'edit')) return true;
  const me = (typeof state !== 'undefined' && state.user) ? state.user.id : null;
  return !!me && e.paid_by === me && e.recorded_by === me
    && String(e.created_at || '').slice(0, 10) === new Date().toISOString().slice(0, 10);
}
window.canDressCost = canDressCost;
/* After something on the Costs tab changed: the dress is read again, so the
   Fees pane's profit and cost lines (and the price box's live profit) agree
   with the Costs tab instead of showing what they said when it opened. */
function dressCostsChanged(id) {
  if (!document.getElementById('dcost_' + id)) return;
  window._dressTab = 'costs';
  refreshDress(id).catch(() => loadDressCosts(id));
}
window.dressCostsChanged = dressCostsChanged;
/* the shares an expense row already carries, in the shape the field takes */
const dcExpShares = (e) => (e && Array.isArray(e.dress_shares) ? e.dress_shares : []).map((s) => ({ dress_id: s.dress_id, amount: s.amount }));

/* Which dresses an existing cost is on — from the costs list, a float, or a
   dress's own Costs tab. A wage is never offered: its hours are the labour. */
window.expenseDresses = async (expenseId, backDress) => {
  // read fresh every time: saving replaces ALL of the cost's shares, so a list
  // loaded earlier (before a share was added from a float, or by somebody
  // else) would quietly drop the shares it did not know about
  let e;
  try { const all = await GET('/api/expenses'); window._expenses = all; e = all.find((x) => x.id === expenseId); } catch (err) { return toast(err.message, 'error'); }
  if (!e) return toast('That cost is gone', 'error');
  if (dcIsWage(e)) return toast('A salary is never put on a dress — the hours on a dress are its labour', 'error');
  await loadLogDresses();
  formModal('Which dresses is it for?', [
    { name: 'dress_id', label: `${moneyText(e.amount)} · ${e.type || 'Cost'}${e.vendor_name ? ' · ' + e.vendor_name : ''}`, type: 'dress', total: e.amount, fixed: true, shares: dcExpShares(e),
      hint: 'Whatever is not on a dress stays a studio cost.' },
  ], async (d) => {
    const shares = readDressChoice(d, 'dress_id', e.amount);
    await PUT('/api/expenses/' + expenseId + '/dresses', { shares });
    toast(shares.length ? 'On the dress ✓' : 'Back to a studio cost ✓');
    window._expenses = null;
    if (backDress) { closeModal(); dressCostsChanged(backDress); } else go('expenses');
  });
};

/* ---- one material line split over several dresses ----
   A roll used for three dresses: the line becomes three lines on the same
   invoice, so the invoice still adds up to what was paid. The parts must come
   to the line's amount exactly. A part may be left on no dress. */
function matDressLabel(d) {
  // "due 8 Dec" like every list, not the stored 2026-12-08
  return seesClientsUI() ? dressOptionLabel(d) : `Dress #${d.id}${d.delivery_date ? ' · due ' + fmtDay(d.delivery_date) : ''}`;
}
window.openLineSplit = async (lineId, invId, dressId) => {
  let line = null;
  (window._purchases || []).some((inv) => (inv.lines || []).some((l) => (l.id === lineId ? (line = l) : false)));
  if (!line && dressId && window._dressCosts && window._dressCosts[dressId]) {
    const m = window._dressCosts[dressId].materials.find((x) => x.line_id === lineId);
    if (m) line = { id: lineId, item: m.item, amount: m.amount, dress_id: dressId };
  }
  if (!line) return toast('That item is gone', 'error');
  let dresses = window._allDressesForPurchase || window._dresses;
  if (!dresses || !dresses.length) { try { dresses = await GET('/api/dresses'); window._allDressesForPurchase = dresses; } catch (e) { dresses = []; } }
  const total = dcCents(line.amount);
  // newest booking first: a roll is usually shared by the dresses in hand now
  const opts = [...dresses].sort((a, b) => b.id - a.id).map((d) => ({ value: d.id, label: matDressLabel(d) }));
  window._dsCfg.ls = { opts, none: '— not on a dress —', total, exact: true };
  window._lsCtx = { lineId, invId, dressId, total };
  modal(`<h3>Split this item</h3>
    <p class="hint modal-intro"><b>${esc(line.item || 'Material')}</b> · ${money(total)}. Share it over the dresses it was used for. The parts must come to ${moneyText(total)} — the invoice total does not change.</p>
    <div id="dsplit_ls"><div id="dsrows_ls">${splitRowHtml('ls', line.dress_id, total)}${splitRowHtml('ls', '', '')}</div>
      <div class="row ds-acts">
        <button type="button" class="btn ghost sm" onclick="dressSplitAdd('ls')">＋ Another dress</button>
        <button type="button" class="btn ghost sm" onclick="dressSplitEven('ls')">＝ Share evenly</button></div>
      <div class="hint" id="dsleft_ls"></div></div>
    <div class="err hidden" id="lsErr"></div>
    ${sheetFoot('<button class="btn sec" onclick="closeModal()">Cancel</button><button class="btn" id="lsSave" onclick="saveLineSplit()">Split it</button>')}`);
  dressSplitLeft('ls');
};
window.saveLineSplit = async () => {
  const ctx = window._lsCtx; if (!ctx) return;
  const err = document.getElementById('lsErr');
  const fail = (m) => { if (err) { err.textContent = m; err.classList.remove('hidden'); } };
  const parts = [];
  for (const r of document.querySelectorAll('#dsrows_ls .ds-row')) {
    const id = r.querySelector('.ds-d').value;
    const a = dcCents(r.querySelector('.ds-a').value);
    if (!id && !a) continue;
    if (!(a > 0)) return fail('Every part needs an amount above zero');
    parts.push({ dress_id: id ? Number(id) : null, amount: a });
  }
  if (!parts.length) return fail('Say how the item is shared');
  const sum = dcCents(parts.reduce((a, p) => a + p.amount, 0));
  if (Math.abs(sum - ctx.total) >= 0.005) return fail(`The parts come to ${moneyText(sum)} but the item is ${moneyText(ctx.total)} — they must match exactly`);
  const btn = document.getElementById('lsSave'); if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  try {
    await PUT('/api/purchase-lines/' + ctx.lineId + '/split', { parts });
    toast(parts.length > 1 ? `Split over ${parts.length} ✓` : 'Saved ✓');
    window._lsCtx = null;
    if (ctx.invId) { window._purchases = await GET('/api/purchases'); openPurchase(ctx.invId); }
    else { closeModal(); if (ctx.dressId) dressCostsChanged(ctx.dressId); }
  } catch (e) { fail(e.message || 'That did not save'); if (btn) { btn.disabled = false; btn.textContent = 'Split it'; } }
};

/* ---- the dress's Costs tab ----
   Price against everything the dress really cost. Money, so it is only built
   for Dresses Approve with the money flag (the server asks the same). */
async function loadDressCosts(id) {
  const box = document.getElementById('dcost_' + id); if (!box) return;
  let c;
  try { c = await GET('/api/dresses/' + id + '/costs'); }
  catch (e) { box.innerHTML = errorBlock(e, `loadDressCosts(${Number(id)})`); return; }
  window._dressCosts = window._dressCosts || {}; window._dressCosts[id] = c;
  const t = c.totals || {};
  const canSplit = canApp('purchases', 'edit');
  const canOther = canApp('finance', 'edit');
  // a section's sum carries its currency, like every other total
  const sec = (icon, label, total, act) => `<div class="sec-title sec-act">
    <span>${esc(label)} · ${money0(total)}</span>${act || ''}</div>`;
  const addBtn = (label, fn) => `<button class="btn ghost sm" onclick="${fn}">${label}</button>`;
  // Stock used on the dress is part of its materials (t.materials counts it,
  // at the average cost stored on each use); it is listed once, in its own
  // block below (stock.js), with Use from stock and the undo — not here too.
  const mats = (c.materials || []).filter((m) => m.source !== 'stock').map((m) => listRow({ icon: 'spool', title: m.item || '—',
    onclick: `openInvoiceFor(${Number(m.invoice_id)})`,
    sub: [esc(m.vendor_name || m.shop || 'Shop'), m.date ? fmtDay(m.date) : '', m.image ? 'invoice' : ''].filter(Boolean).join(' · '),
    amount: money(m.amount),
    end: canSplit ? iconBtn('scissors', 'Split over several dresses', `event.stopPropagation();openLineSplit(${Number(m.line_id)},0,${Number(id)})`, 'plain') : '' })).join('');
  const others = (c.other || []).map((o) => {
    const part = Math.abs((o.amount || 0) - (o.expense_amount || 0)) > 0.005;
    return listRow({ icon: 'package', title: `${o.type || 'Cost'}${o.note ? ' — ' + o.note : ''}`,
      onclick: canOther ? `expenseDresses(${Number(o.expense_id)},${Number(id)})` : '',
      sub: [o.vendor_name ? esc(o.vendor_name) : '', o.paid_by_name ? `paid from ${esc(o.paid_by_name)}'s cash` : '', o.date ? fmtDay(o.date) : '', part ? `share of ${money(o.expense_amount)}` : ''].filter(Boolean).join(' · '),
      amount: money(o.amount) });
  }).join('');
  const entries = c.labour_entries || [];
  const canDelHours = canApp('hr', 'edit') || canApp('dresses', 'approve');
  const labs = (c.labour || []).map((l) => {
    const mine = entries.filter((e) => e.user_id === l.user_id);
    return `<details class="lab-entry">
      <summary class="list-row tap"><span class="lr-pic" aria-hidden="true">${ic('clock')}</span>
        <span class="lr-main"><span class="lr-t">${esc(l.name)}</span><span class="lr-d">${dcHm(l.minutes)}${l.rate != null ? ` at ${money(l.rate)}/h` : (c.sees_pay ? ' · no salary set' : '')}</span></span>
        ${l.cost != null ? `<span class="lr-amt">${money(l.cost)}</span>` : ''}<span class="lr-chev" aria-hidden="true">›</span></summary>
      ${mine.map((e) => `<div class="lab-day">
        <span class="ld-t">${fmtDay(e.date)}${e.note ? ' · ' + esc(e.note) : ''}</span><b>${dcHm(e.minutes)}</b>
        ${canDelHours ? iconBtn('trash', 'Take these hours off', `delDressHours(${Number(e.id)},${Number(id)})`, 'plain danger') : ''}</div>`).join('')}
    </details>`;
  }).join('');
  box.innerHTML = dcHero({ label: t.profit < 0 ? 'Loss so far' : 'Profit so far', word: false, profit: t.profit || 0, sold: c.sold_for || 0,
      mat: t.materials || 0, other: t.other || 0, lab: t.labour || 0,
      sub: `${c.written_off ? 'Sold for (given up)' : 'Price'} ${num0(c.sold_for)} · cost ${num0(t.cost)} ${_cur()}${t.margin != null ? ` · margin ${t.margin}%` : ''}` }) +
    sec('spool', 'Materials', t.materials, canApp('purchases', 'edit') ? addBtn('＋ Add', `window._puBackTab='costs';newPurchase(${id})`) : '') +
    `<div class="card flat list">${mats || empty((c.materials || []).length ? 'Nothing bought for this dress alone' : 'No materials on this dress yet', 'spool', { sm: true })}</div>` +
    (pageAllowed('stock') ? `<div id="dcStock_${Number(id)}" class="dc-stock"></div>` : '') +
    sec('package', 'Other costs', t.other, canOther ? addBtn('＋ Add', `addOtherCost(${id})`) : '') +
    `<div class="card flat list">${others || empty('None on this dress yet', 'package', { sm: true, hint: 'Beading done outside, the driver, cleaning' })}</div>` +
    sec('clock', 'Labour', t.labour, addBtn('＋ Log hours', `logHoursFor(${id})`)) +
    `<div class="card flat list">${labs || empty('No hours logged on this dress yet', 'clock', { sm: true })}</div>
    <p class="hint page-intro">Materials from stock are each priced at the material's average cost on the day they were taken, and keep that price whatever is bought later. Each hour is valued at that person's hourly cost for the month it was worked — her salary over her working hours, as it was then (a raise later does not change it). ${c.sees_pay ? 'Each person’s rate is shown to payroll only.' : 'Each person’s rate and cost give away her salary, so they are shown to payroll only; the total is above.'}</p>`;
  // the stock taken onto this dress, with Use from stock and its undo; a use
  // or an undo changes the materials and the profit, so the tab is redrawn
  const sk = document.getElementById('dcStock_' + Number(id));
  if (sk && typeof window.renderStockDressBlock === 'function') {
    renderStockDressBlock(sk, id, { dressLabel: _dressStockLabel(id), onChange: () => loadDressCosts(id) });
  }
}
window.loadDressCosts = loadDressCosts;
/* the dress named in the stock sheets as this person may see it: the client's
   name for whoever sees clients, the gown's number for staff */
function _dressStockLabel(id) {
  const d = (window._dresses || []).find((x) => x.id === Number(id));
  if (d && seesClientsUI() && d.customer_name) return d.customer_name;
  return typeof gownNo === 'function' ? gownNo(id) : `Dress #${Number(id)}`;
}
window.delDressHours = (hid, dressId) => confirmDel('Take these hours off the dress?', async () => {
  await DEL('/api/dress-hours/' + hid); toast('Taken off'); dressCostsChanged(dressId);
});

/* "＋ Add" under Other costs: a new cost written straight onto this dress, or
   a cost already in the books that is not wholly on dresses yet. */
window.addOtherCost = (dressId) => {
  modal(`<h3>A cost for this dress</h3>
    <div class="nav-list flush">
      <div class="nav-row" onclick="closeModal();addExpense({dress:${dressId}})">
        <span class="rail"></span><span class="ic">＋</span>
        <span class="txt"><span class="nm">A new cost</span><span class="meta">Beading done outside, the driver, cleaning — written down now, on this dress</span></span>
        <span class="chev">›</span></div>
      <div class="nav-row" onclick="pickExistingCost(${dressId})">
        <span class="rail"></span><span class="ic">${ic('receipt')}</span>
        <span class="txt"><span class="nm">A cost already written down</span><span class="meta">Put all or part of it on this dress</span></span>
        <span class="chev">›</span></div>
    </div>`);
};
window.pickExistingCost = async (dressId) => {
  let all;
  try { all = await GET('/api/expenses'); } catch (e) { return toast(e.message, 'error'); }
  window._expenses = all;
  const open = all.filter((e) => !dcIsWage(e) && (e.amount || 0) - (e.dress_assigned || 0) > 0.004
      && !(e.dress_shares || []).some((s) => s.dress_id === dressId))
    .sort((a, b) => String(b.date || b.created_at || '').localeCompare(String(a.date || a.created_at || ''))).slice(0, 60);
  modal(`<h3>Which cost?</h3>
    <p class="hint modal-intro">Costs not yet wholly on dresses, newest first.</p>
    ${open.length ? `<div class="card flat list">${open.map((e) => {
      const left = dcCents((e.amount || 0) - (e.dress_assigned || 0));
      return listRow({ icon: 'home', title: `${e.type || 'Cost'}${e.vendor_name ? ' · ' + e.vendor_name : ''}`,
        onclick: `shareExistingCost(${Number(e.id)},${Number(dressId)})`,
        sub: `${fmtDay(e.date || e.created_at)}${costNote(e) ? ' · ' + esc(costNote(e)) : ''}${left < (e.amount || 0) ? ` · ${money(left)} of ${money(e.amount)} free` : ''}`,
        amount: money(left) });
    }).join('')}</div>` : empty('Nothing left to put on a dress', 'receipt', { sm: true, hint: 'Every cost is already on dresses, or there are none yet.' })}`);
};
window.shareExistingCost = (expenseId, dressId) => {
  const e = (window._expenses || []).find((x) => x.id === expenseId); if (!e) return;
  const left = dcCents((e.amount || 0) - (e.dress_assigned || 0));
  formModal('How much of it is for this dress?', [
    { name: 'amount', label: `Up to ${moneyText(left)}`, type: 'number', required: true, value: left },
  ], async (d) => {
    const a = dcCents(d.amount);
    if (!(a > 0)) throw new Error('An amount above zero');
    if (a > left + 0.004) throw new Error(`Only ${moneyText(left)} of this cost is not on a dress yet`);
    const shares = dcExpShares(e).filter((s) => s.dress_id !== dressId).concat([{ dress_id: dressId, amount: a }]);
    await PUT('/api/expenses/' + expenseId + '/dresses', { shares });
    toast('On the dress ✓'); window._expenses = null;
    closeModal(); dressCostsChanged(dressId);
  });
};

/* "＋ Log hours" on the Costs tab: hours for somebody on the team (HR Edit or
   Dresses Approve, which the tab already needs). Hours only — the rate comes
   from her salary on the server. */
window.logHoursFor = async (dressId) => {
  // The team comes with the Costs tab itself (same right as the tab), not from
  // the people list, which needs Academy or HR View this person may not have.
  let team = ((window._dressCosts || {})[dressId] || {}).team;
  if (!Array.isArray(team)) {
    try { team = (await GET('/api/dresses/' + dressId + '/costs')).team || []; }
    catch (e) { return toast(e.message || 'Could not load the team', 'error'); }
  }
  const meId = (typeof state !== 'undefined' && state.user) ? state.user.id : '';
  // she can always log her own, even if she is not on the list
  if (meId && !team.some((u) => u.id === meId)) team = [{ id: meId, name: state.user.name || 'Me' }, ...team];
  formModal('Log hours on this dress', [
    { name: 'user_id', label: 'Who worked on it', type: 'select', required: true, value: meId,
      options: [{ value: '', label: '—' }, ...team.map((u) => ({ value: u.id, label: u.name }))] },
    { name: 'date', label: 'Which day', type: 'date', value: today() },
    { name: 'hours', label: 'Hours', type: 'number', value: '' },
    { name: 'mins', label: 'and minutes', type: 'number', value: '' },
    { name: 'note', label: 'What was done (optional)', placeholder: 'Sewed the bodice lining' },
  ], async (d) => {
    if (!d.user_id) throw new Error('Who worked on it?');
    const minutes = Math.round((Number(d.hours) || 0) * 60 + (Number(d.mins) || 0));
    if (!(minutes >= 1)) throw new Error('How long — hours, minutes or both');
    await POST('/api/dress-hours', { dress_id: dressId, user_id: Number(d.user_id), date: d.date || today(), minutes, note: d.note || null });
    toast(`${dcHm(minutes)} logged ✓`);
    closeModal(); dressCostsChanged(dressId);
  }, { perStep: 5 });
};
/* Her own hours, from the dress itself. The Log-hours screen is shared with
   check-out and the Me app (app.js); if it is not there, nothing happens. */
window.logMyHoursOn = (dressId) => {
  if (typeof window.openLogHours === 'function') {
    try { window.openLogHours({ dress_id: dressId, afterSave: () => dressCostsChanged(dressId) }); } catch (e) {}
  } else toast('Logging hours is not available here yet', 'error');
};

/* ============ 2. COLLECTIONS ============
   What each dress sold for, what has come in, what is still due. */
PAGES.collections = async (c) => {
  if (noRight(c, 'collections')) return;
  const dresses = await GET('/api/dresses');
  window._dresses = dresses;
  const rows = dressRows(dresses);
  const f = window._colF || 'due';
  const list = f === 'due' ? rows.filter((d) => d.due > 0)
    : f === 'settled' ? rows.filter((d) => !d.due && !d.off)
    : f === 'off' ? rows.filter((d) => d.off) : rows;
  list.sort((a, b) => f === 'settled' ? b.paid - a.paid : f === 'off' ? b.forgiven - a.forgiven : b.due - a.due);
  // the realised sale, the same figure Sales shows — one label must not mean two
  // different numbers on two screens, which is how this got hard to read before
  const price = rows.reduce((a, x) => a + x.sold, 0);
  const paid = rows.reduce((a, x) => a + x.paid, 0);
  const due = rows.reduce((a, x) => a + x.due, 0);
  const forgiven = rows.reduce((a, x) => a + x.forgiven, 0);
  const offCount = rows.filter((d) => d.off).length;
  const tabs = [['due', `Not paid yet (${rows.filter((d) => d.due > 0).length})`],
    ['settled', `Paid in full (${rows.filter((d) => !d.due && !d.off).length})`],
    ...(offCount ? [['off', `Given up (${offCount})`]] : []),
    ['all', `All (${rows.length})`]];
  c.innerHTML = backRow() +
    pageHead('Collections', 'banknote') +
    `<p class="hint page-intro">Write every payment from a client down here.</p>
     ${threeTotals([['Price', price], ['Paid', paid, 'ok'], ['Left to pay', due, due ? 'warn' : 'ok']])}
     ${forgiven ? `<div class="card dp-note dp-note-muted">
       ✕ <b>${money(forgiven)}</b> on ${offCount} dress${offCount === 1 ? '' : 'es'} will never come, so it is not counted above and not counted as a sale.</div>` : ''}
     <button class="btn list-add" onclick="takePayment()">＋ Write down a payment</button>
     ${missingNote(dresses, 'collections')}
     ${chipsBar(tabs, f, 'colFilter')}
     ${list.length ? `<div class="card list">${list.map((d) => listRow({
      icon: 'dress', title: d.customer_name || 'Dress #' + d.id, onclick: `openDress(${Number(d.id)})`, cls: d.off ? 'off' : '',
      sub: [d.off ? pillHtml(`${num0(d.forgiven)} given up`, 'muted') : '', d.delivery_date ? fmtDay(d.delivery_date) : '',
        `${num0(d.paid)} of ${num0(d.price)} paid`].filter(Boolean).join(' · '),
      amount: d.off ? 'Given up' : d.due ? money(d.due) : 'Paid ✓',
      amountCls: d.off ? '' : d.due ? 'warn' : 'ok', amountSub: d.off || !d.due ? '' : 'left to pay',
    })).join('')}</div>` : empty(f === 'due' ? 'Every dress is paid in full ✓' : 'Nothing here', 'banknote')}`;
};
window.colFilter = (k) => { window._colF = k; go('collections'); };
/* Giving up on a balance. Not a deletion and not a quiet edit of the price: the
   price she agreed stays on the dress, what was given up is written beside it,
   and it can be undone the day the money turns up after all. */
window.writeOff = (id, name, due) => formModal(`Give up on ${name}'s money?`, [
  { name: 'note', label: 'Why (saved on the dress)', placeholder: 'She is not paying the rest' },
], async (d) => {
  await PUT('/api/dresses/' + id + '/write-off', { off: 1, note: d.note || null });
  toast('Given up — off what she owes ✓');
  // back where it was done from: the dress if that is where we are, the list otherwise
  if (state.page === 'dress') refreshDress(id); else { window._colF = 'off'; go('collections'); }
}, { hint: `${moneyText(due)} is still to come. Saying it will never come takes it off what she owes and off the sales, so the dress counts as having sold for what she really paid. You can undo it.` });
window.unwriteOff = (id, name) => confirmDel(`Put ${name}'s money back as owed?`, async () => {
  await PUT('/api/dresses/' + id + '/write-off', { off: 0 });
  toast('Back as owed ✓');
  if (state.page === 'dress') refreshDress(id); else { window._colF = 'due'; go('collections'); }
});
/* A payment is taken at the counter, not by going and finding the dress first.
   So it is recorded here, the same way a studio cost is, and lands on the dress
   it is for — which is the only place it was ever really kept. */
window.takePayment = async (dressId) => {
  let dresses = window._dresses || [];
  if (!dresses.length) { try { dresses = await GET('/api/dresses'); window._dresses = dresses; } catch (e) {} }
  const owing = dresses.filter((d) => d.price > 0 && Math.max(0, d.price - (d.paid || 0)) > 0);
  const rest = dresses.filter((d) => d.price > 0 && !owing.includes(d));
  const left = (d) => Math.max(0, d.price - (d.paid || 0));
  formModal('A payment from a client', [
    { name: 'dress_id', label: 'Which client', type: 'pick', required: true, value: dressId || '',
      options: [
        ...owing.map((d) => ({ value: d.id, label: d.customer_name, meta: `${num0(left(d))} left`,
          sets: { kind: (d.paid || 0) > 0 ? 'payment' : 'deposit' } })),
        ...rest.map((d) => ({ value: d.id, label: d.customer_name, meta: 'paid in full',
          sets: { kind: (d.paid || 0) > 0 ? 'payment' : 'deposit' } }))] },
    // Picking the client already sets this; it is here to be changed, not filled in.
    { name: 'kind', label: 'Deposit or payment', type: 'select', auto: true,
      value: dressId && dresses.find((d) => d.id === dressId) && (dresses.find((d) => d.id === dressId).paid || 0) > 0 ? 'payment' : 'deposit',
      options: [{ value: 'deposit', label: 'Deposit — books the dress' },
        { value: 'payment', label: 'Payment — off the price' }] },
    { name: 'amount', label: 'How much', type: 'number', required: true },
    { name: 'method', label: 'Cash or transfer', type: 'select', value: 'transfer',
      options: [{ value: 'transfer', label: 'Transfer / Instapay' }, { value: 'cash', label: 'Cash' }] },
    { name: 'paid_at', label: 'Date', type: 'date', value: today() },
    { name: 'note', label: 'Note (optional)' },
    { name: 'image', label: 'Receipt photo (optional)', type: 'image' },
  ], async (d) => {
    if (!d.dress_id) throw new Error('Which client paid?');
    if (!(Number(d.amount) > 0)) throw new Error('How much did she pay?');
    const r = await POST('/api/dresses/' + d.dress_id + '/payments', d);
    toast('Written down on her dress ✓');
    // she was given up on and the money came anyway: ask, rather than leave the
    // screen saying nothing is owed while he can see that something is
    if (r && r.written_off) await askUnwriteOff(Number(d.dress_id), r.still_owed || 0);
    // taken from a dress: back to that dress, on the tab she was on
    if (state.page === 'dress' && dressId && Number(d.dress_id) === Number(window._dressId)) refreshDress(Number(d.dress_id));
    else go('collections');
  });
};
/* A dress marked "no more money coming" that has just been paid on. Lifting it
   is his call: a part-settlement, where she pays some and the rest really is
   let go, is a real thing — so it asks, and does nothing on its own. */
async function askUnwriteOff(dressId, stillOwed) {
  const yes = await askSheet({ title: 'The money came',
    text: `This dress was marked as "no more money coming".\n\nTake that mark off, so the ${moneyText(stillOwed)} still unpaid shows as owed again? Keeping it is for when the rest really is let go.`,
    yes: 'Take the mark off', no: 'Keep it' });
  if (!yes) return;
  try { await PUT('/api/dresses/' + dressId + '/write-off', { off: false }); toast('She owes it again ✓'); }
  catch (e) { toast(e.message, 'error'); }
}

window.dressFilter = (k, v) => {
  const f = window._dressF || { status: 'all', month: '', assigned: false };
  if (k === 'assigned') f.assigned = !f.assigned;
  else if (k === 'status') { f.status = v; f.assigned = false; }
  else f[k] = v;
  window._dressF = f; go('dresses');
};
/* Registering a dress is a screen with two tabs — not a wizard */
window.addDress = () => { window._newDressTab = 'dress'; go('newdress'); };

PAGES.newdress = async (c) => {
  const ref = window._dressRef || {};
  const customers = ref.customers || (await GET('/api/users').catch(() => [])).filter((u) => u.role === 'customer');
  const staff = ref.staff || [];
  const tab = window._newDressTab === 'occasion' ? 'occasion' : 'dress';
  window._newDressCover = window._newDressCover || null;

  c.innerHTML = '<div class="home-lux">' + title('Register a dress', 'dress') +
    tabsBar([['dress', 'The dress', 'dress'], ['occasion', 'The occasion', 'sparkles']], tab, 'newDressTab') +
    `<div class="dpanes card">
      <div class="dpane${tab === 'dress' ? ' on' : ''}" data-pane="dress">
        <label>Client name</label><input id="nd_name" placeholder="Her name" />
        <label>Phone</label>${phoneField('nd_phone', '', { name: 'nd_name' })}
        <label>Delivery date</label><input id="nd_date" type="date" />
        <label>Status</label>
        <select id="nd_status">
          <option value="open">New</option><option value="in_progress">In progress</option><option value="delivered">Delivered</option>
        </select>
        <label>Assign to</label>
        <select id="nd_assigned"><option value="">— unassigned —</option>
          ${staff.map((x) => `<option value="${x.id}">${esc(x.name)}${x.role === 'manager' ? ' (Manager)' : ''}</option>`).join('')}</select>
        <label>Link to a client account <span class="hint">(optional)</span></label>
        <select id="nd_client"><option value="">—</option>
          ${customers.map((u) => `<option value="${u.id}">${esc(u.name)}${u.email ? ' · ' + esc(u.email) : ''}</option>`).join('')}</select>
        <label>Notes</label><textarea id="nd_note" placeholder="Navy evening gown, low back..."></textarea>
        <label>Dress photo <span class="hint">(required)</span></label>
        <button class="btn ghost sm" onclick="ndPic()">${ic('camera', 16, 'ic-lead')}Add a photo</button>
        <div id="nd_prev" class="nd-prev"></div>
      </div>
      <div class="dpane${tab === 'occasion' ? ' on' : ''}" data-pane="occasion">
        <p class="hint">The same questions a client answers when she writes to you — so the atelier knows what it is making before the first fitting.</p>
        ${briefFields(window._newDressBrief, 'nd_')}
      </div>
    </div>
    <div class="btn-row"><button class="btn" id="ndSave" onclick="saveNewDress()">Register the dress</button>
    <button class="btn sec" onclick="go('dresses')">Cancel</button></div>
    </div>`;
  briefLookToggle('nd_');
  ndPaint();
};
window.newDressTab = (t) => {
  // keep what is typed on the tab we are leaving
  const name = document.getElementById('nd_name');
  if (name) window._newDressDraft = {
    name: name.value, phone: $('#nd_phone').value, date: $('#nd_date').value,
    status: $('#nd_status').value, assigned: $('#nd_assigned').value,
    client: $('#nd_client').value, note: $('#nd_note').value,
  };
  if (document.getElementById('nd_garment')) window._newDressBrief = readBrief('nd_');
  window._newDressTab = t; go('newdress');
};
function ndPaint() {
  const d = window._newDressDraft;
  if (d && document.getElementById('nd_name')) {
    $('#nd_name').value = d.name || ''; $('#nd_phone').value = d.phone || '';
    $('#nd_date').value = d.date || ''; $('#nd_status').value = d.status || 'open';
    $('#nd_assigned').value = d.assigned || ''; $('#nd_client').value = d.client || '';
    $('#nd_note').value = d.note || '';
  }
  const box = document.getElementById('nd_prev');
  if (box) box.innerHTML = window._newDressCover
    ? `<div class="scan-cell" style="width:110px"><img src="${window._newDressCover}" alt=""/>
        <button class="scan-del" onclick="window._newDressCover=null;ndPaint()" aria-label="Remove">✕</button></div>` : '';
}
window.ndPic = () => pickImage((b64) => { window._newDressCover = b64; ndPaint(); });
window.saveNewDress = async () => {
  const nameEl = document.getElementById('nd_name');
  const draft = nameEl ? {
    name: nameEl.value, phone: $('#nd_phone').value, date: $('#nd_date').value,
    status: $('#nd_status').value, assigned: $('#nd_assigned').value,
    client: $('#nd_client').value, note: $('#nd_note').value,
  } : (window._newDressDraft || {});
  const brief = document.getElementById('nd_garment') ? readBrief('nd_') : window._newDressBrief;
  if (!String(draft.name || '').trim() || !window._newDressCover) {
    window._newDressDraft = draft;
    if (window._newDressTab !== 'dress') { window._newDressTab = 'dress'; go('newdress'); }
    return toast(!String(draft.name || '').trim() ? 'The client name is needed' : 'Add a photo of the dress', 'error');
  }
  const btn = $('#ndSave'); if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  try {
    await POST('/api/dresses', {
      customer_name: draft.name.trim(), phone: draft.phone, delivery_date: draft.date,
      status: draft.status, assigned_to: draft.assigned || null, customer_user_id: draft.client || null,
      note: draft.note, cover_image: window._newDressCover, brief,
    });
    window._newDressDraft = null; window._newDressBrief = null; window._newDressCover = null;
    toast('Dress registered ✓'); go('dresses');
  } catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Register the dress'; } toast(e.message); }
};

/* Opening a dress leaves the list and goes to its own screen. */
window.openDress = (id) => { window._dressId = id; go('dress'); };

PAGES.dress = async (c) => {
  const id = window._dressId;
  if (!id) return go('dresses');
  // arriving straight from a notification or a refresh: fetch what the list would have held
  if (!window._dresses || !window._dresses.some((x) => x.id === id)) {
    const [dresses, allUsers] = await Promise.all([GET('/api/dresses'), GET('/api/users').catch(() => [])]); // pickers only
    window._dresses = dresses;
    window._dressRef = { customers: allUsers.filter((u) => u.role === 'customer'),
      staff: allUsers.filter((u) => u.role === 'staff' || u.role === 'manager') };
  }
  const d = window._dresses.find((x) => x.id === id);
  if (!d) return go('dresses');
  const staff = (window._dressRef && window._dressRef.staff) || [];
  const canEdit = canApp('dresses', 'edit') && seesClientsUI(); // as the server's dress desk; else read-only
  // payments are approve-level work and the price is a money figure: both, as the admin has
  const isAdmin = canApp('dresses', 'approve') && seesMoneyUI();
  const isStaff = !seesClientsUI();
  const ro = canEdit ? '' : ' readonly';
  const stEn = { open: 'New', in_progress: 'In progress', delivered: 'Delivered' };
  // the one status pill: new is waiting, delivered is done, in progress is neither
  const stCls = { open: 'warn', in_progress: 'muted', delivered: 'ok' };
  const stPill = pillHtml(stEn[d.status] || d.status || '', stCls[d.status] || 'muted');
  const pane = (key, html) => `<div class="dpane" data-pane="${key}">${html}</div>`;

  const details = pane('details', `
    <label>Client name</label><input id="dName_${id}" value="${esc(d.customer_name || '')}"${ro} />
    ${isAdmin ? `<label>Phone</label>${phoneField(`dPhone_${id}`, d.phone, { name: `dName_${id}`, readonly: !!ro })}` : ''}
    <label>Delivery date</label><input id="dDate_${id}" type="date" value="${d.delivery_date ? String(d.delivery_date).slice(0, 10) : ''}"${ro} />
    <label>Notes</label><textarea id="dNote_${id}"${ro}>${esc(d.note || '')}</textarea>
    <label>Status</label>
    ${canEdit ? `<select id="statSel_${id}" onchange="saveDressStatus(${id})">${[['open', 'New'], ['in_progress', 'In progress'], ['delivered', 'Delivered']].map(([k, l]) => `<option value="${k}" ${d.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`
      : stPill}
    <label>Assigned staff</label>
    ${canEdit ? `<select id="assignSel_${id}" onchange="saveAssign(${id})"><option value="">— unassigned —</option>${staff.map((s) => `<option value="${s.id}" ${d.assigned_to === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`
      : `<div class="hint">${d.assignee_name ? ic('user', 16, 'ic-lead') + esc(d.assignee_name) : 'Unassigned'}</div>`}
    ${canEdit ? `<div class="divider"></div>
      <div class="dp-acts">
        <button class="btn" onclick="saveDressDetails(${id})">Save</button>
        <button class="btn danger" onclick="delDress(${id})">Delete</button>
      </div>` : ''}`);

  const measure = pane('measure', `
    <p class="hint">Every measurement for this gown, in one sheet.</p>
    <button class="btn sec" onclick="openMeasurements(${id})">${ic('ruler', 16, 'ic-lead')}Open the measurement sheet</button>`);

  const occasion = pane('occasion', `
    ${(d.brief && briefCard(d.brief)) || empty('Nothing recorded about the occasion yet', 'sparkles', { sm: true })}
    ${canEdit ? `<div class="sec-title">Edit the occasion</div>
      ${briefFields(d.brief, 'od_')}
      <div class="pane-act"><button class="btn" onclick="saveDressBrief(${id})">Save the occasion</button></div>` : ''}`);

  // Uploaded files carry the gallery and the reorder strip; linked videos cannot
  // be part of either, so they sit under their own heading as players.
  const files = d.images.filter((im) => im.image);
  const links = d.images.filter((im) => !im.image && im.video_url);
  // One word for both: photos and videos live in the same pane and are picked
  // out of the same gallery, so the tab counts everything that is on the dress.
  const mediaCount = files.length + links.length;
  const mediaTab = `Media${mediaCount ? ' (' + mediaCount + ')' : ''}`;
  const photos = pane('photos', `
    ${files.length ? gallery(files.map((im) => ({ file: im.image, kind: isVideoFile(im.image) ? 'video' : 'image' }))) : ''}
    <div class="sec-title">All media ${(canEdit && files.length > 1) ? '<span class="hint st-note">· drag to reorder · first = cover</span>' : ''}</div>
    <div class="dphotos" id="dphotos_${id}">${files.map((im, i) => `<div class="dphoto" data-id="${im.id}">
      ${isVideoFile(im.image)
        ? `<video class="thumb" style="${canEdit ? 'pointer-events:none' : ''}" src="${esc(mediaUrl(im.image))}" muted playsinline preload="metadata"></video>
           <span class="cover-badge vid">${ic('play-tri', 16, 'ic-lead')}Video</span>`
        : `<img class="thumb" alt="" style="${canEdit ? 'pointer-events:none' : 'cursor:zoom-in'}" src="${esc(mediaUrl(im.image))}"${canEdit ? '' : ` onclick="lightbox(${jsq(mediaUrl(im.image))})"`} />
           ${i === 0 ? ('<span class="cover-badge">' + ic('star', 16, 'ic-lead') + 'Cover</span>') : ''}`}
      ${canEdit ? `<button class="dphoto-del" onclick="delDressImg(${im.id},${id})" aria-label="Delete this photo" title="Delete this photo">✕</button>` : ''}</div>`).join('') || empty('Nothing added yet', 'image', { sm: true })}</div>
    ${links.length ? `<div class="sec-title">Videos</div>
      ${links.map((im) => `<div class="vid-item">
        ${linkedVideo(im.video_url, { title: im.caption || 'Dress video' })}
        <div class="vid-cap">
          <span class="hint">${esc(im.caption || im.video_url)}</span>
          ${canEdit ? iconBtn('trash', 'Delete this video', `delDressImg(${Number(im.id)},${Number(id)})`, 'plain danger') : ''}</div>
      </div>`).join('')}` : ''}
    ${canEdit ? `<div class="pane-act">
      <button class="btn ghost sm" onclick="addDressMedia(${id})">＋ From the gallery</button>
      <button class="btn ghost sm" onclick="addDressVideoLink(${id})">${ic('link', 16, 'ic-lead')}Video link</button>
      ${d.cover_image ? `<button class="btn ghost sm" onclick="adjustCover(${id})">${ic('maximize', 16, 'ic-lead')}Adjust preview</button>` : ''}</div>` : ''}`);

  // The money is the admin's alone — the tab itself does not exist for anybody
  // else, rather than existing and being empty.
  const moneyPane = isAdmin ? pane('money', `
    ${isAdmin ? `<div class="sec-title">What this dress makes</div>
      <div class="fee-list">
        ${feeRow('Price', d.price || 0, 'ink', false, '', true)}
        ${feeRow('Spent on materials', d.material_cost || 0, 'bad', false, '', true)}
        ${d.other_cost ? feeRow('Other costs', d.other_cost, 'bad', false, '', true) : ''}
        ${d.labour_cost ? feeRow('Labour (hours)', d.labour_cost, 'bad', false, '', true) : ''}
        <div id="dProfit_${id}">${feeRow('Profit', d.profit || 0, (d.profit || 0) >= 0 ? 'ok' : 'bad', true, '', true)}</div>
        ${feeRow('Paid so far', d.paid || 0, 'ok')}
        <div id="dRemain_${id}">${feeRow('Still to come', d.remaining || 0, (d.remaining || 0) ? 'warn' : 'ok')}</div>
      </div>
      ${d.written_off
        ? `<div class="card gave-up"><div class="nm">✕ Given up on ${money(d.forgiven || 0)}</div>
             <div class="sub">${d.written_off_note ? esc(d.written_off_note) + ' · ' : ''}${d.written_off_at ? esc(fmtDay(d.written_off_at)) : ''} · the dress counts as having sold for the ${moneyText(d.paid || 0)} she really paid.</div>
             <button class="btn sec sm" onclick="unwriteOff(${id},'${esc(d.customer_name).replace(/'/g, "\\'")}')">${ic('undo', 16, 'ic-lead')}No — the money is coming</button></div>`
        : (d.remaining || 0) > 0
          ? `<button class="btn ghost sm quiet" onclick="writeOff(${id},'${esc(d.customer_name).replace(/'/g, "\\'")}',${d.remaining || 0})">✕ No more money coming from her</button>`
          : ''}
      <div class="sec-title sm">Change the price</div>
      <label for="dPrice_${id}">Price <span class="hint">(admin only)</span></label>
      <input id="dPrice_${id}" type="number" inputmode="decimal" value="${d.price || 0}" oninput="dressPriceLive(${id})" />
      <div class="pane-act" id="dPriceSave_${id}" style="display:none">
        <button class="btn sm" onclick="saveDressPrice(${id})">Save the price</button>
        <button class="btn ghost sm" onclick="undoDressPrice(${id})">Undo</button>
      </div>
      <div class="sec-title sm">What she has paid</div>
      <div id="dpay_${id}"><div class="hint">Loading…</div></div>
      <div class="pane-act"><button class="btn sec sm quiet" onclick="takePayment(${id})">${ic('banknote', 16, 'ic-lead')}Write down a payment</button></div>` : ''}`) : '';

  // The materials come from Purchases, so they follow that right, not the
  // role: a manager the studio keeps out of Purchases gets no pane that only
  // answers 'not allowed'. Looking needs View, buying for the dress Edit.
  const seeMat = canEdit && canApp('purchases', 'view');
  const materials = seeMat ? pane('materials', `
    <div id="dmat_${id}"><div class="hint">Loading…</div></div>
    ${canApp('purchases', 'edit') ? `<div class="pane-act"><button class="btn sec sm" onclick="window._puBackTab=null;newPurchase(${id})">＋ Add material purchase</button></div>` : ''}`) : '';

  // What the dress really cost: materials, other costs and hours against its
  // price. Money, so only for those who already see the price (isAdmin).
  const costs = isAdmin ? pane('costs', `<div id="dcost_${id}"><div class="hint">Loading…</div></div>`) : '';
  // Somebody on the team without the Costs tab (staff, a manager without the
  // money) still takes material from stock for the dress: the same stock
  // block (stock.js) on a tab of its own — quantities only where she may not
  // see prices. A delivered dress keeps it too (late alterations).
  const stockPane = !costs && isTeam() && pageAllowed('stock') ? pane('stockuse', `<div id="dcStock_${id}" class="dc-stock"><div class="hint">Loading…</div></div>`) : '';
  // Her own hours on a dress still being made: anyone who works here and can
  // see the dress book. The screen itself is the shared Log-hours one (app.js).
  const meRole = (typeof state !== 'undefined' && state.user) ? state.user.role : '';
  const canLogMine = ['admin', 'manager', 'staff'].includes(meRole) && canApp('dresses', 'view')
    && d.status !== 'delivered' && !d.written_off && typeof window.openLogHours === 'function';

  const client = pane('client', `
    <div class="sec-title">Fittings</div>
    ${d.fittings.length ? d.fittings.map((f) => listRow({
      icon: f.done ? 'check' : 'calendar',
      title: fmtDay(f.fitting_date),
      sub: f.note ? esc(f.note) : '',
      end: canEdit ? iconBtn('trash', 'Delete this fitting', `delFitting(${Number(f.id)},${Number(id)})`, 'plain danger') : '',
    })).join('') : empty('No fittings scheduled', 'calendar', { sm: true })}
    ${canEdit ? `<div class="pane-act"><button class="btn ghost sm" onclick="addFitting(${id})">＋ Fitting date</button></div>` : ''}
    <div class="sec-title">Client updates</div>
    <div id="dupd_${id}"><div class="hint">Loading…</div></div>
    <div class="pane-act"><button class="btn sec" onclick="updateClient(${id})">${ic('send', 16, 'ic-lead')}Send an update / photo to the client</button></div>`);

  // Staff get the garment and nothing about the woman wearing it: the photos to
  // work from and the measurements to cut to. The other panes are not rendered
  // at all, so there is nothing to reach by switching tabs.
  // Staff are shown the gown and nothing else: the occasion it is for, its
  // photos and its measurements — to read, never to change. No client, no
  // money, no status, and every pane below drops its controls for them.
  const tabs = isStaff ? [
    ['measure', 'ruler', 'Measurements'],
    ['photos', 'image', mediaTab],
    ...(stockPane ? [['stockuse', 'layers', 'Materials used']] : []),
  ] : [
    ['details', 'clipboard', 'Client info'],
    ['occasion', 'sparkles', 'Occasion'],
    ['photos', 'image', mediaTab],
    ['measure', 'ruler', 'Measurements'],
    ...(moneyPane ? [['money', 'coins', 'Fees']] : []),
    ...(costs ? [['costs', 'bar-chart', 'Costs']] : []),
    ...(materials ? [['materials', 'spool', 'Purchases']] : []),
    ...(stockPane ? [['stockuse', 'layers', 'Materials used']] : []),
    ['client', 'message-circle', `Client${d.fittings.length ? ' (' + d.fittings.length + ')' : ''}`],
  ];
  const firstTab = tabs.some(([k]) => k === window._dressTab) ? window._dressTab : tabs[0][0];
  // The first tab is the landing one: there the dress opens on its photograph,
  // a 4:5 portrait with her name on it. Every other tab swaps it for a compact
  // head (thumbnail, name, status), so the work starts near the top.
  const heroTab = tabs[0][0];
  const name = isStaff ? gownNo(id) : (d.customer_name || '—');
  const cover = d.cover_image ? mediaUrl(d.cover_image) : '';
  const tileName = isStaff ? '' : d.customer_name;
  const when = d.delivery_date ? (d.status === 'delivered' ? '' : 'due ') + fmtDay(d.delivery_date) : 'No date yet';
  const subLine = `${stPill}<span class="dr-when">${esc(when)} · ${d.assignee_name ? esc(d.assignee_name) : 'Unassigned'}</span>`;
  const noteLine = (!isStaff && d.note) ? `<div class="dr-note">${esc(d.note.trim())}</div>` : '';
  const zoom = cover ? ` onclick="lightbox(${jsq(cover)})"` : '';
  const img = cover ? `<img src="${esc(cover)}" alt="" style="object-position:${esc(coverPos(d))}" onerror="this.parentNode.classList.add('dr-none');this.parentNode.removeAttribute('onclick');this.remove()"/>` : '';
  // The money line stays in reach on every tab: what is paid of what, what is
  // left, and the payment sheet one tap away. The same figures as Fees, for
  // the same people (approve on Dresses and money).
  let moneyLine = '';
  if (isAdmin && d.price > 0) {
    const paid = d.paid || 0, left = d.remaining || 0;
    const pct = Math.max(0, Math.min(100, Math.round(paid / d.price * 100)));
    const said = d.written_off ? `<span class="dr-left">${esc(num0(d.forgiven || 0))} given up</span>`
      : left > 0 ? `<span class="dr-left">${esc(num0(left))} left</span>` : '<span class="dr-full">Paid in full</span>';
    moneyLine = `<div class="dr-paid">
        <div class="dr-mt"><div class="dr-ml"><b>${esc(num0(paid))}</b> of ${money0(d.price)} paid</div><div class="dr-ml">${said}</div>
          <div class="dr-track" role="progressbar" aria-label="Paid" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div></div>
        ${left > 0 && !d.written_off ? `<button type="button" class="btn sec sm dr-pay" onclick="takePayment(${id})">Write down payment</button>` : ''}
      </div>`;
  }

  c.innerHTML = `<div class="home-lux dress-rec${isStaff ? ' is-staff' : ''}${firstTab === heroTab ? ' on-hero' : ''}" data-hero="${esc(heroTab)}">` +
    `<div class="dr-hero${cover ? '' : ' dr-none'}"${zoom}${cover ? ' role="button" tabindex="0" aria-label="See the photo"' : ''}>
      ${noPhotoTile(tileName)}${img}
      ${cover ? `<span class="dr-zoom" aria-hidden="true">${ic('maximize', 16)}</span>` : ''}
      <div class="dr-ov"><div class="dr-name"><bdi>${esc(name)}</bdi></div><div class="dr-sub">${subLine}</div>${noteLine}</div>
    </div>
    <div class="dr-head">
      ${cover ? `<button type="button" class="dr-thumb"${zoom} aria-label="See the photo">${noPhotoTile(tileName)}${img}</button>`
        : `<div class="dr-thumb dr-none">${noPhotoTile(tileName)}</div>`}
      <div class="dr-col"><div class="dr-name"><bdi>${esc(name)}</bdi></div><div class="dr-sub">${subLine}</div>${noteLine}</div>
    </div>
    ${canLogMine ? `<div class="pane-act dr-acts"><button class="btn ghost sm" onclick="logMyHoursOn(${id})">${ic('clock', 16, 'ic-lead')}Log my hours</button></div>` : ''}
    <div class="dr-bar${moneyLine ? '' : ' bare'}">${moneyLine}
    <div class="dtabs" id="dtabs_${id}" role="tablist">
      ${tabs.map(([k, , label]) => `<button type="button" role="tab" class="dtab${k === firstTab ? ' on' : ''}" data-tab="${k}" onclick="dressTab(${id},'${k}')">${esc(label)}</button>`).join('')}
    </div>
    </div>
    <div class="dpanes card" id="dpanes_${id}">${isStaff ? photos + measure + stockPane : details + occasion + photos + measure + moneyPane + costs + materials + stockPane + client}</div>
    </div>`;
  dressTab(id, firstTab);
  briefLookToggle('od_');
  if (canEdit) wireDressPhotos(id);
  loadDressUpdates(id);
  if (seeMat) loadDressMaterials(id);
  if (isAdmin) loadDressPayments(id);
  if (costs) loadDressCosts(id);
  if (stockPane && typeof window.renderStockDressBlock === 'function') {
    renderStockDressBlock(document.getElementById('dcStock_' + id), id, { dressLabel: _dressStockLabel(id) });
  }
};

/* switch tab: panes stay in the DOM so their loaders keep working */
window.dressTab = (id, key) => {
  window._dressTab = key;
  const bar = document.getElementById('dtabs_' + id), panes = document.getElementById('dpanes_' + id);
  if (!bar || !panes) return;
  [...bar.children].forEach((b) => { b.classList.toggle('on', b.dataset.tab === key); b.setAttribute('aria-selected', String(b.dataset.tab === key)); });
  [...panes.children].forEach((p) => p.classList.toggle('on', p.dataset.pane === key));
  const rec = bar.closest('.dress-rec');
  if (rec) rec.classList.toggle('on-hero', key === rec.dataset.hero);
  // the chosen tab is slid to the middle and the edge fades redrawn: "nearest"
  // left it at the edge, under the fade, so Fees or Measurements looked cut off
  if (bar.parentElement) showActiveChip(bar.parentElement);
};

async function loadDressMaterials(id) {
  const box = document.getElementById('dmat_' + id); if (!box) return;
  try {
    const items = await GET('/api/dresses/' + id + '/purchases');
    const total = items.reduce((a, x) => a + (x.amount || 0), 0);
    // Tapping a material opens the invoice it came from, where it can be edited.
    box.innerHTML = items.length ? `<div class="lr-box">${items.map((x) => listRow({
      icon: 'receipt',
      title: x.item || '—',
      sub: `${x.vendor_name ? esc(x.vendor_name) + ' · ' : ''}${!x.vendor_name && x.shop ? esc(x.shop) + ' · ' : ''}${esc(fmtDay(x.invoice_date || x.created_at))}`,
      amount: money(x.amount),
      onclick: `openInvoiceFor(${Number(x.invoice_id)})`,
    })).join('')}
      ${listRow({ title: 'Total materials', amount: money0(total), cls: 'lr-total' })}</div>`
      : empty('No materials bought yet', 'spool', { sm: true, hint: 'Add the first invoice below' });
  } catch (e) { box.innerHTML = errorBlock(e, `loadDressMaterials(${Number(id)})`); }
}
/* From a dress, open the invoice a material came from. The purchases page may
   never have been visited, so the invoices and the dress list are fetched first. */
window.openInvoiceFor = async (invoiceId) => {
  if (!invoiceId) return;
  try {
    const [invoices, dresses] = await Promise.all([
      GET('/api/purchases'),
      window._allDressesForPurchase ? Promise.resolve(window._allDressesForPurchase) : GET('/api/dresses'),
    ]);
    window._purchases = invoices; window._allDressesForPurchase = dresses;
    if (pageAllowed('vendors') && !window._purVendors) window._purVendors = await GET('/api/vendors');
    if (!invoices.some((x) => x.id === invoiceId)) return toast('That invoice is gone', 'error');
    openPurchase(invoiceId);
  } catch (e) { toast(e.message, 'error'); }
};
/* Deposit or instalment, in one small badge. Old rows carry no word for it, and
   those are left bare rather than guessed at here — the database has already
   marked the earliest payment on each dress. */
function payBadge(k) {
  if (k === 'deposit') return pillHtml('Deposit', 'ok');
  if (k === 'payment') return pillHtml('Payment', 'muted');
  return '';
}
async function loadDressPayments(id) {
  const box = document.getElementById('dpay_' + id); if (!box) return;
  try {
    const pays = await GET('/api/dresses/' + id + '/payments');
    box.innerHTML = pays.length ? `<div class="lr-box">${pays.map((p) => listRow({
      avatar: p.image
        ? `<span class="lr-pic"><img src="${esc(mediaUrl(p.image))}" alt="" loading="lazy" onclick="lightbox(${jsq(mediaUrl(p.image))})"/></span>`
        : `<span class="lr-pic">${p.method === 'cash' ? ic('banknote') : ic('landmark')}</span>`,
      titleHtml: `${money(p.amount)} ${payBadge(p.kind)}`,
      sub: `${p.method === 'cash' ? 'Cash' : 'Transfer'} · ${esc(fmtDay(p.paid_at))}${p.note ? ' · ' + esc(p.note) : ''}`,
      end: iconBtn('trash', 'Delete this payment', `delDressPayment(${Number(p.id)},${Number(id)})`, 'plain danger'),
    })).join('')}</div>` : empty('No payments yet', 'banknote', { sm: true });
  } catch (e) { box.innerHTML = errorBlock(e, `loadDressPayments(${Number(id)})`); }
}
/* kept as a name, because notifications and old links still call it — it opens
   the one form there is now, with her dress already chosen */
window.addDressPayment = (id) => takePayment(id);
window.delDressPayment = (pid, id) => confirmDel('Delete this payment?', async () => { await DEL('/api/dress-payments/' + pid); refreshDress(id); });
async function loadDressUpdates(id) {
  const box = document.getElementById('dupd_' + id); if (!box) return;
  try {
    const ups = await GET('/api/dresses/' + id + '/updates');
    box.innerHTML = ups.length ? ups.map(renderUpdate).join('') : empty('No updates yet', 'message-circle', { sm: true });
    refreshNotifBadge(); // opening the thread marks this dress's notifications read
  } catch (e) { box.innerHTML = errorBlock(e, `loadDressUpdates(${Number(id)})`); }
}
function renderUpdate(u) {
  const studio = ['admin', 'manager', 'staff'].includes(u.author_role);
  return `<div class="upd ${studio ? 'upd-studio' : 'upd-client'}">
    <div class="upd-h">${esc(u.author_name || '')} · <span class="muted">${timeago(u.created_at)}</span></div>
    ${u.body ? `<div class="upd-b">${esc(u.body)}</div>` : ''}
    ${u.image ? `<img class="thumb upd-img" alt="" loading="lazy" src="${esc(mediaUrl(u.image))}" onclick="lightbox(${jsq(mediaUrl(u.image))})"/>` : ''}
  </div>`;
}
window.updateClient = (id) => formModal('Update for the client', [
  { name: 'body', label: 'Note', type: 'textarea' },
  { name: 'image', label: 'Photo (optional)', type: 'image' },
], async (d) => { await POST('/api/dresses/' + id + '/updates', d); toast('Sent to the client'); closeModal(); refreshDress(id); });
window.saveDressDetails = async (id) => {
  const name = document.getElementById('dName_' + id).value.trim();
  if (!name) return toast('Client name is required');
  const body = {
    customer_name: name,
    ...(document.getElementById('dPhone_' + id) ? { phone: document.getElementById('dPhone_' + id).value } : {}),
    delivery_date: document.getElementById('dDate_' + id).value,
    note: document.getElementById('dNote_' + id).value,
  };
  const priceEl = document.getElementById('dPrice_' + id);
  if (priceEl) body.price = Number(priceEl.value) || 0;
  await PUT('/api/dresses/' + id, body);
  toast('Changes saved'); refreshDress(id);
};

/* The figures under the price follow it as it is typed. They are worked out the
   same way the server works them out, so what is on screen while typing is what
   will be there once it is saved — and the Save button only shows itself once
   the number is no longer the one on file. */
window.dressPriceLive = (id) => {
  const el = document.getElementById('dPrice_' + id);
  const d = (window._dresses || []).find((x) => x.id === id);
  if (!el || !d) return;
  const price = Number(el.value) || 0;
  // every cost on the dress, as the server counts its profit
  const cost = d.total_cost != null ? d.total_cost : (d.material_cost || 0);
  const profit = (d.written_off ? (d.paid || 0) : price) - cost;
  const remaining = Math.max(0, price - (d.paid || 0));
  const p = document.getElementById('dProfit_' + id);
  const r = document.getElementById('dRemain_' + id);
  if (p) p.innerHTML = feeRow('Profit', profit, profit >= 0 ? 'ok' : 'bad', true, '', true);
  if (r) r.innerHTML = feeRow('Still to come', remaining, remaining ? 'warn' : 'ok');
  const save = document.getElementById('dPriceSave_' + id);
  if (save) save.style.display = price === (d.price || 0) ? 'none' : '';
};
window.undoDressPrice = (id) => {
  const d = (window._dresses || []).find((x) => x.id === id);
  const el = document.getElementById('dPrice_' + id);
  if (!d || !el) return;
  el.value = d.price || 0;
  dressPriceLive(id);
};
window.saveDressPrice = async (id) => {
  const el = document.getElementById('dPrice_' + id);
  if (!el) return;
  await PUT('/api/dresses/' + id, { price: Number(el.value) || 0 });
  toast('Price saved ✓');
  window._dressTab = 'money'; // stay where she was working
  refreshDress(id);
};

/* ---- Dress measurements editor + printable PDF sheet ---- */
window.openMeasurements = (id) => {
  const d = window._dresses.find((x) => x.id === id) || {};
  let m = {}; try { m = JSON.parse(d.measurements || '{}'); } catch (e) {}
  window._measImg = d.measure_image || null;
  const canEdit = canApp('dresses', 'edit') && seesClientsUI(); // as the server's dress desk; else view-only
  const ro = canEdit ? '' : ' readonly';
  const who = !seesClientsUI() ? 'Dress #' + id : esc(d.customer_name || '');
  modal(`<h3>Measurements — ${who}</h3>
    ${canEdit ? '' : '<p class="hint">Read and print. Only the studio changes a measurement.</p>'}
    <div class="grid g2">${MEASURE_FIELDS.map(([k, l]) => `<div><label>${l}</label><input id="ms_${k}" type="number" inputmode="decimal" step="0.5" value="${m[k] != null ? m[k] : ''}"${ro} /></div>`).join('')}
      <div><label>Fit</label><select id="ms_fit" ${canEdit ? '' : 'disabled'}><option value="">—</option>${['Slim', 'Front', 'Back'].map((o) => `<option ${m.fit === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
    </div>
    <label>Note</label><textarea id="ms_note"${ro}>${esc(d.measure_note || '')}</textarea>
    ${canEdit ? `<div class="pane-act photo-pick"><button class="btn ghost sm" onclick="pickMeasImg()">${ic('camera', 16, 'ic-lead')}Reference photo</button><span class="hint" id="msImgLbl">${d.measure_image ? 'Selected ✓' : 'None'}</span></div>` : (d.measure_image ? `<div class="ref pane-act"><img class="thumb ref-img" alt="" src="${esc(mediaUrl(d.measure_image))}" onclick="lightbox(${jsq(mediaUrl(d.measure_image))})"/></div>` : '')}
    ${sheetFoot(`<button class="btn sec" onclick="printMeasurements(${id})">${ic('printer', 16, 'ic-lead')}PDF</button>${canEdit ? `<button class="btn" onclick="saveMeasurements(${id})">Save</button>` : ''}`)}`);
};
window.pickMeasImg = () => pickImage((b64) => { window._measImg = b64; const el = document.getElementById('msImgLbl'); if (el) el.textContent = 'Selected ✓'; });
window.saveMeasurements = async (id) => {
  const m = {}; MEASURE_FIELDS.forEach(([k]) => { const v = document.getElementById('ms_' + k).value; if (v !== '') m[k] = Number(v); });
  m.fit = document.getElementById('ms_fit').value;
  await PUT('/api/dresses/' + id, { measurements: m, measure_note: document.getElementById('ms_note').value, measure_image: window._measImg });
  toast('Measurements saved'); window._dresses = await GET('/api/dresses'); closeModal();
};
window.printMeasurements = (id) => {
  const d = window._dresses.find((x) => x.id === id) || {};
  const vals = {}; MEASURE_FIELDS.forEach(([k]) => { const el = document.getElementById('ms_' + k); vals[k] = el ? el.value : ''; });
  const fit = (document.getElementById('ms_fit') || {}).value || '';
  const note = (document.getElementById('ms_note') || {}).value || '';
  const img = window._measImg;
  const rows = MEASURE_FIELDS.map(([k, l]) => `<tr><td>${l}</td><td>${esc(vals[k]) || '—'}</td></tr>`).join(''); // typed text, never markup
  // The sheet goes to whoever is cutting; for staff it names the dress, not her.
  const who = !seesClientsUI() ? 'Dress #' + id : esc(d.customer_name || '—');
  const html = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>Measurements — ${who}</title>
  <style>
    ${PRINT_COLOURS}
    html,body{background:var(--paper)}
    body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:var(--ink);padding:32px;max-width:760px;margin:auto}
    .head{text-align:center;border-bottom:3px solid var(--primary);padding-bottom:14px;margin-bottom:18px}
    .brand{font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:700;letter-spacing:3px;color:var(--primary)}
    .sub{color:var(--sub);font-size:11px;letter-spacing:4px;text-transform:uppercase;margin-top:4px}
    .meta{display:flex;gap:20px;flex-wrap:wrap;justify-content:space-between;margin:0 4px 16px;font-size:14px}
    table{width:100%;border-collapse:collapse;border-radius:10px;overflow:hidden}
    td{border:1px solid var(--cell-line);padding:10px 14px;font-size:15px}
    td:first-child{background:var(--cell-head);font-weight:700;width:60%;color:var(--primary-ink)}
    .note{margin-top:16px;background:var(--note-bg);border:1px solid var(--cell-line);border-radius:10px;padding:12px;font-size:14px}
    .ref{margin-top:18px;text-align:center}.ref img{max-width:320px;border-radius:12px;border:1px solid var(--cell-line)}
    @media print{body{padding:6px}}
  </style></head><body>
    <div class="head"><div class="brand">DALIA BASSEL</div><div class="sub">Haute Couture · Measurements Sheet</div></div>
    <div class="meta"><div><b>${!seesClientsUI() ? 'Dress' : 'Client'}:</b> ${who}</div><div><b>Delivery:</b> ${d.delivery_date ? dt(d.delivery_date) : '—'}</div><div><b>Fit:</b> ${esc(fit || '—')}</div></div>
    <table>${rows}</table>
    ${note ? `<div class="note"><b>Note:</b> ${esc(note)}</div>` : ''}
    ${img ? `<div class="ref"><div style="font-weight:700;margin-bottom:6px">Reference</div><img src="${img.startsWith('data:') ? img : mediaUrl(img)}"></div>` : ''}
    <scr` + `ipt>window.onload=function(){setTimeout(function(){window.print()},400)}</scr` + `ipt>
  </body></html>`;
  const w = window.open('', '_blank');
  if (!w) return toast('Allow pop-ups to print');
  w.document.write(html); w.document.close();
};

/* ============ DRESS MATERIAL PURCHASES (invoices with dress-linked items) ============ */
/* Stock (stock.js draws both): the list is a tab of Purchases for whoever buys,
   an icon of its own for staff; one material opens on a page of its own. The
   arrows look the functions up when the page opens, so the load order of the
   two files does not matter. */
PAGES.stock = (c) => window.stockListPage(c);
PAGES.stockitem = (c) => window.stockItemPage(c);
PAGES.purchases = async (c) => {
  if (noRight(c, 'purchases')) return;
  // The dress list only names which dress an item was for. Someone with
  // Purchases but no Dresses right still gets her invoices, just without names.
  const [invoices, dresses, vendors] = await Promise.all([GET('/api/purchases'), (canApp('dresses', 'view') ? GET('/api/dresses') : Promise.resolve([])), (pageAllowed('vendors') ? GET('/api/vendors') : Promise.resolve([]))]);
  window._allDressesForPurchase = dresses;
  window._purchases = invoices;
  window._purVendors = vendors;
  const f = window._purMonth || '';
  // newest invoice first — they arrive in the order they were typed in, which is
  // no order at all once a month has been caught up on out of sequence
  const byDate = (a, b) => String(b.invoice_date || b.created_at || '').localeCompare(String(a.invoice_date || a.created_at || ''));
  invoices.sort(byDate);
  const list = f ? invoices.filter((inv) => ((inv.invoice_date || inv.created_at || '').slice(0, 7) === f)) : invoices;
  const total = list.reduce((a, inv) => a + (inv.total || 0), 0);
  const items = list.reduce((a, inv) => a + (inv.lines ? inv.lines.length : 0), 0);
  c.innerHTML = pageHead('Purchases', 'receipt') +
    kpis([
      [`${f ? monthLabel(f) : 'All-time'} spent`, money0(total), total ? 'cost' : ''],
      // one label for one figure: "Invoices · 39 items" over "38" read as a mismatch
      ['Invoices', String(list.length), ''],
      ['Items', String(items), ''],
    ]) +
    `<button class="btn list-add" onclick="newPurchase()">＋ New purchase (invoice)</button>
    ${monthChips(invoices.map((inv) => inv.invoice_date || inv.created_at), f, 'setPurMonth')}
    <div class="pu-list">${list.length ? list.map((inv) => {
      const n = inv.lines ? inv.lines.length : 0;
      // the date first, then who it is from, then what it was and which dress it
      // went on — the order somebody reads an invoice in
      return `<div class="card pu-card" onclick="openPurchase(${inv.id})">
      <div class="inv-head">
        ${inv.image ? `<img class="inv-scan" src="${esc(mediaUrl(inv.image))}" alt=""/>` : ('<div class="inv-scan pu-noscan">' + ic('receipt') + '</div>')}
        <div class="inv-who">
          <div class="inv-name"><span class="inv-date">${esc(fmtDay(inv.invoice_date || inv.created_at))}</span><bdi>${esc(inv.vendor_name || inv.shop || 'Shop')}</bdi></div>
          <div class="inv-meta">${n} item${n === 1 ? '' : 's'}${inv.note ? ` · <bdi>${esc(inv.note)}</bdi>` : ''}${inv.paid_by_name ? ` · <bdi>${esc(inv.paid_by_name)}</bdi>` : ''}</div>
        </div>
        <div class="inv-total">${money(inv.total)}</div>
        <span class="lr-chev" aria-hidden="true">›</span>
      </div>
      ${n ? `<div class="inv-lines">${inv.lines.map((li) => `<div class="inv-line">
        <span class="inv-item"><bdi>${esc(li.item || '—')}</bdi></span>
        ${li.stock_item_id ? `<span class="inv-for">${ic('package', 16, 'ic-lead')}To stock</span>`
          : li.dress_name ? `<span class="inv-for">${ic('dress', 16, 'ic-lead')}<bdi>${esc(li.dress_name)}</bdi></span>` : '<span class="inv-for none">no dress</span>'}
        ${n > 1 ? `<span class="inv-amt">${money(li.amount)}</span>` : ''}</div>`).join('')}</div>` : ''}
    </div>`; }).join('') : empty(f ? 'No purchases this month' : 'No purchases yet', 'receipt')}</div>`;
};
window.setPurMonth = (m) => { window._purMonth = m; go('purchases'); };
window.setExpMonth = (m) => { window._expMonth = m; go('expenses'); };
window.openPurchase = async (id) => {
  const inv = (window._purchases || []).find((x) => x.id === id);
  if (!inv) return;
  if (!window._allDressesForPurchase) window._allDressesForPurchase = await GET('/api/dresses');
  modal(`<h3>${esc(inv.vendor_name || inv.shop || 'Purchase')}</h3>
    <div class="sub muted">${esc(fmtDay(inv.invoice_date || inv.created_at))} · Total ${money(inv.total)}</div>
    ${inv.note ? `<div class="hint">${esc(inv.note)}</div>` : ''}
    <div class="pane-act"><button class="btn ghost sm" onclick="editPurchase(${id})">${ic('pen', 16, 'ic-lead')}Edit shop, date & note</button></div>
    ${(window._purVendors && window._purVendors.length) ? `<label>Vendor</label>
      <select id="pv_${id}" onchange="setPurchaseVendor(${id},this.value)"><option value="">— none —</option>${window._purVendors.map((v) => `<option value="${v.id}" ${inv.vendor_id === v.id ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>` : ''}
    <div class="sec-title">Invoice</div>
    ${inv.image
      ? `<img class="inv-photo" alt="" src="${esc(mediaUrl(inv.image))}" onclick="lightbox(${jsq(mediaUrl(inv.image))},${jsq(inv.shop || '')})"/>
         <div class="pane-act"><button class="btn ghost sm" onclick="addPurchaseImg(${id})">${ic('camera', 16, 'ic-lead')}Replace invoice photo</button></div>`
      : `${empty('No invoice photo yet', 'camera', { sm: true, action: `<button class="btn ghost sm" onclick="addPurchaseImg(${id})">${ic('camera', 16, 'ic-lead')}Add invoice photo</button>` })}`}
    <div class="sec-title">Items</div>
    <p class="hint">Each item counts as material cost on the dress named here. Edit the name or the amount, move it to another dress, or take it off. An item bought to stock is on no dress: it costs a dress only when it is used on one.</p>
    <div class="pl-box" id="plines_${id}">${inv.lines.map((li) => purchaseLineRow(li, id)).join('') || empty('No items on this invoice', 'spool', { sm: true })}</div>
    <div class="pane-act"><button class="btn ghost sm" onclick="addInvoiceLine(${id})">＋ Add item</button></div>
    ${listRow({ title: 'Total', amount: money(inv.total), cls: 'lr-total' })}
    ${sheetFoot(`<button class="btn sec" onclick="closeModal()">Close</button><button class="btn danger" onclick="delPurchase(${id})">Delete purchase</button>`)}`);
};
/* One item on an invoice: its name and amount are editable in place, and the
   select moves it to whichever dress it was really bought for. */
function purchaseLineRow(li, invId) {
  // Bought into stock: the material, how much and at what price. No dress and
  // no Split — it reaches a dress only through "Use from stock". Changing the
  // amount or price re-prices the shelf (the server refuses it, or taking the
  // line off, once more has been used than would be left).
  if (li.stock_item_id) {
    const u = window.stockUnitWord ? stockUnitWord(li.unit, 2) : (li.unit || '');
    return `<div class="pl-row pl-stock" data-line="${li.id}">
    <div class="pl-sk-h">${ic('package', 18, 'ic-lead')}<span class="pl-sk-n"><bdi dir="auto">${esc(li.stock_item_name || li.item || 'Material')}</bdi>${li.stock_item_name && li.stock_item_variant ? ` · <bdi dir="auto">${esc(li.stock_item_variant)}</bdi>` : ''}<small>To stock${Number(li.unit_price) >= 0 && li.unit_price != null ? ` · ${esc(moneyText(Math.round(Number(li.unit_price) * 100) / 100))}/${esc(window.stockUnitWord ? stockUnitWord(li.unit, 1) : (li.unit || ''))}` : ''}</small></span><b class="pl-sk-a">${money(li.amount)}</b></div>
    <div class="pl-fields pl-sk-f">
      <label class="pl-sk-l">Qty<span class="sk-num"><input value="${esc(String(li.qty ?? ''))}" type="number" inputmode="decimal" min="0" step="any" aria-label="Quantity" id="li_qty_${li.id}" /><span class="sk-u">${esc(u)}</span></span></label>
      <label class="pl-sk-l">Paid in total<span class="sk-num"><input value="${esc(String(li.amount ?? ''))}" type="number" inputmode="decimal" min="0" step="any" aria-label="Paid in total" id="li_amt_${li.id}" /><span class="sk-u">${esc(_cur())}</span></span></label>
    </div>
    <div class="pl-acts">
      <button class="btn sec sm" onclick="saveStockLine(${li.id},${invId})">Save item</button>
      ${iconBtn('trash', 'Take this item off (and off the shelf)', `delInvoiceLine(${Number(li.id)},${Number(invId)})`, 'plain danger')}
    </div></div>`;
  }
  return `<div class="pl-row" data-line="${li.id}">
    <div class="pl-fields">
      <input value="${esc(li.item || '')}" placeholder="Item" aria-label="Item" id="li_item_${li.id}" />
      <input value="${li.amount || 0}" type="number" inputmode="decimal" aria-label="Amount" id="li_amt_${li.id}" />
    </div>
    <select id="li_dress_${li.id}">
      <option value="">— not on a dress —</option>
      ${(window._allDressesForPurchase || []).map((d) => `<option value="${d.id}" ${d.id === li.dress_id ? 'selected' : ''}>${esc(dressOptionLabel(d))}</option>`).join('')}
    </select>
    <div class="pl-acts">
      <button class="btn sec sm" onclick="saveInvoiceLine(${li.id},${invId})">Save item</button>
      ${(li.amount || 0) > 0 && canApp('purchases', 'edit') ? `<button class="btn ghost sm" title="Share it over several dresses" onclick="openLineSplit(${li.id},${invId},0)">${ic('scissors', 16, 'ic-lead')}Split</button>` : ''}
      ${iconBtn('trash', 'Take this item off', `delInvoiceLine(${Number(li.id)},${Number(invId)})`, 'plain danger')}
    </div></div>`;
}
window.saveInvoiceLine = async (lineId, invId) => {
  const item = document.getElementById('li_item_' + lineId).value;
  const amount = Number(document.getElementById('li_amt_' + lineId).value) || 0;
  const dress = document.getElementById('li_dress_' + lineId).value;
  try {
    await PUT('/api/purchase-lines/' + lineId, { item, amount, dress_id: dress ? Number(dress) : null });
    toast('Item saved ✓');
    window._purchases = await GET('/api/purchases'); openPurchase(invId);
  } catch (e) { toast(e.message, 'error'); }
};
// What was paid is the truth: the line keeps the amount typed, and the price
// per unit is worked out from it (amount / qty) on the server.
window.saveStockLine = async (lineId, invId) => {
  const qty = Number(document.getElementById('li_qty_' + lineId).value);
  const amtRaw = document.getElementById('li_amt_' + lineId).value;
  const amount = Number(amtRaw);
  if (!(qty > 0)) return toast('How much was bought?', 'error');
  if (amtRaw === '' || !(amount >= 0)) return toast('What was paid in total', 'error');
  try {
    await PUT('/api/purchase-lines/' + lineId, { qty, amount: Math.round(amount * 100) / 100 });
    if (window._sk) window._sk.at = 0;
    toast('Item saved ✓');
    window._purchases = await GET('/api/purchases'); openPurchase(invId);
  } catch (e) { toast(e.message, 'error'); }
};
window.delInvoiceLine = (lineId, invId) => confirmDel('Take this item off the invoice?', async () => {
  await DEL('/api/purchase-lines/' + lineId);
  toast('Item removed'); window._purchases = await GET('/api/purchases'); openPurchase(invId);
});
window.addInvoiceLine = (invId) => formModal('Add an item', [
  { name: 'item', label: 'What was bought', required: true, placeholder: 'Swiss tulle, 9.5m' },
  { name: 'amount', label: 'Amount', type: 'number', required: true },
  { name: 'dress_id', label: 'For which dress', type: 'select',
    options: [{ value: '', label: '— not on a dress —' }, ...(window._allDressesForPurchase || []).map((d) => ({ value: d.id, label: dressOptionLabel(d) }))] },
], async (d) => {
  await POST('/api/purchases/' + invId + '/lines', d);
  toast('Item added ✓'); closeModal();
  window._purchases = await GET('/api/purchases'); openPurchase(invId);
});
/* The invoice's own details — which shop, when, and the note on it. */
window.editPurchase = (id) => {
  const inv = (window._purchases || []).find((x) => x.id === id); if (!inv) return;
  formModal('Edit the invoice', [
    { name: 'shop', label: 'Shop name', value: inv.shop || '' },
    { name: 'invoice_date', label: 'Invoice date', type: 'date', value: (inv.invoice_date || '').slice(0, 10) },
    { name: 'note', label: 'Note', value: inv.note || '' },
  ], async (d) => {
    await PUT('/api/purchases/' + id, d);
    toast('Invoice saved ✓'); closeModal();
    window._purchases = await GET('/api/purchases'); openPurchase(id);
  });
};
window.setPurchaseVendor = async (id, vid) => { await PUT('/api/purchases/' + id, { vendor_id: Number(vid) || null }); toast('Vendor saved'); window._purchases = await GET('/api/purchases'); const inv = window._purchases.find((x) => x.id === id); if (inv) window._purVendors = await GET('/api/vendors'); };
window.addPurchaseImg = (id) => pickImage(async (b64) => { await PUT('/api/purchases/' + id, { image: b64 }); toast('Invoice photo saved'); window._purchases = await GET('/api/purchases'); openPurchase(id); });

/* ============ EXPENSES (entries · analysis · vendors · types) ============ */
/* A salary's note carries the month it is for — "نور عادل · 2026-09 salary" —
   and the date beside it on the line already says the same thing. Shown whole,
   every wage in the list ran to two lines. The stored note is left alone: the
   duplicate check reads it. */
function costNote(e) {
  if (!e.note) return '';
  if (!e.salary_payment_id) return e.note;
  return String(e.note)
    .replace(/\d{4}-\d{2}|\d{2}-\d{4}/g, '')
    .replace(/\bsalary\b/i, '')
    .replace(/\s*·\s*·\s*/g, ' · ')
    .replace(/^[\s·]+|[\s·]+$/g, '')
    .trim();
}
/* ============ EVERYTHING THE STUDIO SPENDS ============
   The two halves of the spending — fabric bought for a dress, and what the
   studio itself costs — added up in one place, and split the way the money
   really left: out of the bank, or out of cash somebody is holding. Nothing
   here is a new figure; it is the same invoices and costs, read as totals. */
PAGES.expsum = async (c) => {
  if (noRight(c, 'expsum')) return;
  const [invoices, costs] = await Promise.all([GET('/api/purchases'), GET('/api/expenses')]);
  // today, this week, a month, or the whole book — today unless he says otherwise
  const key = window._expSumMonth === undefined ? 'today' : window._expSumMonth;
  const r = (key === 'today' || key === 'week') ? rangeFor(key === 'week' ? 'week' : 'today') : null;
  const inM = (d) => {
    const day = String(d || '').slice(0, 10);
    if (r) return day >= r.from && day <= r.to;
    if (!key) return true;                       // all time
    return day.slice(0, 7) === key;              // one month
  };
  const when = key === 'today' ? 'Today' : key === 'week' ? 'This week' : key ? monthLabel(key) : 'All time';
  const invs = invoices.filter((i) => inM(i.invoice_date || i.created_at));
  const exps = costs.filter((e) => inM(e.date || e.created_at));
  const sum = (rows, f) => rows.reduce((a, x) => a + (f(x) || 0), 0);
  const mat = sum(invs, (i) => i.total);
  const run = sum(exps, (e) => e.amount);
  const total = mat + run;
  const isCash = (x) => !!x.paid_by;
  const bank = sum(invs.filter((i) => !isCash(i)), (i) => i.total) + sum(exps.filter((e) => !isCash(e)), (e) => e.amount);
  const cash = total - bank;
  // what it went on: the dress fabric in one line, then every heading used
  const byType = {};
  exps.forEach((e) => { const t = e.type || 'Other'; byType[t] = (byType[t] || 0) + (e.amount || 0); });
  const rows = [...(mat ? [['Dress materials', mat]] : []), ...Object.entries(byType)]
    .sort((a, b) => b[1] - a[1]);
  // and whose cash it was
  const byHand = {};
  const hand = (x) => x.paid_by_name || 'Somebody';
  invs.filter(isCash).forEach((i) => { byHand[hand(i)] = (byHand[hand(i)] || 0) + (i.total || 0); });
  exps.filter(isCash).forEach((e) => { byHand[hand(e)] = (byHand[hand(e)] || 0) + (e.amount || 0); });
  const hands = Object.entries(byHand).sort((a, b) => b[1] - a[1]);
  const months = [...new Set([...invoices.map((i) => i.invoice_date || i.created_at),
    ...costs.map((e) => e.date || e.created_at)].filter(Boolean).map((d) => String(d).slice(0, 7)))].sort().reverse();
  // each line's share of the whole, so a figure is read against the rest
  const bar = (v) => total ? Math.max(1, Math.round((v / total) * 100)) : 0;
  c.innerHTML = `<p class="hint page-intro">Everything the studio spent — dress materials and the studio's own costs together.</p>
    ${chipsBar([['today', 'Today'], ['week', 'This week'], ...months.slice(0, 11).map((m) => [m, monthShort(m)]), ['', 'All time']], key, 'setExpSumMonth')}
    <div class="fee-list">
      <div class="fee-row big"><span class="fee-k">${esc(when)}</span>
        <span class="fee-v ${total ? 'cost' : 'muted'}">${money0(total)}</span></div>
      <div class="fee-row"><span class="fee-k">${ic('landmark', 16, 'ic-lead')}From the bank</span>
        <span class="fee-v">${money0(bank)} <i>${bar(bank)}%</i></span></div>
      <div class="fee-row cash"><span class="fee-k">${ic('banknote', 16, 'ic-lead')}Cash in hand</span>
        <span class="fee-v">${money0(cash)} <i>${bar(cash)}%</i></span></div>
    </div>
    ${r ? `<div class="hint page-intro">${r.from === r.to ? esc(fmtDay(r.from)) : esc(fmtDay(r.from)) + ' → ' + esc(fmtDay(r.to))}</div>` : ''}
    <div class="sec-title sm">What it went on</div>
    ${rows.length ? `<div class="fee-list">${rows.map(([t, v]) => `
      <div class="fee-row"><span class="fee-k">${esc(t)}</span>
        <span class="fee-v">${money0(v)} <i>${bar(v)}%</i></span></div>`).join('')}</div>`
    : empty(`Nothing spent ${key === 'today' ? 'today' : key === 'week' ? 'this week' : 'in this stretch'}`, 'receipt', { sm: true })}
    ${hands.length ? `<div class="sec-title sm">Whose cash it was</div>
      <div class="fee-list">${hands.map(([n, v]) => `
        <div class="fee-row"><span class="fee-k">${ic('banknote', 16, 'ic-lead')}${esc(n)}</span><span class="fee-v">${money0(v)}</span></div>`).join('')}</div>` : ''}
    <div class="act2">
      <button class="btn sec sm" onclick="groupTab('spending','purchases')">${ic('receipt', 16, 'ic-lead')}The invoices</button>
      <button class="btn sec sm" onclick="groupTab('spending','expenses')">${ic('home', 16, 'ic-lead')}The studio costs</button>
    </div>`;
};
window.setExpSumMonth = (m) => { window._expSumMonth = m; go('spending'); };
PAGES.expenses = async (c) => {
  if (noRight(c, 'expenses')) return;
  const [expenses, vendors, types, purchases] = await Promise.all([GET('/api/expenses'), GET('/api/vendors'), GET('/api/expense-types'), GET('/api/purchases'), loadFloatHolders()]);
  // vendors are still read for the New expense form's dropdown
  window._expRef = { vendors, types }; window._expenses = expenses;
  // which dress a cost is on is named in the list, so the open dresses are read too
  const dressOn = canApp('dresses', 'view');
  if (dressOn) await loadLogDresses();
  const tab = window._expTab || 'entries';
  const tabs = [['entries', 'All costs', 'home'], ['analysis', 'Analysis', 'bar-chart'], ['types', 'Types', 'tag']];
  let inner = '';
  if (tab === 'entries') {
    const ef = window._expMonth || '';
    const pf = window._expPaid || ''; // '' all · 'bank' · a float holder's id
    expenses.sort((a, b) => String(b.date || b.created_at || '').localeCompare(String(a.date || a.created_at || '')));
    const mlist = ef ? expenses.filter((e) => String(e.date || e.created_at || '').slice(0, 7) === ef) : expenses;
    const elist = pf === 'bank' ? mlist.filter((e) => !e.paid_by)
      : pf ? mlist.filter((e) => String(e.paid_by) === String(pf)) : mlist;
    const etotal = elist.reduce((a, e) => a + (e.amount || 0), 0);
    const holders = window._floatHolders || [];
    // each chip totals the month, not the chip already chosen — otherwise
    // picking one makes the others read zero
    const sumWhere = (x) => mlist.filter(x).reduce((a, e) => a + (e.amount || 0), 0);
    // The same salary sent twice sits here twice, and the studio costs carry it
    // twice with it. Two salary costs for the same person and the same month is
    // never right, so they are named rather than left to be spotted.
    const salCount = {};
    expenses.forEach((e) => { if (e.salary_payment_id && e.note) salCount[e.note] = (salCount[e.note] || 0) + 1; });
    const dupNotes = Object.keys(salCount).filter((k) => salCount[k] > 1);
    const dupTotal = expenses.filter((e) => dupNotes.includes(e.note)).reduce((a, e) => a + (e.amount || 0), 0);
    // One headline figure, one "＋ New cost" with "Several" beside it, and one
    // row of month chips that ends in a single Filter chip: where the money came
    // from used to be a second row of chips, and the head of this screen was
    // taller than the costs it was heading.
    const paidOpts = [
      { key: '', label: 'From anywhere', icon: 'repeat' },
      { key: 'bank', label: 'The bank', icon: 'landmark', sum: sumWhere((e) => !e.paid_by) },
      ...holders.map((h) => ({ key: String(h.id), label: `${h.name}'s cash`, icon: 'banknote', sum: sumWhere((e) => String(e.paid_by) === String(h.id)) })),
    ];
    // the Filter sheet reads these when it opens, so it shows the same totals
    window._expPaidOpts = paidOpts;
    const fchip = filterChip(pf ? ((paidOpts.find((o) => o.key === String(pf)) || {}).label || 'Filter') : 'Filter', pf ? 1 : 0, 'openExpPaid()');
    const mchips = monthChips(expenses.map((e) => e.date || e.created_at), ef, 'setExpMonth');
    const paidName = (e) => (e.paid_by_name ? `<bdi>${esc(e.paid_by_name)}</bdi>` : 'Bank');
    const dressBit = (e) => ((e.dress_shares || []).length
      ? ` · ${esc(e.dress_shares.length === 1 ? dressLabelById(e.dress_shares[0].dress_id) : e.dress_shares.length + ' dresses')}${(e.dress_assigned || 0) < (e.amount || 0) - 0.004 ? ' (' + money0(e.dress_assigned) + ')' : ''}`
      : '');
    const costRow = (e) => {
      const head = [e.type, e.vendor_name].filter(Boolean).join(' · ') || costNote(e) || 'Studio cost';
      const note = costNote(e) && head !== costNote(e) ? ' · ' + esc(costNote(e)) : '';
      // the row's three little icons (dress, move, delete) are one "•••" now;
      // a wage only ever has the one way off, and it says what it does
      const actions = e.salary_payment_id
        ? [{ label: 'Drop this salary record', icon: 'briefcase', danger: true, hint: 'It comes off her salary record too',
          onclick: `dropSalaryCost(${Number(e.salary_payment_id)},${jsq(String(e.note || 'this salary'))})` }]
        : [
          dressOn && canDressCost(e) ? { label: 'Which dress is it for?', icon: 'dress', onclick: `expenseDresses(${Number(e.id)})` } : null,
          { label: 'Move to Purchases', icon: 'arrow-up-right', onclick: `moveCostToPurchase(${Number(e.id)})` },
          { label: 'Delete', icon: 'trash', danger: true, onclick: `delExpense(${Number(e.id)})` },
        ].filter(Boolean);
      return listRow({
        avatar: e.image
          ? `<span class="lr-pic"><img src="${esc(mediaUrl(e.image))}" alt="" loading="lazy" onclick="event.stopPropagation();lightbox(${jsq(mediaUrl(e.image))})"/></span>`
          : `<span class="lr-pic">${e.salary_payment_id ? ic('briefcase') : ic('home')}</span>`,
        title: head,
        // the month is the section's heading, so the row says only the day
        sub: `${esc(fmtWeekday(e.date || e.created_at))} · ${paidName(e)}${note}${dressBit(e)}`,
        amount: money(e.amount),
        actions,
        cls: dupNotes.includes(e.note) ? 'dup' : '',
      });
    };
    inner = figHero(`${ef ? monthLabel(ef) : 'All time'} · ${elist.length} cost${elist.length === 1 ? '' : 's'}`, money0(etotal), 'Rent, bills, wages — not fabric for a dress')
      + `<div class="btn-row">
        <button class="btn" onclick="addExpense()">＋ New cost</button>
        <button class="btn sec" onclick="go('bulkcosts')">Several</button></div>
      ${/* the ⚙ Filter chip goes first: at the end of a long row of months it
           sat off-screen and was only found after a long sideways slide */ ''}
      ${mchips ? mchips.replace(/^(<div class="filters[^"]*">)/, '$1' + fchip) : `<div class="filters">${fchip}</div>`}
      ${dupNotes.length ? `<div class="card dup-warn">
        <div class="nm">${ic('alert', 16, 'ic-lead')}${dupNotes.length} salar${dupNotes.length === 1 ? 'y was' : 'ies were'} sent more than once</div>
        <div class="sub">${money0(dupTotal)} is counted here, where only part of it was really paid out.</div>
        <div class="pane-act"><button class="btn" onclick="go('dupsalaries')">Sort these out ›</button></div>
      </div>` : ''}
      ${/* one section a month — its name, how many and what they came to —
           held under the top bar while its costs scroll past */ ''}
      ${elist.length ? listSections(elist, { date: (e) => e.date || e.created_at, amount: (e) => e.amount, row: costRow, cls: 'card list exp-list' })
        : empty(ef || pf ? 'Nothing matches this filter' : 'Nothing here yet', 'home')}
      ${pf ? '' : await stockWriteoffsBlock(ef)}`;
  } else if (tab === 'analysis') {
    const byMonth = {};
    const addTo = (m, t, amt) => { byMonth[m] = byMonth[m] || { total: 0, types: {} }; byMonth[m].total += amt; byMonth[m].types[t] = (byMonth[m].types[t] || 0) + amt; };
    expenses.forEach((e) => { const m = (e.date || e.created_at || '').slice(0, 7); if (m) addTo(m, e.type || 'Other', e.amount || 0); });
    purchases.forEach((p) => { const m = (p.invoice_date || p.created_at || '').slice(0, 7); if (m) addTo(m, 'Dress materials', p.total || 0); });
    const months = Object.keys(byMonth).sort().reverse();
    // one card a month: the month and its total as the head row, then each
    // heading under it — totals, so whole pounds
    inner = months.length ? months.map((m) => { const d = byMonth[m]; const ts = Object.entries(d.types).sort((a, b) => b[1] - a[1]);
      return `<div class="card list">${listRow({ title: fmtMonth(m), sub: 'Total spent', amount: money0(d.total), amountCls: 'cost', cls: 'lr-head' })}
        ${ts.map(([t, a]) => listRow({ title: t, amount: money0(a), cls: 'lr-sub' })).join('')}</div>`;
    }).join('') : empty('No spending data yet', 'bar-chart');
  } else {
    inner = `<button class="btn list-add" onclick="addExpType()">＋ Add a type of cost</button>
      <p class="hint page-intro">Rent, electricity, marketing, repairs — the headings a studio cost can be filed under.</p>
      ${types.length ? `<div class="card list">${types.map((t) => listRow({
        icon: 'tag', title: t.name,
        end: iconBtn('trash', 'Delete this type', `delExpType(${Number(t.id)})`, 'plain danger'),
      })).join('')}</div>` : empty('No types yet', 'tag')}`;
  }
  // All costs / Analysis / Types are parts of the screen, so they are tabs;
  // chips are kept for the filters under them. On All costs the line about
  // what a studio cost is sits in the headline figure instead.
  c.innerHTML = pageHead('Studio costs', 'home') +
    tabsBar(tabs, tab, 'expTab') +
    (tab === 'entries' ? '' : '<p class="hint page-intro">Rent, bills, wages — not fabric for a dress.</p>') + inner;
};
window.expTab = (t) => { window._expTab = t; go('expenses'); };
/* Stock written off (count fixes: waste, lost, returned to shop, counted
   wrong; found extra comes back as a minus) and stock that was on a dress
   since deleted. Accounting: this is a STUDIO cost, never a dress cost — but
   it is not cash. The money left when the material was bought (that purchase
   is in Purchases, the vendor's spend and whoever paid's float), so it is
   NOT added to the cash total above or to any float; it is shown here on its
   own, and the books count it once, in what the studio is worth. Hidden when
   filtering by who paid (nobody paid anything for a write-off). */
async function stockWriteoffsBlock(month) {
  if (!canApp('finance', 'view')) return '';
  let w;
  try { w = await GET('/api/stock/writeoffs' + (month ? '?month=' + encodeURIComponent(month) : '')); } catch (e) { return ''; }
  if (!w || !(w.rows || []).length) return '';
  const uw = window.stockUnitWord || ((u) => u);
  const fq = (q) => Number(q || 0).toLocaleString('en-US', { maximumFractionDigits: 3 });
  const why = { waste: 'Waste', lost: 'Lost', returned: 'Returned to shop', counted_wrong: 'Counted wrong before', found_extra: 'Found extra' };
  return `<div class="sec-title sm sk-wo-h"><span>Stock written off · ${money0(w.total)}</span><span class="hint">not cash</span></div>
    <div class="card list sk-wo">${w.rows.map((r) => listRow({
      icon: 'scale',
      titleHtml: `<bdi dir="auto">${esc(r.item)}</bdi>${r.variant ? ` · <bdi dir="auto">${esc(r.variant)}</bdi>` : ''}`,
      sub: [`${r.qty < 0 ? '+' : ''}${fq(Math.abs(r.qty))} ${esc(uw(r.unit, Math.abs(r.qty)))}`,
        r.kind === 'adjust' ? esc(why[r.reason] || r.reason || 'Count fix') : 'Used on a dress since deleted',
        fmtDay(r.date), r.by_name ? `<bdi dir="auto">${esc(r.by_name)}</bdi>` : ''].filter(Boolean).join(' · '),
      amount: money(r.value),
    })).join('')}</div>
    <p class="hint">Material bought earlier and gone from the shelf. Its money left when it was bought (see Purchases), so it is not in the costs above or anybody's cash; it counts as a studio cost, never on a dress.</p>`;
}
/* The "⚙ Filter" chip: where the money came from, in a small sheet. The same
   choices the old chip row offered, each with the month's total, and the same
   setExpPaid() behind them. */
window.openExpPaid = () => {
  const pf = String(window._expPaid || '');
  actionSheet((window._expPaidOpts || []).map((o) => ({
    label: o.label, icon: o.icon, on: o.key === pf,
    hint: o.sum != null ? money0Text(o.sum) : '',
    onclick: `setExpPaid(${jsq(o.key)})`,
  })), { title: 'Paid from' });
};

/* ============ A STACK OF INVOICES, IN ONE GO ============
   Five invoices from one shop, all from the bank, all fabric, is five trips
   through a form that asks the same four questions every time. Here the shop,
   the heading and where the money came from are answered once, the photos are
   shot or picked all together, and every invoice needs only its own amount and
   date. The photos go up as they are chosen, so saving at the end is quick. */
PAGES.bulkcosts = async (c) => {
  if (noRight(c, 'bulkcosts')) return;
  await loadFloatHolders();
  if (canApp('dresses', 'view')) await loadLogDresses();
  let types = (window._expRef && window._expRef.types) || [];
  let vendors = (window._expRef && window._expRef.vendors) || [];
  if (!types.length || !vendors.length) {
    try { [types, vendors] = await Promise.all([GET('/api/expense-types'), GET('/api/vendors')]); window._expRef = { types, vendors }; } catch (e) {}
  }
  const b = window._bulk = window._bulk || { vendor_id: '', shop: '', type: 'Fabric & materials', paid_by: '', rows: [] };
  const typeOpts = [...new Set([...types.map((t) => t.name), 'Fabric & materials'])];
  c.innerHTML = backRow() +
    pageHead('Several invoices at once', 'receipt') +
    `<p class="hint page-intro">Answer the shop, the heading and where the money came from once. Then add the photos — every invoice only needs its own amount and date.</p>
     <div class="card bulk-head">
       <label>Shop
         <select onchange="bulkSet('vendor_id',this.value)">
           <option value="">— type the name below —</option>
           ${vendors.map((v) => `<option value="${v.id}" ${String(b.vendor_id) === String(v.id) ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}
         </select></label>
       ${b.vendor_id ? '' : `<label>Shop name <input value="${esc(b.shop)}" placeholder="صلاح سواريه" oninput="window._bulk.shop=this.value" /></label>`}
       <label>What it is
         <select onchange="bulkSet('type',this.value)">
           ${typeOpts.map((t) => `<option ${b.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
         </select></label>
       <label>Paid from
         <select onchange="bulkSet('paid_by',this.value)">
           ${paidFromOptions().map((o) => `<option value="${o.value}" ${String(b.paid_by) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
         </select></label>
     </div>
     <div class="btn-row">
       <button class="btn" onclick="bulkAdd(true)">${ic('camera', 16, 'ic-lead')}Photograph them</button>
       <button class="btn sec" onclick="bulkAdd(false)">${ic('image', 16, 'ic-lead')}From the phone</button>
     </div>
     <div id="bulkRows">${bulkRowsHtml()}</div>
     ${b.rows.length ? `<div class="pane-act">
       <button class="btn" id="bulkSave" onclick="bulkSave()">Save ${b.rows.length} invoice${b.rows.length === 1 ? '' : 's'}</button>
       <button class="btn ghost sm" onclick="bulkClear()">Start again</button></div>` : ''}`;
};
function bulkRowsHtml() {
  const b = window._bulk || { rows: [] };
  if (!b.rows.length) return empty('No invoices added yet', 'receipt', { sm: true, hint: 'Photograph them or pick them from the phone' });
  const total = b.rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  return `<div class="hint page-intro">${b.rows.length} invoice${b.rows.length === 1 ? '' : 's'} · ${money(total)} so far</div>` +
    b.rows.map((r, i) => `<div class="card bulk-row">
      <img class="thumb" alt="" src="${esc(mediaUrl(r.image))}" onclick="lightbox(${jsq(mediaUrl(r.image))})" />
      <div class="br-f">
        <label>Amount <input type="number" step="0.01" inputmode="decimal" value="${r.amount || ''}" placeholder="0"
          oninput="bulkRow(${i},'amount',this.value)" /></label>
        <label>Date <input type="date" value="${esc(r.date || today())}" onchange="bulkRow(${i},'date',this.value)" /></label>
        <label>Note <input value="${esc(r.note || '')}" placeholder="invoice no." oninput="bulkRow(${i},'note',this.value)" /></label>
        ${canApp('dresses', 'view') ? `<label>For which dress? <select onchange="bulkRow(${i},'dress_id',this.value)">
          <option value="">— no dress · a studio cost —</option>
          ${dressChoiceOptions(r.dress_id ? [r.dress_id] : []).map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(r.dress_id || '') ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
        </select></label>` : ''}
      </div>
      ${iconBtn('trash', 'Take this invoice out', `bulkDrop(${Number(i)})`, 'plain danger br-x')}
    </div>`).join('');
}
window.bulkSet = (k, v) => { window._bulk[k] = v; if (k === 'vendor_id') go('bulkcosts'); };
window.bulkRow = (i, k, v) => {
  window._bulk.rows[i][k] = v;
  if (k === 'amount') { // keep the running total honest without redrawing the fields being typed into
    const b = window._bulk;
    const t = b.rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);
    const h = document.querySelector('#bulkRows .hint');
    if (h) h.innerHTML = `${b.rows.length} invoice${b.rows.length === 1 ? '' : 's'} · ${money(t)} so far`;
  }
};
window.bulkDrop = (i) => { window._bulk.rows.splice(i, 1); go('bulkcosts'); };
window.bulkClear = () => { window._bulk = null; go('bulkcosts'); };
window.bulkAdd = (camera) => {
  toast('Sending the photos…');
  pickScans(async (b64) => {
    try {
      const up = await uploadDataUrl(b64, 'invoice.jpg');
      window._bulk.rows.push({ image: up.file, amount: '', date: today(), note: '' });
      go('bulkcosts');
    } catch (e) { toast(e.message || 'That photo did not go up', 'error'); }
  }, camera);
};
window.bulkSave = async () => {
  const b = window._bulk;
  const rows = b.rows.filter((r) => Number(r.amount) > 0);
  if (!rows.length) return toast('Put an amount on at least one invoice', 'error');
  const missing = b.rows.length - rows.length;
  if (missing && !(await askSheet({ title: `${missing} invoice${missing === 1 ? ' has' : 's have'} no amount`,
    text: `${missing === 1 ? 'It' : 'They'} will not be saved.`, yes: `Save the other ${rows.length}` }))) return;
  const btn = document.querySelector('#bulkSave');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  let done = 0;
  try {
    for (const r of rows) {
      await POST('/api/expenses', {
        vendor_id: b.vendor_id || null, type: b.type || null, amount: Number(r.amount),
        date: r.date || today(), note: [b.vendor_id ? '' : b.shop, r.note].filter(Boolean).join(' · ') || null,
        image: r.image, paid_by: b.paid_by || null,
        // the whole invoice on one dress; a split is done afterwards from the costs list
        ...(r.dress_id ? { dress_id: Number(r.dress_id) } : {}),
      });
      done += 1;
      if (btn) btn.textContent = `Saving… ${done}/${rows.length}`;
    }
    window._bulk = null;
    toast(`${done} invoice${done === 1 ? '' : 's'} saved ✓`);
    window._expTab = 'entries'; go('expenses');
  } catch (e) {
    // whatever went in stays in; only the ones left are kept to try again
    b.rows = b.rows.slice(done);
    toast(`${done} saved, then it stopped: ${e.message || 'connection'}`, 'error');
    go('bulkcosts');
  }
};
window.setExpPaid = (v) => { window._expPaid = v; go('expenses'); };
/* ============ SALARIES SENT MORE THAN ONCE ============
   Naming the duplicates was not enough: they were still sitting there. This is
   the screen that clears them — every month that was paid twice, its payments
   side by side, and one tap to drop the one that should not be there. Which to
   keep is not guessed at: where the two amounts differ, only the studio knows
   which is right, and the screen says so instead of choosing. */
/* The screen's own reading of a month, so two spellings of one month group
   together here exactly as they do on the server. */
function monthKey(v) {
  const s = String(v || '').trim();
  let m = /^(\d{4})-(\d{1,2})$/.exec(s);
  if (m && +m[2] >= 1 && +m[2] <= 12) return `${m[1]}-${String(m[2]).padStart(2, '0')}`;
  m = /^(\d{1,2})-(\d{4})$/.exec(s);
  if (m && +m[1] >= 1 && +m[1] <= 12) return `${m[2]}-${String(m[1]).padStart(2, '0')}`;
  if (s.length > 7) return monthKey(s.slice(0, 7));
  return null;
}
PAGES.dupsalaries = async (c) => {
  if (noRight(c, 'dupsalaries')) return;
  const pays = await GET('/api/salary-payments');
  const groups = {};
  pays.forEach((p) => {
    // two spellings of one month are one month: group on what it means
    const m = monthKey(p.month);
    const k = `${p.user_id}|${m || String(p.month || '—')}`;
    (groups[k] = groups[k] || { name: p.user_name, month: m || p.month, rows: [] }).rows.push(p);
  });
  const dups = Object.values(groups).filter((g) => g.rows.length > 1);
  dups.forEach((g) => g.rows.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))));
  const over = dups.reduce((a, g) => a + g.rows.slice(1).reduce((x, r) => x + (r.amount || 0), 0), 0);
  c.innerHTML = backRow() +
    pageHead('Sent more than once', 'briefcase') +
    (dups.length ? `<div class="card dup-warn">
      <div class="nm">${dups.length} month${dups.length === 1 ? '' : 's'} ${dups.length === 1 ? 'was' : 'were'} paid more than once</div>
      <div class="sub">Up to ${money0(over)} of this was never really paid out. Keep the one that is right and drop the rest — dropping takes the payment off her salary record and off the studio costs together.</div>
    </div>
    ${dups.map((g) => {
      const same = g.rows.every((r) => Math.abs((r.amount || 0) - (g.rows[0].amount || 0)) < 0.005);
      return `<div class="card dsg">
        <div class="dsg-h">${esc(g.name)} · ${esc(g.month ? monthLabel(g.month) : 'no month on it')}</div>
        ${g.rows.map((r, i) => `<div class="dsg-r">
          <div class="dsg-m"><b>${money(r.amount)}</b>
            <span>sent ${esc(fmtDay(r.created_at))}${r.status === 'confirmed' ? ' · she confirmed it ✓' : ' · not confirmed'}${i === 0 ? ' · the first one' : ''}</span></div>
          <button class="btn danger sm" onclick="dropDupSalary(${Number(r.id)},${jsq(g.name)},${jsq(g.month ? monthLabel(g.month) : '')},${Number(r.amount) || 0})">Drop this</button>
        </div>`).join('')}
        <div class="dsg-n ${same ? '' : 'warn'}">${same
          ? 'Both are for the same amount, so they are the same payment entered twice — drop either one.'
          : 'These are for different amounts, so only you know which is the right one. Nothing here is guessed.'}</div>
      </div>`;
    }).join('')}`
    : empty('Nothing has been paid twice. The salaries are clean.', 'check'));
};
window.dropDupSalary = async (payId, name, month, amount) => {
  if (!(await askSheet({ title: 'Drop this salary?', yes: 'Drop it', danger: true,
    text: `${name} · ${month}\n${moneyText(amount)}\n\nIt comes off her salary record AND off the studio costs, together. This cannot be undone.` }))) return;
  DEL('/api/salary-payments/' + payId)
    .then(() => { toast('Dropped ✓'); go('dupsalaries'); })
    .catch((e) => toast(e.message || 'Could not drop it', 'error'));
};

/* A salary cost is the salary: taking it off here takes the payment off her
   record too, which is the only way the two can stay telling the same story. */
window.dropSalaryCost = async (payId, label) => {
  if (!(await askSheet({ title: 'Drop this salary?', yes: 'Drop it', danger: true,
    text: `${label}\n\nIt comes off the staff member's salary record AND off the studio costs, together. This cannot be undone.` }))) return;
  DEL('/api/salary-payments/' + payId)
    .then(() => { toast('Dropped — off her record and off the costs ✓'); go('expenses'); })
    .catch((e) => toast(e.message || 'Could not drop it', 'error'));
};
/* opts.dress: opened from a dress's Costs tab, so the cost is already on it and
   saving goes back there instead of to the costs list. */
window.addExpense = async (opts) => {
  opts = opts && typeof opts === 'object' ? opts : {};
  await loadFloatHolders();
  const { vendors, types } = await spendRefs();
  // the save needs finance Edit; the dress field is offered only with it
  const dressOn = canApp('dresses', 'view') && canApp('finance', 'edit');
  if (dressOn) await loadLogDresses();
  // the amount first and large; vendor, dress, date (today) and note fold
  // under "More details" while they are empty (formModal)
  formModal(opts.dress ? 'New cost for this dress' : 'New studio cost', [
  { name: 'amount', label: 'Amount', type: 'number', required: true },
  { name: 'type', label: 'Type', type: 'select', options: [{ value: '', label: '—' }, ...types.map((t) => ({ value: t.name, label: t.name }))] },
  // a cost like electricity or rent has no vendor to name, so this stays optional
  { name: 'vendor_id', label: 'Vendor', type: 'select', options: [{ value: '', label: '— none —' }, ...vendors.map((v) => ({ value: v.id, label: v.name }))] },
  // whose money it came out of: the bank, or a float somebody is holding
  { name: 'paid_by', label: 'Paid from', type: 'select', options: paidFromOptions() },
  // beading done outside, the driver to a fitting: a cost can belong to a dress
  ...(dressOn ? [{ name: 'dress_id', label: 'For which dress?', type: 'dress', value: opts.dress || '' }] : []),
  { name: 'date', label: 'Date', type: 'date', value: today() },
  { name: 'note', label: 'Note' },
  { name: 'image', label: 'Invoice photo', type: 'image' },
], async (d) => {
  const shares = dressOn ? readDressChoice(d, 'dress_id', d.amount) : [];
  await POST('/api/expenses', { ...d, ...(shares.length ? { shares } : {}) });
  toast(shares.length ? 'Saved — on the dress ✓' : 'Saved');
  if (opts.dress) { window._dressTab = 'costs'; refreshDress(Number(opts.dress)); } else go('expenses');
}, { moneyWarn: (name, v, form) => (name === 'amount'
  ? usualCostWarn(window._expenses || [], v, (form.querySelector('select[name="type"]') || {}).value) : '') }); };

/* An extra zero is the costly typing mistake. A cost more than three times the
   usual one of its type (the middle of at least three of them; with fewer,
   the larger of that type's highest and the usual cost overall) gets an amber
   line under the amount. Rent is not coffee, so the type is what it is held
   against. A guide only: nothing is stopped. rows: [{ amount, type }]. */
function usualCostWarn(rows, v, type) {
  const amt = (e) => Number(e.amount) || 0;
  const pool = (rows || []).filter((e) => amt(e) > 0);
  if (!pool.length) return '';
  const mid = (a) => {
    const x = a.map(amt).sort((p, q) => p - q);
    const m = Math.floor(x.length / 2);
    return x.length % 2 ? x[m] : (x[m - 1] + x[m]) / 2;
  };
  const t = type && type !== '__other' ? String(type) : '';
  const same = t ? pool.filter((e) => e.type === t) : [];
  const byType = same.length >= 3;
  const ref = byType ? mid(same) : Math.max(same.reduce((m, e) => Math.max(m, amt(e)), 0), mid(pool));
  if (!(ref > 0) || v <= 3 * ref) return '';
  return `Over 3× a usual ${byType ? t.toLowerCase() + ' ' : ''}cost (about ${moneyText(Math.round(ref))}) — check the zeros`;
}
window.usualCostWarn = usualCostWarn;

/* Where the money came from — the studio's own account, or cash somebody is
   holding. Only people who actually have a float are offered, so this does not
   quietly open one for somebody who was never given any. */
function paidFromOptions() {
  const holders = window._floatHolders || [];
  return [{ value: '', label: 'The bank' },
    ...holders.map((h) => ({ value: h.id, label: `${h.name}'s float · ${moneyText(h.balance)} in hand` }))];
}
/* kept fresh wherever spending is recorded, so the list is never a guess */
async function loadFloatHolders() {
  try { const r = await GET('/api/floats'); window._floatHolders = r.rows || []; window._floatStaff = r.staff || []; }
  catch (e) { window._floatHolders = window._floatHolders || []; }
}
/* A cost filed in the wrong place. Materials bought for a dress belong on an
   invoice, so this opens the invoice form already filled in from the cost and
   takes the cost away once the invoice is saved — the one thing it cannot
   carry over is which dress the materials were for, which is the question the
   form is now asking. */
window.moveCostToPurchase = async (id) => {
  const e = (window._expenses || []).find((x) => x.id === id);
  if (!e) return;
  await newPurchase();
  const set = (sel, v) => { const el = document.querySelector(sel); if (el && v != null && v !== '') el.value = v; };
  set('#pu_vendor', e.vendor_id || '');
  set('#pu_shop', e.vendor_name || '');
  set('#pu_date', e.date || (e.created_at || '').slice(0, 10));
  set('#pu_note', e.note || '');
  set('#pu_paidby', e.paid_by || '');
  set('.spl-item', e.type || '');
  set('.spl-amount', e.amount);
  { const l = document.querySelector('#pu_lines .spl'); if (l) splPaint(Number(l.dataset.n)); }
  if (e.date || e.note) { const m = document.getElementById('pu_more'); if (m) m.open = true; }
  window._puFromExpense = id;
  const h = document.querySelector('#modal-root h3');
  if (h) h.textContent = 'Move this cost to Purchases';
  toast('Choose which dress it was for');
};
window.delExpense = (id) => confirmDel('Delete this cost?', async () => { await DEL('/api/expenses/' + id); go('expenses'); });
/* ============ FLOATS (عهدة) ============
   Cash handed to somebody to keep at the studio and spend from. What she still
   holds is never typed in: it is what was handed to her, less what she has
   given back, less what has been spent on her float — so the figure cannot
   drift away from the invoices and the costs behind it. */
PAGES.floats = async (c) => {
  if (noRight(c, 'floats')) return;
  const { rows, staff } = await GET('/api/floats');
  window._floatStaff = staff; window._floatHolders = rows;
  const out = rows.reduce((a, r) => a + r.balance, 0);
  c.innerHTML = pageHead('Cash with staff', 'wallet') +
    kpis([
      ['Out of the drawer', money0(out), out ? '' : 'ok'],
      ['Holding a float', String(rows.length), ''],
    ]) +
    `<button class="btn list-add" onclick="handFloat()">＋ Hand over cash</button>
    ${rows.length ? `<div class="card list">${rows.map((r) => listRow({
      icon: initials(r.name),
      title: r.name,
      sub: `${money0(r.handed)} handed${r.spent ? ' · ' + money0(r.spent) + ' spent' : ''}${r.back ? ' · ' + money0(r.back) + ' back' : ''}`,
      amount: money0(r.balance),
      amountSub: r.balance < 0 ? '<span class="bad">overspent</span>' : r.balance ? 'in hand' : '<span class="ok">settled</span>',
      onclick: `openFloat(${Number(r.id)})`,
    })).join('')}</div>`
      : empty('Nobody is holding a float yet', 'banknote')}`;
};

window.handFloat = (userId) => {
  const staff = window._floatStaff || [];
  formModal('Hand over cash', [
    { name: 'user_id', label: 'To whom', type: 'select', value: userId || '',
      options: [{ value: '', label: '—' }, ...staff.map((s) => ({ value: s.id, label: s.name }))] },
    { name: 'amount', label: 'How much', type: 'number', required: true },
    { name: 'date', label: 'Date', type: 'date', value: today() },
    { name: 'note', label: 'What for', placeholder: 'Petty cash for the studio' },
  ], async (d) => {
    if (!d.user_id) return toast('Pick who is holding it');
    await POST('/api/floats', { ...d, kind: 'in' });
    toast('Handed over ✓'); go('floats');
  });
};
window.returnFloat = (userId) => {
  formModal('Take cash back', [
    { name: 'amount', label: 'How much', type: 'number', required: true },
    { name: 'date', label: 'Date', type: 'date', value: today() },
    { name: 'note', label: 'Note' },
  ], async (d) => {
    await POST('/api/floats', { ...d, user_id: userId, kind: 'out' });
    toast('Taken back ✓'); window._floatId = userId; go('float');
  });
};
window.openFloat = (id) => { window._floatId = id; go('float'); };
window.delFloatMove = (id, userId) => confirmDel('Delete this cash movement?', async () => {
  await DEL('/api/floats/' + id); window._floatId = userId; go('float');
});

const FLOAT_ENTRY = {
  handed: { ic: 'plus', label: 'Handed over', cls: 'ok', sign: '+' },
  back: { ic: 'undo', label: 'Given back', cls: 'muted', sign: '−' },
  cost: { ic: 'home', label: 'Studio cost', cls: 'cost', sign: '−' },
  invoice: { ic: 'receipt', label: 'Invoice', cls: 'cost', sign: '−' },
};

PAGES.float = async (c) => {
  const id = window._floatId;
  if (!id) return go('floats');
  const f = await GET('/api/floats/' + id);
  window._float = f;
  const spending = f.entries.filter((e) => e.kind === 'cost' || e.kind === 'invoice');
  const cash = f.entries.filter((e) => e.kind === 'handed' || e.kind === 'back');
  // the same back as every other inner page (none inside an app, where the top
  // bar's ‹ already goes back) instead of an extra "‹ All floats" pill
  c.innerHTML = backRow() + title(f.user.name, 'wallet') +
    kpis([
      ['Received', money0(f.handed), ''],
      ['Spent', money0(f.spent), f.spent ? 'cost' : ''],
      ['Still in hand', money0(f.balance), f.balance < 0 ? 'bad' : 'ok'],
    ]) +
    `${f.spent ? `<p class="hint page-intro">${ic('dress', 16, 'ic-lead')}${money0(f.invoices)} · ${ic('home', 16, 'ic-lead')}${money0(f.costs)}${f.back ? ` · ${money0(f.back)} back` : ''}</p>` : ''}
    ${f.balance < 0 ? `<div class="card notice bad"><div class="nm">She is owed ${money0(-f.balance)}</div></div>` : ''}
    <button class="btn list-add" onclick="spendFromFloat(${f.user.id})">＋ Record something she spent</button>
    ${/* three equal buttons in one look; Settlement was alone in another tint */ ''}
    <div class="btn-row even float-acts">
      <button class="btn sec sm" onclick="handFloat(${f.user.id})">＋ Hand over</button>
      <button class="btn sec sm" onclick="returnFloat(${f.user.id})">${ic('undo', 16, 'ic-lead')}Take back</button>
      <button class="btn sec sm" onclick="openFloatSheet()">${ic('printer', 16, 'ic-lead')}Settlement</button>
    </div>

    <div class="sec-title">Spent out of it <span class="hint st-note">· ${spending.length}</span></div>
    ${/* one section a month, with how many and what they came to; a row then
         says only the day ("Sat 28") */ ''}
    ${spending.length ? listSections(spending, { date: (e) => e.date, amount: (e) => e.amount, row: (e) => floatRow(e, f.user.id, true) })
      : empty('Nothing spent from it yet', 'receipt', { sm: true })}

    <div class="sec-title">The cash itself</div>
    ${cash.length ? `<div class="card list">${cash.map((e) => floatRow(e, f.user.id)).join('')}</div>`
      : empty('No cash handed over yet', 'banknote', { sm: true })}`;
};

/* One line of a float, whichever of the four kinds it is. The cash movements
   can be put right; a cost or an invoice is corrected where it was recorded. */
function floatRow(e, userId, inMonth) {
  const m = FLOAT_ENTRY[e.kind] || FLOAT_ENTRY.cost;
  // the heading leads the line, the rest goes under it, and the whole row opens
  // the movement itself — its invoice, its detail, and the way to put it right
  const bits = String(e.note || '').split(' · ').filter(Boolean);
  const spend = e.kind === 'cost' || e.kind === 'invoice';
  const head = spend && bits.length ? bits[0] : m.label;
  const rest = spend ? bits.slice(1).join(' · ') : (e.note || '');
  return listRow({
    ...(e.image ? { pic: e.image } : { icon: m.ic }),
    title: head,
    sub: `${[e.date ? (inMonth ? fmtWeekday(e.date) : fmtDay(e.date)) : '', rest].filter(Boolean).map(esc).join(' · ')}${e.kind === 'cost' && !e.image ? ' · no invoice' : ''}${(e.dresses || []).length ? ' · ' + esc(e.dresses.map((x) => x.label).join(', ')) : ''}`,
    amount: `${m.sign} ${money(e.amount)}`,
    amountCls: m.cls === 'muted' ? '' : m.cls,
    onclick: `openFloatEntry(${jsq(e.kind)},${Number(e.id)},${Number(userId)})`,
    cls: 'fl-i',
  });
}
/* One movement, on its own: what it was, when, how much, the invoice itself —
   and, for a studio cost, the way to put it right or take it off. */
window.openFloatEntry = async (kind, id, userId) => {
  const f = window._float || {};
  const e = (f.entries || []).find((x) => x.kind === kind && x.id === id);
  if (!e) return;
  const m = FLOAT_ENTRY[kind] || FLOAT_ENTRY.cost;
  let extra = '';
  if (kind === 'cost') {
    // the record behind the line, so the sheet can say the heading, the shop
    // and who wrote it down rather than one joined string
    try {
      const all = await GET('/api/expenses');
      const x = all.find((r) => r.id === id);
      if (x) {
        window._floatCost = x;
        extra = `${kv('What for', esc(x.type || '—'))}${x.vendor_name ? kv('Shop', esc(x.vendor_name)) : ''}
          ${x.note ? kv('Note', esc(x.note)) : ''}${x.salary_payment_id ? kv('', '<span class="hint">A wage — it changes on her salary record.</span>') : ''}`;
      }
    } catch (err) {}
  }
  modal(`<h3>${esc(m.label)}</h3>
    <div class="fee-list">
      <div class="fee-row big"><span class="fee-k">${esc(m.sign === '+' ? 'Handed over' : 'Amount')}</span>
        <span class="fee-v ${m.cls === 'muted' ? 'muted' : esc(m.cls)}">${money(e.amount)}</span></div>
      <div class="fee-row"><span class="fee-k">Date</span><span class="fee-v">${e.date ? esc(fmtDay(e.date)) : '—'}</span></div>
    </div>
    ${extra || (e.note ? kv('Detail', esc(e.note)) : '')}
    ${e.image ? `<img class="thumb fl-photo" alt=""
        src="${esc(mediaUrl(e.image))}" onclick="lightbox(${jsq(mediaUrl(e.image))})" />`
      : empty('No invoice on this one', 'receipt', { sm: true })}
    ${sheetFoot(kind === 'cost' ? `<button class="btn danger" onclick="delFloatCost(${id},${userId})">${ic('trash', 16, 'ic-lead')}Delete</button>
        <button class="btn" onclick="editFloatCost(${id},${userId})">${ic('pen', 16, 'ic-lead')}Edit</button>`
      : kind === 'invoice' ? `<button class="btn" onclick="closeModal();openPurchase(${id})">${ic('receipt', 16, 'ic-lead')}Open the invoice</button>`
      : `<button class="btn danger" onclick="closeModal();delFloatMove(${id},${userId})">${ic('trash', 16, 'ic-lead')}Delete</button>
        <button class="btn" onclick="closeModal();editFloatMove(${id},${userId})">${ic('pen', 16, 'ic-lead')}Edit</button>`)}`);
};
/* Putting a cost right: the same questions it was written down with. */
window.editFloatCost = async (id, userId) => {
  const x = window._floatCost;
  if (!x) return;
  const ref = window._expRef || {};
  let vendors = ref.vendors, types = ref.types;
  if (!vendors || !types) {
    [vendors, types] = await Promise.all([GET('/api/vendors'), GET('/api/expense-types')]);
    window._expRef = { vendors, types };
  }
  await loadFloatHolders();
  // a wage is never on a dress; anything else keeps or changes its dresses here
  // (the save, PUT /api/expenses/:id, needs finance Edit)
  const dressOn = canApp('dresses', 'view') && canApp('finance', 'edit') && !dcIsWage(x);
  if (dressOn) await loadLogDresses();
  formModal('Put this right', [
    { name: 'amount', label: 'Amount', type: 'number', required: true, value: x.amount },
    { name: 'type', label: 'What for', type: 'select', value: x.type || '',
      options: [{ value: '', label: '—' }, ...types.map((t) => ({ value: t.name, label: t.name }))] },
    { name: 'vendor_id', label: 'Shop', type: 'select', value: x.vendor_id || '',
      options: [{ value: '', label: '— none —' }, ...vendors.map((v) => ({ value: v.id, label: v.name }))] },
    { name: 'paid_by', label: 'Paid from', type: 'select', value: x.paid_by || '', options: paidFromOptions() },
    ...(dressOn ? [{ name: 'dress_id', label: 'For which dress? (optional)', type: 'dress', shares: dcExpShares(x), total: x.amount }] : []),
    { name: 'date', label: 'Date', type: 'date', value: x.date || today() },
    { name: 'note', label: 'Note', value: x.note || '' },
    { name: 'image', label: 'Invoice', type: 'image', value: x.image || '' },
  ], async (d) => {
    // the shares travel with the new amount, so lowering it and moving the
    // shares down are one save the server checks together
    const shares = dressOn ? readDressChoice(d, 'dress_id', d.amount) : null;
    await PUT('/api/expenses/' + id, { ...d, ...(shares ? { shares } : {}) });
    toast('Saved');
    window._floatId = userId; go('float');
  }, { submitLabel: 'Save', perStep: 4 });
};
window.delFloatCost = (id, userId) => confirmDel('Take this cost off her float?', async () => {
  await DEL('/api/expenses/' + id);
  toast('Taken off');
  closeModal();
  window._floatId = userId; go('float');
});

window.editFloatMove = (id, userId) => {
  const e = ((window._float || {}).entries || []).find((x) => x.id === id && (x.kind === 'handed' || x.kind === 'back'));
  if (!e) return;
  const out = e.kind === 'back';
  formModal(out ? 'Edit cash taken back' : 'Edit the handover', [
    { name: 'amount', label: 'How much', type: 'number', required: true, value: e.amount },
    { name: 'date', label: 'Date', type: 'date', value: e.date || today() },
    { name: 'note', label: out ? 'Note' : 'What for', value: e.note || '' },
  ], async (d) => {
    await PUT('/api/floats/' + id, { ...d, kind: out ? 'out' : 'in' });
    toast('Saved ✓'); window._floatId = userId; go('float');
  });
};

/* Recording what the cash went on, from the float itself. Float money only ever
   goes one of two ways — onto a dress, or onto the studio — so the first thing
   it asks is which, and then it files itself there: a purchase invoice against
   that dress, or a studio cost. Either way it is marked as hers, so it comes
   off her float on its own; there is no third place for float spending to sit. */
window.spendFromFloat = async (userId) => {
  await loadFloatHolders();
  const her = (window._floatHolders || []).find((h) => h.id === userId);
  const whose = her ? `${her.name}'s float` : 'the float';
  modal(`<h3>Spent from ${esc(whose)}</h3>
    <p class="hint page-intro">What did the cash go on? It is recorded where it belongs, and comes off ${her ? esc(her.name) + "'s" : 'the'} float either way.</p>
    <div class="nav-list flush">
      <div class="nav-row" style="${tintVars('dresses')}" onclick="closeModal();floatOnDress(${userId})">
        <span class="rail"></span><span class="ic">${ic('dress')}</span>
        <span class="txt"><span class="nm">Materials for a dress</span><span class="meta">Goes on that dress as an invoice — and into its material cost</span></span>
        <span class="chev">›</span></div>
      <div class="nav-row" style="${tintVars('expenses')}" onclick="closeModal();floatOnStudio(${userId})">
        <span class="rail"></span><span class="ic">${ic('home')}</span>
        <span class="txt"><span class="nm">Something for the studio</span><span class="meta">Rent, bills, coffee corner, cleaning — goes into studio costs</span></span>
        <span class="chev">›</span></div>
    </div>`);
};

/* the two headings a float can be spent under — kept fresh so the lists are never stale */
async function spendRefs() {
  let types = (window._expRef && window._expRef.types) || [];
  let vendors = (window._expRef && window._expRef.vendors) || [];
  if (!types.length || !vendors.length) {
    try { [types, vendors] = await Promise.all([GET('/api/expense-types'), GET('/api/vendors')]); window._expRef = { types, vendors }; } catch (e) {}
  }
  return { types, vendors };
}

window.floatOnStudio = async (userId) => {
  const { types, vendors } = await spendRefs();
  const dressOn = canApp('dresses', 'view') && canApp('finance', 'edit');
  if (dressOn) await loadLogDresses();
  const her = (window._floatHolders || []).find((h) => h.id === userId);
  formModal(her ? `Studio cost from ${her.name}'s float` : 'Studio cost from the float', [
    { name: 'amount', label: 'How much', type: 'number', required: true },
    { name: 'type', label: 'What for', type: 'select', options: [{ value: '', label: '—' }, ...types.map((t) => ({ value: t.name, label: t.name }))] },
    { name: 'vendor_id', label: 'Vendor (optional)', type: 'select', options: [{ value: '', label: '— none —' }, ...vendors.map((v) => ({ value: v.id, label: v.name }))] },
    ...(dressOn ? [{ name: 'dress_id', label: 'For which dress? (optional)', type: 'dress' }] : []),
    { name: 'date', label: 'Date', type: 'date', value: today() },
    { name: 'note', label: 'Note' },
    { name: 'image', label: 'Receipt photo (optional)', type: 'image' },
  ], async (d) => {
    const shares = dressOn ? readDressChoice(d, 'dress_id', d.amount) : [];
    await POST('/api/expenses', { ...d, paid_by: userId, ...(shares.length ? { shares } : {}) });
    toast('In studio costs, off her float ✓');
    window._floatId = userId; go('float');
  });
};

/* Materials bought with float cash: an invoice against that dress, so the money
   lands in the dress's material cost and in the vendor's total, not in a pile
   of its own. The shop has to be named — same rule as any other invoice. */
window.floatOnDress = async (userId) => {
  const { vendors } = await spendRefs();
  let dresses = window._dresses || [];
  if (!dresses.length) { try { dresses = await GET('/api/dresses'); window._dresses = dresses; } catch (e) {} }
  const open = dresses.filter((d) => d.status !== 'delivered');
  const pick = (open.length ? open : dresses).map((d) => ({ value: d.id, label: `${d.customer_name}${d.delivery_date ? ' · ' + d.delivery_date : ''}` }));
  const her = (window._floatHolders || []).find((h) => h.id === userId);
  formModal(her ? `Materials from ${her.name}'s float` : 'Materials from the float', [
    { name: 'amount', label: 'How much', type: 'number', required: true },
    { name: 'dress_id', label: 'Which dress', type: 'select', required: true, options: [{ value: '', label: '—' }, ...pick] },
    { name: 'item', label: 'What was bought', placeholder: 'Lace · tulle · beads · thread' },
    { name: 'vendor_id', label: 'Vendor', type: 'select', options: [{ value: '', label: '— or type the shop below —' }, ...vendors.map((v) => ({ value: v.id, label: v.name }))] },
    { name: 'shop', label: 'Shop (if not on the list)' },
    { name: 'date', label: 'Date', type: 'date', value: today() },
    { name: 'note', label: 'Note' },
    { name: 'image', label: 'Invoice photo (optional)', type: 'image' },
  ], async (d) => {
    if (!d.dress_id) throw new Error('Which dress was it for?');
    if (!d.vendor_id && !String(d.shop || '').trim()) throw new Error('Name the shop it came from.');
    await POST('/api/purchases', {
      vendor_id: d.vendor_id || null, shop: d.shop || null, invoice_date: d.date || null,
      note: d.note || null, image: d.image || null, paid_by: userId,
      lines: [{ dress_id: Number(d.dress_id), item: d.item || null, amount: Number(d.amount) }],
    });
    toast('On the dress, off her float ✓');
    window._floatId = userId; go('float');
  });
};

/* The settlement — what she took, what it went on, what is left — on one sheet
   she can sign when the cash is counted back. */
window.openFloatSheet = () => { window._floatSheet = window._float; go('floatsheet'); };

PAGES.floatsheet = async (c) => {
  const f = window._floatSheet;
  if (!f) return goBack();
  const row = (label, detail, amount, cls) => `<tr class="${cls || ''}">
    <td>${esc(label)}${detail ? `<span class="ps-detail">${esc(detail)}</span>` : ''}</td>
    <td class="ps-amt">${amount}</td></tr>`;
  const spending = f.entries.filter((e) => e.kind === 'cost' || e.kind === 'invoice');
  const handovers = f.entries.filter((e) => e.kind === 'handed');
  const backs = f.entries.filter((e) => e.kind === 'back');
  // a month a heading row — its name, how many, what they came to — and each
  // line under it says only the day ("Sat 28"), so the sheet is read by month
  const byMonth = (list, rowOf) => groupRuns(list, (e) => monthOfDay(e.date)).map((g) => `<tr class="ps-month">
    <td>${esc(g.label)}</td><td class="ps-amt">${g.items.length} · ${money0(g.items.reduce((a, e) => a + (Number(e.amount) || 0), 0))}</td></tr>`
    + g.items.map(rowOf).join('')).join('');
  c.innerHTML = `<div class="rc-actions no-print">
      <button class="btn sec" onclick="goBack()">‹ Back</button>
      <button class="btn" onclick="window.print()">${ic('printer', 16, 'ic-lead')}Print / Save as PDF</button>
    </div>
    <div class="receipt-sheet ps-sheet">
      <div class="rc-head">
        <div class="rc-brand">DALIA BASSEL</div>
        <div class="rc-sub">Haute Couture · Float settlement</div>
      </div>

      <div class="ps-who">
        <div><div class="ps-k">Held by</div><div class="ps-v">${esc(f.user.name)}</div></div>
        <div><div class="ps-k">Counted on</div><div class="ps-v">${esc(dt(today()))}</div></div>
      </div>

      <table class="rc-table ps-table"><tbody>
        ${byMonth(handovers, (e) => row('Received', [e.date ? fmtWeekday(e.date) : '', e.note].filter(Boolean).join(' · '), money(e.amount), 'ps-plus'))
          || row('Received', '', money(0))}
        ${spending.length ? `<tr class="ps-head-row"><td colspan="2">Spent</td></tr>` : ''}
        ${byMonth(spending, (e) => row(e.kind === 'invoice' ? 'Invoice' : 'Studio cost', [e.date ? fmtWeekday(e.date) : '', e.note].filter(Boolean).join(' · '), '− ' + money(e.amount), 'ps-minus'))}
        ${backs.map((e) => row('Given back', e.date ? dt(e.date) : '', '− ' + money(e.amount), 'ps-minus')).join('')}
      </tbody></table>

      <div class="ps-days">
        <span><b>${moneyText(f.handed)}</b> received</span>
        <span><b>${moneyText(f.spent)}</b> spent</span>
        ${f.back ? `<span><b>${moneyText(f.back)}</b> given back</span>` : ''}
      </div>

      <div class="ps-net">
        <div class="ps-net-k">Still in hand</div>
        <div class="ps-net-v">${money(f.balance)}</div>
      </div>

      <div class="ps-sign">
        <div><div class="ps-line"></div>Counted back by</div>
        <div><div class="ps-line"></div>Dalia Bassel Couture</div>
      </div>
      <div class="rc-foot">Float settlement · ${esc(f.user.name)} · issued ${esc(dt(today()))}</div>
    </div>`;
};

/* ============ VENDORS ============
   Everyone the studio buys from, in one place: the directory that used to sit
   under Configuration and the spending report that used to sit under Expenses
   were two halves of the same list. Grouped by what they supply, because that
   is how a vendor is looked for — not "who was that shop" but "who do we get
   beading from". */
PAGES.vendors = async (c) => {
  if (noRight(c, 'vendors')) return;
  const [vendors, orphans] = await Promise.all([GET('/api/vendors'), GET('/api/vendors/unlinked-shops')]);
  window._cfgVendors = vendors;
  const groups = {};
  vendors.forEach((v) => { const k = (v.specialty || '').trim() || 'Not set'; (groups[k] = groups[k] || []).push(v); });
  const keys = Object.keys(groups).sort((a, b) => (a === 'Not set') - (b === 'Not set') || a.localeCompare(b));
  keys.forEach((k) => groups[k].sort((a, b) => (b.total || 0) - (a.total || 0)));
  const spent = vendors.reduce((a, v) => a + (v.total || 0), 0);
  // Each vendor is one row that opens its report; its edit and delete sit behind
  // one "•••" instead of two small icons stacked under the amount.
  const vendorRow = (v) => listRow({
    icon: 'store',
    title: v.name,
    sub: `${v.total ? money0(v.purchases_total) + ' · ' + money0(v.expenses_total) : 'No activity yet'}${v.phone ? ' · ' + esc(v.phone) : ''}`,
    amount: v.total ? money0(v.total) : '',
    amountCls: 'cost',
    onclick: `openVendorReport(${Number(v.id)})`,
    actions: [
      { label: 'See the full report', icon: 'file-text', onclick: `openVendorReport(${Number(v.id)})` },
      { label: 'Edit the details', icon: 'pen', onclick: `editVendor(${Number(v.id)})` },
      { label: 'Delete', icon: 'trash', danger: true, onclick: `delVendor(${Number(v.id)})` },
    ],
  });
  const orphanRow = (o) => listRow({
    icon: 'help-circle',
    title: o.shop,
    sub: `${Number(o.invoices) || 0} invoice${o.invoices === 1 ? '' : 's'}`,
    amount: money0(o.total),
    amountCls: 'cost',
    actions: [
      { label: 'Same as a vendor on the list…', icon: 'move-h', onclick: `linkShop(${jsq(o.shop)})` },
      { label: 'Add it as a vendor', icon: 'plus', onclick: `adoptShop(${jsq(o.shop)})` },
    ],
  });
  c.innerHTML = pageHead('Vendors', 'store') +
    kpis([
      ['Spent with them', money0(spent), spent ? 'cost' : ''],
      [`Vendor${vendors.length === 1 ? '' : 's'}`, String(vendors.length), ''],
    ]) +
    `<button class="btn list-add" onclick="addVendor()">＋ Add a vendor</button>
    <p class="hint page-intro">Tap one to see its full report — invoices and studio costs together. ••• edits its details.</p>
    ${vendors.length ? keys.map((k) => `<div class="sec-title">${esc(k)} <span class="hint st-note">· ${groups[k].length}</span></div>
      <div class="card list">${groups[k].map(vendorRow).join('')}</div>`).join('') : empty('No vendors yet — add the first one', 'store')}
    ${orphans.length ? `<div class="sec-title">Shops not on the list yet</div>
      <p class="hint page-intro">These were typed onto invoices, so their spending shows against no vendor. Add one as a vendor of its own, or say it is one you already have — a name typed two ways is one shop.</p>
      <div class="card list">${orphans.map(orphanRow).join('')}</div>` : ''}`;
};

/* Two spellings of the same shop. Joining them puts every invoice still
   carrying the loose name onto the vendor it was always from. */
window.linkShop = (shop) => {
  const vendors = window._cfgVendors || [];
  if (!vendors.length) return toast('Add a vendor first');
  formModal(`"${shop}" is really…`, [
    { name: 'vendor_id', label: 'Which vendor is it?', type: 'select', required: true,
      options: [{ value: '', label: '—' }, ...vendors.map((v) => ({ value: v.id, label: v.name }))] },
  ], async (d) => {
    if (!d.vendor_id) return toast('Pick the vendor');
    const r = await POST('/api/vendors/link-shop', { shop, vendor_id: Number(d.vendor_id) });
    toast(`${r.moved} invoice${r.moved === 1 ? '' : 's'} joined ${r.vendor} ✓`);
    go('vendors');
  });
};

const VENDOR_FIELDS = (v = {}) => [
  { name: 'name', label: 'Vendor name', required: true, value: v.name || '' },
  { name: 'specialty', label: 'What they supply', value: v.specialty || '', placeholder: 'Lace · Tulle · Beading · Silk' },
  { name: 'phone', label: 'Phone', value: v.phone || '' },
  { name: 'email', label: 'Email', type: 'email', value: v.email || '' },
  { name: 'address', label: 'Address / area', value: v.address || '' },
  { name: 'note', label: 'Note', value: v.note || '' },
];
window.addVendor = () => formModal('Add a vendor', VENDOR_FIELDS(), async (d) => {
  await POST('/api/vendors', d); toast('Vendor added ✓'); go('vendors');
}, { perStep: 6 });
/* A shop that was only ever typed onto invoices. Adding it under exactly that
   name is what joins the spending to it — so the name is fixed, not a suggestion. */
window.adoptShop = (shop) => formModal('Add ' + shop, VENDOR_FIELDS({ name: shop }).map((f) => (
  f.name === 'name' ? { ...f, label: 'Vendor name (keep it as written on the invoices)' } : f
)), async (d) => {
  await POST('/api/vendors', { ...d, name: shop });
  toast('Vendor added — its invoices are on it now ✓'); go('vendors');
}, { perStep: 6 });
window.editVendor = (id) => {
  const v = (window._cfgVendors || window._expRef?.vendors || []).find((x) => x.id === id);
  if (!v) return;
  formModal('Edit ' + v.name, VENDOR_FIELDS(v), async (d) => {
    await PUT('/api/vendors/' + id, d); toast('Vendor saved ✓'); go('vendors');
  }, { perStep: 6 });
};
window.delVendor = (id) => confirmDel('Delete this vendor?', async () => { await DEL('/api/vendors/' + id); go('vendors'); });
/* ---- Vendor report: unified spend (material purchases + general expenses) + printable PDF ---- */
window.openVendorReport = async (id) => {
  const rep = await GET('/api/vendors/' + id + '/report');
  window._vendorRep = rep;
  const { vendor, purchases, expenses, totals } = rep;
  // the two figures as tiles, the split as two lines of one sum, then every
  // invoice and cost as a row — and Print stays at the foot of the sheet
  modal(`<h3>${esc(vendor.name)}</h3>
    ${(vendor.phone || vendor.note) ? `<p class="hint page-intro">${[vendor.phone, vendor.note].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
    ${kpis([['Total spent', money0(totals.grand), totals.grand ? 'cost' : ''], ['Transactions', String(purchases.length + expenses.length), '']])}
    <div class="fee-list">
      ${feeRow('Material purchases', totals.purchases, 'bad', false, '', true)}
      ${feeRow('Studio costs', totals.expenses, 'bad', false, '', true)}
    </div>
    ${purchases.length ? `<div class="sec-title">Purchase invoices</div>${purchases.map((inv) => `<div class="card list">
      ${listRow({ icon: 'receipt', title: fmtDay(inv.invoice_date || inv.created_at), sub: inv.note ? esc(inv.note) : '', amount: money(inv.total), cls: 'lr-head' })}
      ${inv.lines.map((li) => listRow({ title: li.dress_name || '—', sub: li.item ? esc(li.item) : '', amount: money(li.amount), cls: 'lr-sub' })).join('')}
    </div>`).join('')}` : ''}
    ${expenses.length ? `<div class="sec-title">Studio costs</div><div class="card list">${expenses.map((e) => listRow({
      icon: 'home', title: e.type || 'Studio cost',
      sub: `${esc(fmtDay(e.date || e.created_at))}${e.note ? ' · ' + esc(e.note) : ''}`,
      amount: money(e.amount),
    })).join('')}</div>` : ''}
    ${(!purchases.length && !expenses.length) ? empty('No activity for this vendor yet', 'store', { sm: true }) : ''}
    ${sheetFoot(`<button class="btn" onclick="printVendorReport(${Number(id)})">${ic('printer', 16, 'ic-lead')}Print PDF report</button>`)}`);
};
window.printVendorReport = async (id) => {
  const rep = (window._vendorRep && window._vendorRep.vendor.id === Number(id)) ? window._vendorRep : await GET('/api/vendors/' + id + '/report');
  const { vendor, purchases, expenses, totals } = rep;
  // the same way of writing an amount as the screen (piastres only when there
  // are any, a true minus), so the printout and the app never disagree
  const m = (n) => esc(moneyText(n));
  const purchaseRows = purchases.map((inv) => `
    <tr class="grp"><td>${inv.invoice_date ? dt(inv.invoice_date) : dt(inv.created_at)}</td><td>Material invoice${inv.note ? ' — ' + esc(inv.note) : ''}</td><td class="amt">${m(inv.total)}</td></tr>
    ${inv.lines.map((li) => `<tr class="ln"><td></td><td>${esc(li.dress_name || '—')}${li.item ? ' · ' + esc(li.item) : ''}</td><td class="amt">${m(li.amount)}</td></tr>`).join('')}`).join('');
  const expenseRows = expenses.map((e) => `<tr><td>${e.date ? dt(e.date) : dt(e.created_at)}</td><td>${esc(e.type || 'Expense')}${e.note ? ' — ' + esc(e.note) : ''}</td><td class="amt">${m(e.amount)}</td></tr>`).join('');
  const html = `<!doctype html><html dir="ltr"><head><meta charset="utf-8"><title>Vendor report — ${esc(vendor.name)}</title>
  <style>
    ${PRINT_COLOURS}
    html,body{background:var(--paper)}
    body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:var(--ink);padding:32px;max-width:820px;margin:auto}
    .head{text-align:center;border-bottom:3px solid var(--primary);padding-bottom:14px;margin-bottom:18px}
    .brand{font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:700;letter-spacing:3px;color:var(--primary)}
    .sub{color:var(--sub);font-size:11px;letter-spacing:4px;text-transform:uppercase;margin-top:4px}
    .meta{display:flex;gap:20px;flex-wrap:wrap;justify-content:space-between;margin:0 4px 16px;font-size:14px}
    .totals{display:flex;gap:12px;margin:0 0 18px}
    .tbox{flex:1;background:var(--note-bg);border:1px solid var(--cell-line);border-radius:12px;padding:12px;text-align:center}
    .tbox span{display:block;font-size:20px;font-weight:800;color:var(--primary);font-family:Georgia,serif}
    .tbox label{font-size:11px;color:var(--sub);letter-spacing:1px}
    h3{margin:18px 0 8px;color:var(--primary-ink)}
    table{width:100%;border-collapse:collapse;border-radius:10px;overflow:hidden;font-size:14px}
    th{background:var(--primary-ink);color:var(--paper);padding:9px 12px;text-align:start;font-size:12px}
    td{border:1px solid var(--cell-line);padding:8px 12px}
    td.amt{text-align:end;white-space:nowrap;font-weight:700}
    tr.grp td{background:var(--cell-head);font-weight:700}
    tr.ln td{color:var(--ink-soft);font-size:13px}
    .grand{margin-top:18px;text-align:end;font-size:18px;font-weight:800;color:var(--primary);border-top:2px solid var(--primary);padding-top:10px}
    @media print{body{padding:6px}}
  </style></head><body>
    <div class="head"><div class="brand">DALIA BASSEL</div><div class="sub">Haute Couture · Vendor Statement</div></div>
    <div class="meta"><div><b>Vendor:</b> ${esc(vendor.name)}</div>${vendor.phone ? `<div><b>Phone:</b> ${esc(vendor.phone)}</div>` : ''}<div><b>Report date:</b> ${dt(today())}</div></div>
    <div class="totals">
      <div class="tbox"><span>${m(totals.grand)}</span><label>Total spent</label></div>
      <div class="tbox"><span>${m(totals.purchases)}</span><label>Material purchases</label></div>
      <div class="tbox"><span>${m(totals.expenses)}</span><label>General expenses</label></div>
    </div>
    ${purchases.length ? `<h3>Purchases (materials)</h3><table><thead><tr><th>Date</th><th>Description</th><th>Amount</th></tr></thead><tbody>${purchaseRows}</tbody></table>` : ''}
    ${expenses.length ? `<h3>General expenses</h3><table><thead><tr><th>Date</th><th>Type / Description</th><th>Amount</th></tr></thead><tbody>${expenseRows}</tbody></table>` : ''}
    ${(!purchases.length && !expenses.length) ? '<p>No activity for this vendor.</p>' : ''}
    <div class="grand">Grand total: ${m(totals.grand)}</div>
    <scr` + `ipt>window.onload=function(){setTimeout(function(){window.print()},400)}</scr` + `ipt>
  </body></html>`;
  const w = window.open('', '_blank');
  if (!w) return toast('Allow pop-ups to print');
  w.document.write(html); w.document.close();
};
window.addExpType = () => formModal('Add a type of cost', [{ name: 'name', label: 'Type name', placeholder: 'Rent · Electricity · Marketing', required: true }], async (d) => { await POST('/api/expense-types', d); toast('Added'); go('expenses'); });
window.delExpType = (id) => confirmDel('Delete type?', async () => { await DEL('/api/expense-types/' + id); go('expenses'); });
window.delPurchase = (id) => confirmDel('Delete this purchase?', async () => { await DEL('/api/purchases/' + id); closeModal(); go('purchases'); });
let _puLineN = 0;
window.newPurchase = async (presetDressId) => {
  window._puFromExpense = null; // a plain new invoice, not one being moved across
  if (canApp('finance', 'view')) await loadFloatHolders();
  const [dresses, vendors] = await Promise.all([
    window._allDressesForPurchase ? Promise.resolve(window._allDressesForPurchase) : GET('/api/dresses'),
    (pageAllowed('vendors') ? GET('/api/vendors') : Promise.resolve(window._purVendors || [])),
  ]);
  window._puDresses = dresses; window._puImg = null; window._puPreset = presetDressId || ''; _puLineN = 0;
  // opened from Stock (New purchase / Buy more): saving comes back to the shelf
  const onStock = state.page === 'stockitem' || state.page === 'stock'
    || (state.page === 'app_purchases' && state.groupTab.app_purchases === 'stock');
  window._puReturn = onStock && !presetDressId ? state.page : null;
  const forDress = presetDressId ? dresses.find((d) => String(d.id) === String(presetDressId)) : null;
  // One screen, as the other money forms: who it is from and who paid, then
  // the items (each one To stock or To a dress, stock.js), the total, and the
  // date, note and photo folded under "More details".
  modal(`<h3>${forDress ? 'Materials for ' + esc(forDress.customer_name) : 'New purchase'}</h3>
    ${forDress ? `<div class="pu-for">Everything you add here goes on <b>${esc(forDress.customer_name)}</b>${forDress.note ? ' · ' + esc(forDress.note) : ''}</div>` : ''}
    ${vendors.length ? `<label for="pu_vendor">Vendor *</label>
    <select id="pu_vendor"><option value="">— a one-off shop, named below —</option>${vendors.map((v) => `<option value="${v.id}">${esc(v.name)}</option>`).join('')}</select>` : '<input id="pu_vendor" type="hidden" value="" />'}
    <label for="pu_shop">Shop name * <span class="hint">(if not a regular vendor above)</span></label><input id="pu_shop" dir="auto" placeholder="Who the invoice is from" />
    <label for="pu_paidby">Paid from</label>
    <select id="pu_paidby">${paidFromOptions().map((o) => `<option value="${o.value}">${esc(o.label)}</option>`).join('')}</select>
    <div class="sec-title sm pu-items-h"><span>Items</span><span class="hint">${forDress ? 'on this dress' : 'to stock, or onto a dress'}</span></div>
    <div id="pu_lines" class="pu-lines"></div>
    <button type="button" class="btn ghost sm pu-add" onclick="addPuLine()">${ic('plus', 16, 'ic-lead')}Add item</button>
    <div class="pu-total" aria-live="polite"><span>Total</span><b id="pu_total">${money(0)}</b></div>
    <details class="more" id="pu_more"><summary><span class="more-ic" aria-hidden="true">${ic('plus', 18)}${ic('minus', 18)}</span><span>More details: invoice date (today), note, photo</span></summary>
      <label for="pu_date">Invoice date</label><input id="pu_date" type="date" value="${today()}" />
      <label for="pu_note">Note</label><input id="pu_note" dir="auto" />
      <div class="pane-act photo-pick"><button type="button" class="btn ghost sm" onclick="pickPuImg()">${ic('camera', 16, 'ic-lead')}Invoice photo</button><span class="hint" id="puImgLbl">None</span></div>
    </details>
    ${sheetFoot('<button class="btn sec" onclick="closeModal()">Cancel</button><button class="btn" id="pu_save" onclick="savePurchase()">Save purchase</button>')}`);
  const box = document.getElementById('pu_lines');
  box.addEventListener('spl:change', (e) => { const t = document.getElementById('pu_total'); if (t) t.innerHTML = money(e.detail.total || 0); });
  addPuLine();
};
window.pickPuImg = () => pickImage((b64) => { window._puImg = b64; const el = document.getElementById('puImgLbl'); if (el) el.textContent = 'Selected ✓'; });
/* Two dresses can share a client name — say enough to tell them apart */
function dressOptionLabel(d) {
  const bits = [d.customer_name];
  if (d.note) bits.push(String(d.note).slice(0, 26));
  if (d.delivery_date) bits.push(dt(d.delivery_date));
  return bits.join(' · ');
}
/* One more item on the invoice being typed: To stock or To a dress (stock.js
   draws the line; opened from a dress it can only go on that dress). */
window.addPuLine = () => {
  const box = document.getElementById('pu_lines'); if (!box) return;
  box.insertAdjacentHTML('beforeend', stockPurchaseLineHtml({ dresses: window._puDresses || [], presetDressId: window._puPreset || null }));
  stockPurchaseLinesInit(box);
};
window.savePurchase = async () => {
  const box = document.getElementById('pu_lines'); if (!box) return;
  // Accounting: a To-stock line is money out today exactly like any other
  // line (vendor spend, the float that paid, the cash statement), but it is
  // nobody's dress cost — the server puts it on the shelf at its unit price,
  // and a dress only carries what is later USED on it, at the average cost of
  // that moment. A To-a-dress line is a dress cost straight away, as always.
  const r = readStockPurchaseLines(box);
  if (r.error) { toast(r.error, 'error'); if (r.el) r.el.scrollIntoView({ block: 'center' }); return; }
  if (!r.lines.length) return toast('Add at least one item with an amount');
  // never let an item quietly land on the wrong dress — or on none at all
  // (a stock line is on no dress on purpose)
  const orphanAt = r.lines.findIndex((l) => l.to !== 'stock' && !l.dress_id);
  if (orphanAt >= 0) {
    const el = [...box.querySelectorAll('.spl')].filter((x) => x.dataset.to !== 'stock' && Number(x.querySelector('.spl-amount').value) > 0)
      .find((x) => !Number(x.querySelector('.spl-dress').value));
    const sel = el && el.querySelector('select.spl-dress');
    if (sel) { sel.scrollIntoView({ block: 'center' }); sel.focus(); }
    return toast('Choose which dress that item is for');
  }
  const vSel = document.getElementById('pu_vendor');
  const vendorId = Number(vSel.value) || null;
  const vendorName = vendorId ? vSel.selectedOptions[0].textContent : '';
  const shopEl = document.getElementById('pu_shop');
  const shop = shopEl.value.trim() || vendorName;
  // an invoice is from somebody — without a name the spending shows against
  // nobody, and the vendor reports quietly lose it
  if (!shop) {
    if (shopEl.focus) shopEl.focus();
    return toast('Who is the invoice from? Pick a vendor or type the shop name');
  }
  const paidBy = Number((document.getElementById('pu_paidby') || {}).value) || null;
  const btn = document.getElementById('pu_save'); if (btn) btn.disabled = true;
  try {
    await POST('/api/purchases', { vendor_id: vendorId, shop, invoice_date: document.getElementById('pu_date').value, note: document.getElementById('pu_note').value, image: window._puImg, lines: r.lines, paid_by: paidBy });
  } catch (e) { if (btn) btn.disabled = false; return toast(e.message || 'That did not save', 'error'); }
  // what is on the shelf has changed: the stock list and the low count read afresh
  if (r.lines.some((l) => l.to === 'stock')) { if (window._sk) window._sk.at = 0; if (window.lowStockCount) window.lowStockCount(true).catch(() => {}); }
  if (window._puFromExpense) {
    await DEL('/api/expenses/' + window._puFromExpense);
    window._puFromExpense = null;
    closeModal(); toast('Moved to Purchases ✓'); return go('purchases');
  }
  closeModal(); toast('Purchase saved');
  // added from a dress? go back to it so the cost is there in front of you
  if (window._puPreset) { window._dressTab = window._puBackTab || 'materials'; window._puBackTab = null; refreshDress(Number(window._puPreset)); }
  else if (window._puReturn && state.page === window._puReturn) { window._puReturn = null; go(state.page); }
  else go('purchases');
};
window.delDressImg = (imgId, dressId) => confirmDel('Delete this photo of the dress? It cannot be brought back.', async () => { await DEL('/api/dress-images/' + imgId); toast('Photo deleted'); refreshDress(dressId); });
/* pointer-based drag-reorder for dress photos (works on touch + mouse); first photo = cover */
function wireDressPhotos(dressId) {
  const box = document.getElementById('dphotos_' + dressId);
  if (!box) return;
  let drag = null;
  box.querySelectorAll('.dphoto').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.dphoto-del')) return;
      drag = el; try { el.setPointerCapture(e.pointerId); } catch (_) {} el.style.opacity = '.45';
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const over = (document.elementFromPoint(e.clientX, e.clientY) || {}).closest ? document.elementFromPoint(e.clientX, e.clientY).closest('.dphoto') : null;
      if (over && over !== drag && over.parentElement === box) {
        const r = over.getBoundingClientRect();
        box.insertBefore(drag, (e.clientY < r.top + r.height / 2 || e.clientX < r.left + r.width / 2) ? over : over.nextSibling);
      }
    });
    el.addEventListener('pointerup', async () => {
      if (!drag) return;
      drag.style.opacity = ''; drag = null;
      const order = [...box.querySelectorAll('.dphoto')].map((x) => Number(x.dataset.id));
      await PUT('/api/dresses/' + dressId + '/image-order', { order });
      refreshDress(dressId);
    });
  });
}
window.addFitting = (id) => formModal('Fitting date', [
  { name: 'fitting_date', label: 'Date', type: 'date', required: true, value: today() },
  { name: 'note', label: 'Note' },
], async (d) => { await POST(`/api/dresses/${id}/fittings`, d); toast('Added'); closeModal(); refreshDress(id); });
window.delFitting = (fid, id) => confirmDel('Delete this fitting?', async () => { await DEL('/api/fittings/' + fid); toast('Fitting deleted'); refreshDress(id); });
/* Photos and videos out of the same picker, as many as he wants at once: the
   phone opens its whole gallery, not a camera. Each one is uploaded as it is
   chosen; the dress is redrawn once the last has landed, not five times. */
window.addDressMedia = (id) => {
  let added = 0, step = -1;
  pickMedia(async (m) => {
    try {
      await POST(`/api/dresses/${id}/images`, { image: m.file });
      added += 1;
      clearTimeout(window._dMediaT);
      window._dMediaT = setTimeout(() => {
        toast(added === 1 ? 'Added ✓' : `${added} added ✓`);
        refreshDress(id);
      }, 450);
    } catch (e) { toast(e.message, 'error'); }
  }, (pct) => {
    // a video takes a while; say so every tenth, not every frame
    const s10 = Math.floor(pct * 10);
    if (pct < 1 && s10 !== step) { step = s10; toast(`Uploading… ${s10 * 10}%`); }
  });
};
window.addDressImg = (id) => addDressMedia(id); // old notification links
/* A video that already lives on Instagram, YouTube or TikTok is linked, not
   re-uploaded — it plays inside the app from its own address. */
window.addDressVideoLink = (id) => formModal('Add a video link', [
  { name: 'video_url', label: 'Paste the link', required: true, placeholder: 'https://www.instagram.com/reel/…' },
  { name: 'caption', label: 'What is it? (optional)', placeholder: 'Second fitting' },
], async (d) => {
  await POST(`/api/dresses/${id}/images`, { video_url: d.video_url, caption: d.caption });
  toast('Video added ✓'); closeModal(); refreshDress(id);
}, { hint: 'Instagram, YouTube and TikTok play inside the app. Any other link opens in a new tab.' });
/* "Adjust preview": the card crops the cover to a tall rectangle, and a cover
   shot wide often loses the face to that crop. Dragging moves the photo inside
   the very rectangle the card uses, so what is dragged into view is exactly what
   the card will show. Stored as an object-position, not a new cropped file, so
   the original photo is never touched. */
let _coverPos = null;
window.adjustCover = (id) => {
  const d = (window._dresses || []).find((x) => x.id === id);
  if (!d || !d.cover_image) return toast('Add a cover photo first');
  const [sx, sy] = String(d.cover_pos || '50% 50%').split(' ').map((n) => parseFloat(n) || 50);
  _coverPos = { x: sx, y: sy };
  modal(`<h3>Adjust preview</h3>
    <p class="hint page-intro">Drag the photo to choose what the card shows.</p>
    <div id="acBox" style="position:relative;width:100%;max-width:280px;margin:0 auto;aspect-ratio:3/4;
      border-radius:14px;overflow:hidden;background:var(--overlay);touch-action:none;cursor:grab">
      <img id="acImg" src="${esc(mediaUrl(d.cover_image))}" alt=""
        style="width:100%;height:100%;object-fit:cover;object-position:${sx}% ${sy}%;pointer-events:none;user-select:none" />
      <div id="acGrid" style="position:absolute;inset:0;pointer-events:none;opacity:.55;
        background:linear-gradient(to right,transparent 0 33.2%,var(--on-photo) 33.2% 33.5%,transparent 33.5% 66.5%,var(--on-photo) 66.5% 66.8%,transparent 66.8%),
                   linear-gradient(to bottom,transparent 0 33.2%,var(--on-photo) 33.2% 33.5%,transparent 33.5% 66.5%,var(--on-photo) 66.5% 66.8%,transparent 66.8%)"></div>
    </div>
    <div class="hint" style="text-align:center;margin-top:8px" id="acLbl">${Math.round(sx)}% · ${Math.round(sy)}%</div>
    ${sheetFoot(`<button class="btn sec" onclick="centreCover()">Centre</button>
      <button class="btn" onclick="saveCover(${Number(id)})">Save</button>`)}`);
  wireCoverDrag();
};
function paintCover() {
  const img = document.getElementById('acImg'), lbl = document.getElementById('acLbl');
  if (!img || !_coverPos) return;
  img.style.objectPosition = `${_coverPos.x}% ${_coverPos.y}%`;
  if (lbl) lbl.textContent = `${Math.round(_coverPos.x)}% · ${Math.round(_coverPos.y)}%`;
}
window.centreCover = () => { _coverPos = { x: 50, y: 50 }; paintCover(); };
function wireCoverDrag() {
  const box = document.getElementById('acBox'); if (!box) return;
  let from = null;
  const clamp = (n) => Math.min(100, Math.max(0, n));
  box.addEventListener('pointerdown', (e) => {
    from = { px: e.clientX, py: e.clientY, x: _coverPos.x, y: _coverPos.y };
    box.setPointerCapture(e.pointerId); box.style.cursor = 'grabbing';
  });
  box.addEventListener('pointermove', (e) => {
    if (!from) return;
    e.preventDefault();
    const r = box.getBoundingClientRect();
    // Dragging the photo down reveals what sits above it, so the focus moves up.
    _coverPos.x = clamp(from.x - ((e.clientX - from.px) / r.width) * 100);
    _coverPos.y = clamp(from.y - ((e.clientY - from.py) / r.height) * 100);
    paintCover();
  });
  const stop = () => { from = null; box.style.cursor = 'grab'; };
  box.addEventListener('pointerup', stop);
  box.addEventListener('pointercancel', stop);
}
window.saveCover = async (id) => {
  if (!_coverPos) return;
  try {
    await PUT('/api/dresses/' + id, { cover_pos: `${Math.round(_coverPos.x)}% ${Math.round(_coverPos.y)}%` });
    toast('Preview saved ✓'); closeModal(); refreshDress(id);
  } catch (e) { toast(e.message, 'error'); }
};
window.delDress = (id) => confirmDel('Delete dress booking?', async () => { await DEL('/api/dresses/' + id); closeModal(); go('dresses'); });
async function refreshDress(id) { window._dresses = await GET('/api/dresses'); openDress(id); }
window.saveAssign = async (id) => { await PUT('/api/dresses/' + id, { assigned_to: document.getElementById('assignSel_' + id).value }); toast('Saved'); refreshDress(id); };
window.saveDressStatus = async (id) => { await PUT('/api/dresses/' + id, { status: document.getElementById('statSel_' + id).value }); toast('Saved'); refreshDress(id); };

/* ============ STAFF HR ============ */
PAGES.staff = async (c) => {
  const allUsers = await GET('/api/users');
  const staff = allUsers.filter((u) => u.role === 'staff' || u.role === 'manager');
  window._staff = staff;
  const month = window._payrollMonth || today().slice(0, 7);
  const isAdmin = pageAllowed('attlog');
  c.innerHTML = pageHead('Staff', '') +
    `<div class="btn-row">
       <button class="btn" onclick="addStaff()">＋ Staff member</button>
       ${isAdmin ? `<button class="btn sec" onclick="go('attlog')">${ic('clock', 16, 'ic-lead')}Who came in when</button>` : ''}
     </div>
    ${monthBox({ value: month, onchange: 'setPayrollMonth(this.value)', label: 'Payroll month' })}
    <div id="payroll"><div class="card"><div class="hint">Working out the month…</div></div></div>
    ${/* a heading of its own, so the team list does not read as the payroll list repeated */ ''}
    ${staff.length ? `<div class="sec-title">The team · shifts and salaries</div><div class="card list">${staff.map((s) => listRow({
      icon: initials(s.name),
      titleHtml: `${esc(s.name)}${s.role === 'manager' ? ' ' + pillHtml('Manager', 'muted') : ''}`,
      // the server leaves base_salary out for whoever may not see payroll, and a
      // missing salary must not read as "0 EGP"
      sub: [s.job_title ? esc(s.job_title) : '', s.base_salary != null ? money(s.base_salary) : '', s.hire_date ? 'since ' + esc(fmtDay(s.hire_date)) : ''].filter(Boolean).join(' · '),
      onclick: `openStaff(${Number(s.id)})`,
    })).join('')}</div>` : empty('No staff yet', 'briefcase')}`;
  payrollFor(staff, month);
};
window.setPayrollMonth = (m) => { window._payrollMonth = m; go('staff'); };

/* What the month costs in wages: every net added up, with what each person's
   comes to. Worked out after the list is drawn, because it is one request per
   person and the names should not wait for it. */
async function payrollFor(staff, month) {
  const el = document.getElementById('payroll');
  if (!el) return;
  const sheets = await Promise.all(staff.map((s) =>
    GET(`/api/staff/${s.id}/salary?month=${month}`).then((x) => ({ s, x })).catch(() => null)));
  const rows = sheets.filter(Boolean);
  if (!rows.length) { el.innerHTML = ''; return; }
  const total = rows.reduce((t, r) => t + (r.x.net || 0), 0);
  const base = rows.reduce((t, r) => t + (r.x.base || 0), 0);
  const sent = await GET(`/api/salary-payments`).then((p) => p
    .filter((x) => x.month === month).reduce((t, x) => t + (x.amount || 0), 0)).catch(() => 0);
  // the month's wages are the one headline figure; each person's net is a row
  el.innerHTML = figHero(`Wages for ${fmtMonth(month)}`, money0(total),
    `${rows.length} on the payroll · ${money0(base)} in basic salaries${sent ? ` · ${money0(sent)} already sent` : ''}`)
    + `<div class="card list">${rows
      .slice().sort((a, b) => b.x.net - a.x.net)
      .map((r) => listRow({
        icon: initials(r.s.name),
        title: r.s.name,
        // a month's net is a sum, so whole pounds like the wages above it; the
        // exact figure, piastres and all, is on her salary tab
        sub: `${Number(r.x.present_days) || 0} present${r.x.absent_days ? ' · ' + Number(r.x.absent_days) + ' absent' : ''}${r.x.advances ? ' · ' + money0(r.x.advances) + ' advance' : ''}`,
        amount: money0(r.x.net),
        onclick: `openStaff(${Number(r.s.id)})`,
      })).join('')}</div>`;
}
/* ============ WHO CAME IN WHEN ============
   The attendance book, the way a manager reads one: a person, then her days,
   each with the time she came in, the time she went home and what that comes
   to. Today, this week, this month — the week starting Saturday, as it does
   here. The owner's screen alone. */
function rangeFor(which) {
  const t = today();
  const d = new Date(t + 'T12:00:00');
  if (which === 'month') return { from: t.slice(0, 8) + '01', to: t, label: 'this month' };
  if (which === 'week') {
    // Saturday starts the week in Egypt, and that is the week this app counts
    const back = (d.getDay() + 1) % 7;
    const sat = new Date(d.getTime() - back * 86400000);
    return { from: sat.toISOString().slice(0, 10), to: t, label: 'this week' };
  }
  return { from: t, to: t, label: 'today' };
}
/* "9:05 → 17:30" and what lies between them. A day with no going-home time is
   somebody still in, or somebody who forgot — it is said, not guessed at. */
function hoursBetween(a, b) {
  const m = (x) => { const p = String(x || '').match(/^(\d{1,2}):(\d{2})/); return p ? Number(p[1]) * 60 + Number(p[2]) : null; };
  const i = m(a), o = m(b);
  if (i === null || o === null) return null;
  return Math.max(0, o - i);
}
// one way of writing a length of time everywhere ("7h 30m"): the shared one in app.js
const hhmm = (mins) => (mins === null ? '' : window.fmtDur(mins));
PAGES.attlog = async (c) => {
  if (noRight(c, 'attlog')) return;
  const which = window._attRange || 'today';
  const r = rangeFor(which);
  const [rows, users] = await Promise.all([
    GET(`/api/attendance/log?from=${r.from}&to=${r.to}`), GET('/api/users')]);
  // The payroll, plus the owner herself on the days she clocked in — an admin who
  // never does is not listed as having failed to come in.
  const staff = users.filter((u) => u.role === 'staff' || u.role === 'manager'
    || (u.role === 'admin' && rows.some((x) => x.user_id === u.id)));
  // everybody on the payroll shows, even the one who did not come at all —
  // that absence is the thing he is looking for
  const per = staff.map((u) => {
    const days = rows.filter((x) => x.user_id === u.id)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const mins = days.reduce((a, x) => a + (hoursBetween(x.check_in, x.check_out) || 0), 0);
    const open = days.filter((x) => x.check_in && !x.check_out).length;
    return { u, days, mins, open };
    // whoever came is read first; whoever did not is a short line at the foot
  }).sort((a, b) => (b.days.length > 0) - (a.days.length > 0)
    || b.mins - a.mins || String(a.u.name).localeCompare(String(b.u.name)));
  const chips = [['today', 'Today', 'calendar'], ['week', 'This week', 'calendar'], ['month', 'This month', 'calendar']];
  const totalDays = rows.length;
  const totalMins = per.reduce((a, x) => a + x.mins, 0);
  c.innerHTML = backRow() +
    pageHead('Who came in when', 'clock') +
    `<p class="hint page-intro">Every staff member's day — in, out, and what it came to. Only you can see this.</p>
     ${tabsBar(chips, which, 'setAttRange')}
     <div class="t3 t2">
       <div class="t3-c"><div class="t3-k">Days worked</div><div class="t3-v">${totalDays}</div></div>
       <div class="t3-c"><div class="t3-k">Hours in all</div><div class="t3-v">${hhmm(totalMins) || '0h'}</div></div>
     </div>
     <p class="hint page-intro">${r.from === r.to ? esc(fmtDay(r.from)) : esc(fmtDay(r.from)) + ' → ' + esc(fmtDay(r.to))}</p>
     ${per.length ? per.map((x) => `<div class="att-card${x.days.length ? '' : ' none'}">
       <div class="att-head"><span class="att-nm">${esc(x.u.name)}${x.u.role === 'manager' ? ' ' + pillHtml('Manager', 'muted') : ''}</span>
         <span class="att-tot">${x.days.length
          ? `${x.days.length} day${x.days.length === 1 ? '' : 's'} · ${x.mins ? hhmm(x.mins) : ''}${x.open ? (x.mins ? ' · ' : '') + 'still in' : (x.mins ? '' : '—')}`
          : 'did not come'}</span></div>
       ${x.days.length ? x.days.map((d) => {
        const mins = hoursBetween(d.check_in, d.check_out);
        return `<div class="att-day">
          <span class="att-d">${esc(((weekdayOf(d.date) + ' ') + fmtDay(d.date)).trim())}</span>
          <span class="att-t">${d.check_in ? esc(d.check_in) : '—'} <i>→</i> ${d.check_out ? esc(d.check_out) : '<b class="att-open">still in</b>'}</span>
          <span class="att-h">${mins === null ? '' : hhmm(mins)}</span></div>`;
      }).join('') : ''}
     </div>`).join('') : empty('Nobody on the payroll yet', 'clock')}`;
};
window.setAttRange = (k) => { window._attRange = k; go('attlog'); };
window.openStaff = (id) => { window._staffId = id; window._staffTab2 = 'overview'; go('staffmember'); };
window.staffTab2 = (t) => { window._staffTab2 = t; go('staffmember'); };
window.setSalMonth = (m) => { window._salMonth = m; go('staffmember'); };
/* A label over its value. cls (ok / bad / warn / muted) colours the value
   through a class, so the colours stay the palette's. */
function kv(label, val, cls) { return `<div class="item"><div class="main"><div class="sub">${esc(label)}</div><div class="nm kv-v${cls ? ' ' + esc(cls) : ''}">${val}</div></div></div>`; }
/* A line of the dress's money: the words on the left, the figure on the right,
   one line each. whole = a sum of many dresses, shown in whole pounds like
   every other total; one dress's own figures keep their piastres. The old pair stacked the two and made four tall boxes of what
   is really a four-line sum. */
function feeRow(label, v, cls, strong, extra, whole) {
  return `<div class="fee-row${strong ? ' big' : ''}${extra ? ' ' + extra : ''}"><span class="fee-k">${esc(label)}</span>
    <span class="fee-v ${esc(cls || 'ink')}">${whole ? money0(v) : money(v)}</span></div>`;
}

/* per-staff detail: overview / salary (auto) / absences / advances / attendance */
PAGES.staffmember = async (c) => {
  const id = window._staffId;
  if (!id) return go('staff');
  const [allUsers, attendance, absences, advances, allLeaves] = await Promise.all([
    GET('/api/users'), GET('/api/attendance?user_id=' + id), GET('/api/absences?user_id=' + id), GET('/api/advances?user_id=' + id),
    GET('/api/leaves').catch(() => []),
  ]);
  const leaves = (allLeaves || []).filter((l) => l.user_id === id);
  const s = allUsers.find((u) => u.id === id) || {};
  window._staff = allUsers.filter((u) => u.role === 'staff' || u.role === 'manager');
  const month = window._salMonth || today().slice(0, 7);
  const tab = window._staffTab2 || 'overview';
  // The settling-up tab only exists for somebody who has gone: it is the one
  // screen that answers "what is left between us", and it has no meaning for
  // somebody who is still coming in tomorrow.
  const tabs = [['overview', 'Overview', 'user'], ['salary', 'Salary', 'coins'], ['absence', 'Absences', 'calendar'], ['advance', 'Advances', 'banknote'], ['att', 'Attendance', 'clock']];
  if (s.left_on) tabs.splice(1, 0, ['settle', 'Settling up', 'users']);
  let inner = '';
  if (tab === 'overview') {
    const offSet = new Set((s.off_days || '').split(',').map((x) => x.trim()).filter(Boolean));
    const unpaidSet = new Set((s.unpaid_off_days || '').split(',').map((x) => x.trim()).filter(Boolean));
    const dayRate = (s.base_salary || 0) / (Number((window._cfg || {}).work_days_per_month) || 30);
    inner = `<div class="card">
      ${kv('Role', roleLabel(s.role))}${kv('Job title', esc(s.job_title || '—'))}${s.base_salary != null ? kv('Base salary', money(s.base_salary)) : ''}
      ${kv('Working hours', (s.shift_start || s.shift_end)
        ? `${esc(s.shift_start || '—')} – ${esc(s.shift_end || '—')}`
        : `${esc((window._cfg && window._cfg.check_in_time) || '09:00')} – ${esc((window._cfg && window._cfg.check_out_time) || '17:00')} <span class="hint">· the studio's</span>`)}
      ${kv('Phone', esc(s.phone || '—'))}${kv('Email', esc(s.email || '—'))}${kv('Hired', s.hire_date ? esc(fmtDay(s.hire_date)) : '—')}
      ${s.left_on ? kv('Last day here', `${esc(fmtDay(s.left_on))} ${pillHtml('Left', 'bad')}`, 'bad') : ''}
      <div class="btn-stack">
      <button class="btn sec" onclick="editStaff(${id})">Edit details</button>
      ${s.left_on
    // Putting a wrong date right was undo-it-then-set-it-again: two steps, and
    // the first one reads as though it undoes more than the date. The date is
    // the thing being changed, so it is one tap that opens on what is there.
    ? `<button class="btn sec" onclick="markLeft(${id},${jsq(String(s.left_on).slice(0, 10))})">Change her last day</button>
       <button class="btn sec" onclick="markBack(${id})">She is back — undo this</button>`
    : `<button class="btn sec" onclick="markLeft(${id})">She has left the studio</button>`}</div></div>
      <div class="sec-title">Paid weekly off-days</div>
      <div class="hint" style="margin:0 2px 6px">Her day off, and the month pays for it. Not counted as absence or lateness, and nothing comes off.</div>
      <div class="filters week-chips">${WEEKDAYS_LABELS.map(([k, l]) => `<button type="button" class="chip ${offSet.has(k) ? 'active' : ''}" aria-pressed="${offSet.has(k)}" onclick="toggleOffDay(${id},'${k}')">${l}</button>`).join('')}</div>
      <div class="sec-title">Unpaid weekly off-days</div>
      <div class="hint" style="margin:0 2px 6px">Her day off too, but the month does not pay for it — ${money(dayRate)} a day comes off, the same as any day the salary was not for. It is not an absence and nothing is marked against her. A day already paid above cannot be made unpaid as well.</div>
      <div class="filters week-chips">${WEEKDAYS_LABELS.map(([k, l]) => `<button type="button" class="chip ${unpaidSet.has(k) ? 'active' : ''}${offSet.has(k) ? ' off' : ''}" aria-pressed="${unpaidSet.has(k)}" ${offSet.has(k) ? 'disabled' : `onclick="toggleUnpaidOffDay(${id},'${k}')"`}>${l}</button>`).join('')}</div>
      <div class="sec-title">This month so far</div>
      <div id="mtdCard" class="card"><div class="hint m0">Working it out…</div></div>
      <div class="sec-title">Remove her</div>
      <div class="hint" style="margin:0 2px 8px">Taking somebody off the records destroys every month she ever worked here — what she was paid, what she was owed, and the settling-up. If she has simply left, her last day keeps all of it and takes her off the payroll just the same.</div>
      <button class="btn danger" onclick="delStaff(${id},'${esc(String(s.name || '')).replace(/'/g, "\\'")}')">Remove from the records</button>`;
  } else if (tab === 'settle') {
    // What is left between her and the studio, as one number, with every line
    // that made it underneath. The answer can go either way, and the screen
    // says which way rather than showing a figure with a minus in front of it.
    const st = await GET(`/api/staff/${id}/settlement`);
    const owedToHer = (st.settlement || 0) >= 0;
    const amt = Math.abs(st.settlement || 0);
    const unpaid = (st.months || []).filter((m) => m.outstanding > 0.5);
    inner = figHero(owedToHer ? 'To hand over to her' : 'She owes the studio', money0(amt),
      `Last day here · ${esc(fmtDay(st.left_on))}`) + `
      <div class="card">
        ${kv('Owed for the months she worked', money(st.pay_due || 0), 'ok')}
        ${kv('− Still standing on her advance', money(st.advance_outstanding || 0), 'bad')}
        <div class="divider"></div>
        ${kv(owedToHer ? 'To hand over' : 'To collect from her', money(amt), owedToHer ? 'ok' : 'bad')}
      </div>
      <div class="sec-title">The months</div>
      <div class="hint" style="margin:0 2px 6px">What each month came to, and what was recorded as sent. A month she did not finish is paid for the days she worked, not a whole salary with the rest taken off.</div>
      <div class="card list">${(st.months || []).length ? (st.months || []).slice().reverse().map((m) => listRow({
        icon: m.outstanding > 0.5 ? 'coins' : 'check',
        title: monthLabel(m.month),
        sub: `${m.paid_days} day(s) paid${m.part_month ? ' · part month' : ''}${m.paid ? ' · ' + esc(moneyText(m.paid)) + ' sent' : ' · nothing sent'}`,
        amount: money(m.owed),
        amountSub: m.outstanding > 0.5 ? `<span class="warn">${esc(moneyText(m.outstanding))} owed</span>` : '<span class="ok">Settled</span>',
      })).join('') : empty('No months to settle', 'calendar', { sm: true })}</div>
      ${unpaid.length > 1 ? `<div class="hint" style="margin:8px 2px 0">${ic('alert', 16, 'ic-lead')}${unpaid.length} months have nothing recorded as sent. If any of them was handed over without being written down here, record it on the Salary tab first — otherwise it is counted as still owed.</div>` : ''}
      <div class="sec-title">Her advance</div>
      <div class="hint" style="margin:0 2px 6px">All of what is left comes off here: there are no more salaries for the rest of it to come off month by month.</div>
      <div class="card">
        ${kv('Handed to her in all', money(st.advance_total || 0))}
        ${kv('Already come off a salary', money(st.advance_recovered || 0), 'ok')}
        ${kv('Still standing', money(st.advance_outstanding || 0), 'bad')}
      </div>
      ${(st.advances || []).map((a) => advanceCard(a, false)).join('')}
      ${(unpaid.length || st.advance_outstanding) ? `<div class="sec-title">Once it is done</div>
      <div class="hint" style="margin:0 2px 8px">When the money has actually changed hands, record it here. Until you do, she goes on reading as owed for months you have already paid, and her advance goes on standing against somebody who is not coming back.</div>
      <button class="btn" onclick='settleUp(${id}, ${JSON.stringify(unpaid.map((m) => ({ m: m.month, a: m.outstanding })))}, ${st.advance_outstanding || 0})'>Record that this is settled</button>` : ''}`;
  } else if (tab === 'salary') {
    const sal = await GET(`/api/staff/${id}/salary?month=${month}`);
    window._salSheet = sal; // the payslip prints exactly what is on screen
    const [pays, adjustments] = await Promise.all([GET(`/api/salary-payments?user_id=${id}`), GET(`/api/adjustments?user_id=${id}`)]);
    // "＋ Deduction" below is drawn like "＋ Bonus": it adds money to the sheet,
    // it deletes nothing, and red is kept for the buttons that do.
    inner = `${monthBox({ value: month, onchange: 'setSalMonth(this.value)', placeholder: 'Pick a month', label: 'Salary month' })}
      <div class="card">
        ${kv('Base salary', money(sal.base))}
        ${kv('Working days / month', sal.work_days + '  ·  daily ' + money(sal.daily))}
        ${sal.part_month
    // She left inside this month, so the sheet does not start from a whole
    // salary and take days back off it — it pays for the days that were hers.
    // Saying so here is what keeps the base and the net from looking unrelated.
    ? kv('Her last day here', `${esc(fmtDay(sal.left_on))} ${pillHtml('Left', 'bad')}`, 'bad')
      + kv('Days that were hers', `${sal.paid_days} day(s) × ${money(sal.daily)}`)
      + kv('= Earned for those days', money(sal.earned_for_days || 0), 'ok')
      + (sal.gone_days ? `<div class="hint" style="margin:-2px 2px 8px">The ${sal.gone_days} day(s) after she left are neither absence nor pay.</div>` : '')
    : kv('Absent days', sal.absent_days + ' day(s)')
      + kv('− Absence deduction', money(sal.absence_deduction), 'bad')}
        ${!sal.unpaid_off_days ? ''
    : sal.part_month
      // The days that were hers, above, already leave these out — showing them
      // again as money coming off would have the lines not add up to the net.
      ? kv('Unpaid weekly days off', `${sal.unpaid_off_days} day(s) · already left out above`)
      : kv('Unpaid weekly days off', `${sal.unpaid_off_days} day(s) × ${money(sal.daily)}`)
        + kv('− Not paid for those days', money(sal.unpaid_off_deduction || 0), 'bad')}
        ${kv('Late (beyond grace)', fmtDur(sal.late_minutes || 0) + ' ×' + (sal.late_mult || 1))}
        ${kv('− Lateness deduction', money(sal.late_deduction || 0), 'bad')}
        ${kv('Overtime', fmtDur(sal.overtime_minutes || 0) + ' ×' + (sal.overtime_mult || 1.5))}
        ${sal.overtime_off_day_minutes ? kv('… of which days off she worked', `${sal.off_days_worked} day(s) · ${fmtDur(sal.overtime_off_day_minutes)}`) + kv('… and hours past going-home time', fmtDur((sal.overtime_minutes || 0) - sal.overtime_off_day_minutes)) : ''}
        ${kv('+ Overtime pay', money(sal.overtime_pay || 0), 'ok')}
        ${sal.extra_hours ? kv('Extra task hours', window.fmtDur(Number(sal.extra_hours) * 60) + ' at the plain rate') + kv('+ Extra task pay', money(sal.extra_task_pay || 0), 'ok') : ''}
        ${kv('+ Bonus', money(sal.bonus || 0), 'ok')}
        ${kv('− Deductions', money(sal.deductions || 0), 'bad')}
        ${kv('− Advances this month', money(sal.advances), 'bad')}
        <div class="divider"></div>
        <div class="net-line"><div class="t-label">Net salary · ${esc(fmtMonth(month))}</div><div class="t-fig ok">${money(sal.net)}</div></div>
      </div>
      <div class="btn-row even">
        <button class="btn sec" onclick="openPayslip(window._salSheet)">${ic('printer', 16, 'ic-lead')}Payslip</button>
        <button class="btn sec" onclick="openAttSheet(window._salSheet)">${ic('calendar', 16, 'ic-lead')}Attendance</button>
      </div>
      <div class="btn-row even"><button class="btn sec" onclick="addAdjustment(${id},'bonus','${month}')">＋ Bonus</button><button class="btn sec" onclick="addAdjustment(${id},'deduction','${month}')">＋ Deduction</button></div>
      ${adjustments.length ? `<div class="card list">${adjustments.map((a) => listRow({
        icon: a.type === 'bonus' ? 'plus' : 'minus',
        title: a.note || (a.type === 'bonus' ? 'Bonus' : 'Deduction'),
        sub: esc(fmtMonth(a.month || '', true)),
        amount: `${a.type === 'bonus' ? '+' : '−'} ${money(a.amount)}`,
        amountCls: a.type === 'bonus' ? 'ok' : 'bad',
        end: iconBtn('trash', 'Delete', `delAdjustment(${Number(a.id)})`, 'danger plain'),
      })).join('')}</div>` : ''}
      <button class="btn list-add" onclick="sendSalary(${id},${sal.net},'${month}')">＋ Send salary (with transfer)</button>
      <div class="sec-title">Salary sent</div>
      <div class="card list">${pays.length ? pays.map((p) => listRow({
        avatar: p.image
          ? `<span class="lr-pic"><img class="thumb lr-thumb" loading="lazy" alt="Transfer screenshot" src="${esc(mediaUrl(p.image))}" onclick="event.stopPropagation();lightbox(${jsq(mediaUrl(p.image))})"/></span>`
          : ('<span class="lr-pic">' + ic('banknote') + '</span>'),
        title: fmtMonth(p.month || '') || 'Salary',
        sub: `${pillHtml(p.status === 'confirmed' ? 'Confirmed ✓' : 'Sent', p.status === 'confirmed' ? 'ok' : 'warn')} ${p.note ? esc(p.note) + ' · ' : ''}Sent ${esc(fmtDay(p.created_at))}`,
        amount: money(p.amount),
        end: iconBtn('trash', 'Delete', `delSalaryPay(${Number(p.id)})`, 'danger plain'),
      })).join('') : empty('No salary sent yet', 'banknote', { sm: true })}</div>`;
  } else if (tab === 'absence') {
    // A row that can still be approved has two things to do, so they go behind
    // one "•••"; a row that can only be deleted keeps its single 🗑.
    const delOnly = (code) => iconBtn('trash', 'Delete', code, 'danger plain');
    inner = `<div class="btn-row even"><button class="btn" onclick="addLeave(${id})">＋ Days off, paid</button>
        <button class="btn sec" onclick="addAbsence(${id})">＋ Missed a day</button></div>
      <div class="hint" style="margin:8px 2px 0">A sick or annual day costs her nothing. ${(() => { const b = (allUsers.find((u) => u.id === id) || {}).base_salary; return b != null ? `A day she simply missed comes off at ${money(b / (Number((window._cfg || {}).work_days_per_month) || 30))} — and so does an unpaid day.` : 'A day she simply missed comes off her pay — and so does an unpaid day.'; })()}</div>
      ${leaves.length ? `<div class="sec-title">Days off</div><div class="card list">${leaves.map((l) => {
        const pending = (l.status || 'approved') === 'pending';
        return listRow({
          icon: l.type === 'sick' ? 'thermometer' : l.type === 'unpaid' ? 'x' : 'umbrella',
          titleHtml: `${esc(fmtDay(l.from_date))}${String(l.to_date).slice(0, 10) !== String(l.from_date).slice(0, 10) ? ' → ' + esc(fmtDay(l.to_date)) : ''}`,
          sub: `${pillHtml(leaveEn(l.type) + (l.type === 'unpaid' ? '' : ' · paid'), l.type === 'unpaid' ? 'bad' : 'ok')}`
            + `${(l.status || 'approved') !== 'approved' ? ' ' + pillHtml(l.status, 'warn') : ''} ${l.reason ? esc(l.reason) : esc(leaveEn(l.type) + ' leave')}`,
          actions: pending ? [
            { label: 'Approve', icon: 'check', onclick: `approveLeave(${Number(l.id)})` },
            { label: 'Delete', icon: 'trash', danger: true, onclick: `delLeave(${Number(l.id)})` },
          ] : null,
          end: pending ? '' : delOnly(`delLeave(${Number(l.id)})`),
        });
      }).join('')}</div>` : ''}
      <div class="sec-title">Days she missed</div>
      <div class="card list">${absences.length ? absences.map((a) => {
        const st = a.status || 'confirmed';
        return listRow({
          icon: 'x',
          title: fmtDay(a.date),
          sub: `${pillHtml(st === 'confirmed' ? 'Confirmed' : 'Pending', st === 'confirmed' ? 'ok' : 'warn')} ${a.reason ? esc(a.reason) : 'Absent day'}`,
          actions: st === 'pending' ? [
            { label: 'Confirm', icon: 'check', onclick: `confirmAbsence(${Number(a.id)})` },
            { label: 'Delete', icon: 'trash', danger: true, onclick: `delAbsence(${Number(a.id)})` },
          ] : null,
          end: st === 'pending' ? '' : delOnly(`delAbsence(${Number(a.id)})`),
        });
      }).join('') : empty('No absences recorded', 'calendar', { sm: true })}</div>`;
  } else if (tab === 'advance') {
    const owing = advances.filter((a) => !a.complete && (a.status || 'approved') === 'approved')
      .reduce((t, a) => t + (a.total - a.paid_amount), 0);
    inner = `<button class="btn list-add" onclick="addAdvance(${id})">＋ Add advance</button>
      ${owing ? figHero('Still to come off', money0(owing), 'Comes off her salary month by month') : ''}
      ${advances.length ? advances.map((a) => advanceCard(a, true)).join('') : empty('No advances', 'banknote', 'An advance handed to her shows here, with each month it comes off.')}`;
  } else {
    // The whole month, not only the days somebody turned up. A sheet that lists
    // nine days out of thirty does not say whether the other twenty-one were
    // days off, leave, or absence — which is the thing being looked for.
    const sheet = await GET(`/api/staff/${id}/salary?month=${month}`);
    const shown = sheet.days.filter((d) => d.status !== 'future').reverse();
    inner = `${monthBox({ value: month, onchange: 'setSalMonth(this.value)', placeholder: 'Pick a month', label: 'Attendance month' })}
      <div class="hint" style="margin-bottom:8px">Staff check themselves in/out from their account. Every other working day counts as an absence. <b>Tap any day to put it right.</b></div>
      <div class="card"><div class="tbl-wrap"><table class="att-tbl"><thead><tr><th>Day</th><th>Status</th><th>In</th><th>Out</th></tr></thead>
      <tbody>${shown.length ? shown.map((d) => `<tr class="${d.status}" style="cursor:pointer" onclick="fixStaffDay(${id},${jsq(d.date)},'${esc(d.check_in || '')}','${esc(d.check_out || '')}')">
        <td>${esc(fmtDay(d.date))}</td>
        <td>${attBadge(d)}</td>
        <td>${esc(d.check_in || '—')}${d.late_min ? ` <span class="att-note bad">+${fmtDur(d.late_min)}</span>` : ''}</td>
        <td>${esc(d.check_out || '—')}${d.ot_min ? ` <span class="att-note ok">+${fmtDur(d.ot_min)}</span>` : ''}${d.extra_hours ? `<div class="att-note ok" title="${esc(d.extra_note || '')}">+${fmtDur(Number(d.extra_hours) * 60)} home</div>` : ''}</td>
      </tr>`).join('') : `<tr><td colspan="4">${empty('Nothing for this month', 'calendar', { sm: true })}</td></tr>`}</tbody></table></div></div>
      <div class="hint" style="margin-top:8px">${sheet.present_days} present · ${sheet.absent_days} absent · ${sheet.paid_leave_days} paid leave · ${sheet.off_days} day(s) off${sheet.extra_hours ? ` · ${fmtDur(Number(sheet.extra_hours) * 60)} worked from home` : ''}</div>`;
  }
  // Her tabs are sections of one screen, so they use the tab strip; chips are
  // kept for filters (and for the weekday toggles on the overview).
  c.innerHTML = title(s.name || 'Staff', 'user') +
    `<div class="sub muted page-sub">${esc(roleLabel(s.role))}${s.job_title ? ' · ' + esc(s.job_title) : ''}</div>
    ${tabsBar(tabs, tab, 'staffTab2')}` + inner;
  // Only once the card is actually in the page: called any earlier it looks for
  // an element that is still a string.
  if (tab === 'overview') runningMonth(id);
};
/* A day put right, for somebody else. Everybody but the owner has to ask for a
   manual log and wait to be approved — which is the right way round for them,
   and no way at all for him when the day is plainly wrong and the woman it
   belongs to has already told him what it was. A day already written down is
   corrected rather than written a second time, and clearing both times leaves
   the day as it stands rather than emptying it. */
window.fixStaffDay = (id, date, ci, co) => {
  const who = ((window._staff || []).find((x) => x.id === id) || {}).name || 'this day';
  formModal(`Put ${fmtDay(date)} right`, [
    { name: 'check_in', label: 'Came in at', type: 'time', value: ci || '' },
    { name: 'check_out', label: 'Went home at', type: 'time', value: co || '' },
    { name: 'note', label: 'Why (optional)', value: '' },
  ], async (d) => {
    if (!d.check_in && !d.check_out) throw new Error('Put in a time first — a day with neither is not a correction.');
    const r = await POST('/api/attendance', {
      user_id: id, date, check_in: d.check_in || null, check_out: d.check_out || null,
      note: d.note || `put right by ${state.user.name}`,
    });
    toast(r && r.corrected ? 'Day put right ✓' : 'Day written down ✓');
    go(state.page);
  }, { hint: `${who} · the hours she actually kept` });
};

// What a day on the sheet is, in one word.
window.attBadge = (d) => (d.off_day_worked
  ? '<span class="pill ok">Day off · came in</span>'
  : {
    present:      '<span class="pill ok">Present</span>',
    absent:       '<span class="pill bad">Absent</span>',
    paid_leave:   '<span class="pill ok">Paid absence</span>',
    unpaid_leave: '<span class="pill bad">Unpaid leave</span>',
    off:          '<span class="pill muted">Day off · paid</span>',
    // Two kinds of day went into the sheet and never reached this list, so each
    // of them showed as a day with no word against it at all — the one state a
    // row must never be in, on a table somebody reads to check a deduction.
    unpaid_off:   '<span class="pill warn">Day off · unpaid</span>',
    gone:         '<span class="pill muted">Left the studio</span>',
    today:        '<span class="pill warn">Today — not in yet</span>',
  }[d.status] || '');

/* What the month has come to so far, filled in after the page draws so the rest
   of the screen is not held up waiting for it. It moves with every check-in and
   check-out, because the days are counted up to today rather than taken off a
   full month at the end of it. */
window.runningMonth = async (id) => {
  const el = document.getElementById('mtdCard');
  if (!el) return;
  let m;
  try { m = await GET(`/api/staff/${id}/salary`); }
  // A failure gets the red "Try again" box, so it never reads as a month with
  // nothing in it.
  catch (e) { el.innerHTML = errorBlock(e, `runningMonth(${Number(id)})`); return; }
  if (!document.getElementById('mtdCard')) return; // the page moved on
  el.innerHTML = `
    <div class="net-line">
      <div class="t-label">Earned up to ${esc(fmtDay(m.as_of))}</div>
      <div class="t-fig ok">${money0(m.earned_to_date)}</div>
    </div>
    <div class="divider"></div>
    ${kv('Days paid so far', `${m.paid_days} × ${esc(moneyText(m.daily))}`)}
    ${kv('Present', `${m.present_days} day(s)`)}
    ${kv('Absent so far', `${m.absent_days} day(s)`, m.absent_days ? 'bad' : '')}
    ${m.paid_leave_days ? kv('Paid leave', `${m.paid_leave_days} day(s)`, 'ok') : ''}
    ${m.late_minutes ? kv('− Late', `${fmtDur(m.late_minutes)} ×${m.late_mult || 1} · ${esc(moneyText(m.late_deduction))}`, 'bad') : ''}
    ${m.overtime_minutes ? kv('+ Overtime', `${fmtDur(m.overtime_minutes)} · ${esc(moneyText(m.overtime_pay))}`, 'ok') : ''}
    ${m.advances ? kv('− Advances', money(m.advances), 'bad') : ''}
    <div class="hint" style="margin:8px 2px 0">Updates itself as the day is checked in and out. The full month's figure is on the Salary tab.</div>`;
};

window.addStaff = () => formModal('New staff member', [
  { name: 'name', label: 'Name', required: true },
  { name: 'role', label: 'Role', type: 'select', value: 'staff', options: [{ value: 'staff', label: 'Staff (dresses + attendance)' }, { value: 'manager', label: 'Manager (students, payments, rounds, courses)' }] },
  { name: 'phone', label: 'Phone' },
  { name: 'email', label: 'Email (login)', type: 'email' },
  { name: 'password', label: 'Password (optional)', type: 'password', placeholder: 'leave blank — they pick it from their invite link' },
  { name: 'job_title', label: 'Job title' },
  { name: 'base_salary', label: 'Base salary', type: 'number' },
  { name: 'shift_start', label: 'Starts at (leave empty for the studio hours)', type: 'time' },
  { name: 'shift_end', label: 'Ends at', type: 'time' },
  { name: 'hire_date', label: 'Hire date', type: 'date' },
], async (d) => {
  d.role = d.role === 'manager' ? 'manager' : 'staff';
  if (!d.password) delete d.password;
  const r = await POST('/api/users', d); toast('Added'); go('staff');
  if (r && r.invite_link) setTimeout(() => showInviteLink(d.name, r.invite_link, d.phone)); // after the form closes itself
});
window.editStaff = (id) => {
  const s = window._staff.find((x) => x.id === id);
  formModal('Edit staff', [
    { name: 'name', label: 'Name', required: true, value: s.name },
    { name: 'role', label: 'Role', type: 'select', value: s.role, options: [{ value: 'staff', label: 'Staff (dresses + attendance)' }, { value: 'manager', label: 'Manager (students, payments, rounds, courses)' }] },
    { name: 'phone', label: 'Phone', value: s.phone },
    { name: 'email', label: 'Email', type: 'email', value: s.email },
    { name: 'password', label: 'New password (optional)' },
    { name: 'job_title', label: 'Job title', value: s.job_title },
    { name: 'base_salary', label: 'Base salary', type: 'number', value: s.base_salary },
    { name: 'shift_start', label: 'Starts at (empty = the studio hours)', type: 'time', value: s.shift_start },
    { name: 'shift_end', label: 'Ends at', type: 'time', value: s.shift_end },
    { name: 'hire_date', label: 'Hire date', type: 'date', value: s.hire_date },
  ], async (d) => { d.role = d.role === 'manager' ? 'manager' : 'staff'; await PUT('/api/users/' + id, d); toast('Saved'); go(state.page); });
};
/* Sick days and annual days cost her nothing — the salary already knew that and
   there was nowhere to write one down, so every sick day she took was read as a
   day she simply did not come and came off her pay. */
window.addLeave = (id) => formModal('Days off', [
  { name: 'from_date', label: 'From', type: 'date', required: true, value: today() },
  { name: 'to_date', label: 'To (same day if it is one day)', type: 'date', required: true, value: today() },
  { name: 'type', label: 'What kind', type: 'select', value: 'sick', options: [
    { value: 'sick', label: 'Sick — paid, costs her nothing' },
    { value: 'annual', label: 'Annual — paid, costs her nothing' },
    { value: 'unpaid', label: 'Unpaid — comes off her pay' },
  ] },
  { name: 'reason', label: 'Why (optional)' },
], async (d) => {
  if (String(d.to_date) < String(d.from_date)) throw new Error('The last day cannot come before the first.');
  await POST('/api/leaves', { ...d, user_id: id, status: 'approved' });
  toast('Written down ✓'); go(state.page);
}, { perStep: 4 });
window.approveLeave = async (lid) => { await PUT('/api/leaves/' + lid, { status: 'approved' }); toast('Approved ✓'); go(state.page); };
window.delLeave = async (lid) => {
  if (!confirm('Take these days off the record?\n\nIf they were paid days, they go back to counting as days she missed.')) return;
  await DEL('/api/leaves/' + lid); toast('Removed ✓'); go(state.page);
};

window.addAbsence = (id) => formModal('Add absence', [
  { name: 'date', label: 'Date', type: 'date', required: true, value: today() },
  { name: 'reason', label: 'Reason (optional)' },
], async (d) => { d.user_id = id; await POST('/api/absences', d); toast('Added'); go('staffmember'); });
window.delAbsence = (aid) => confirmDel('Delete this absence?', async () => { await DEL('/api/absences/' + aid); go('staffmember'); });
window.confirmAbsence = async (aid) => { await PUT('/api/absences/' + aid + '/confirm', {}); toast('Confirmed'); go('staffmember'); };
const dayList = (v) => new Set(String(v || '').split(',').map((x) => x.trim()).filter(Boolean));
/* Making a day paid takes it off the unpaid list in the same breath: a day
   cannot be both, and leaving it on both would have the sheet deciding which
   one it meant. */
window.toggleOffDay = async (id, day) => {
  const s = (window._staff || []).find((x) => x.id === id) || {};
  const set = dayList(s.off_days);
  const unpaid = dayList(s.unpaid_off_days);
  set.has(day) ? set.delete(day) : (set.add(day), unpaid.delete(day));
  await PUT('/api/users/' + id, { off_days: [...set].join(','), unpaid_off_days: [...unpaid].join(',') });
  toast('Saved'); go('staffmember');
};
window.toggleUnpaidOffDay = async (id, day) => {
  const s = (window._staff || []).find((x) => x.id === id) || {};
  if (dayList(s.off_days).has(day)) return toast('That day is already a paid one');
  const unpaid = dayList(s.unpaid_off_days);
  unpaid.has(day) ? unpaid.delete(day) : unpaid.add(day);
  await PUT('/api/users/' + id, { unpaid_off_days: [...unpaid].join(',') });
  toast('Saved'); go('staffmember');
};
/* Writing down that somebody has gone, and taking it back if she returns.
   The date matters more than it looks: it is the line the salary sheet stops
   at, so everything after it stops being an absence and stops being paid. */
window.markLeft = (id, current) => formModal(current ? 'Change her last day' : 'She has left the studio', [
  { name: 'left_on', label: 'Her last day here', type: 'date', required: true, value: current || today() },
], async (d) => {
  if (!d.left_on) throw new Error('Pick the last day she worked.');
  await PUT('/api/users/' + id, { left_on: d.left_on });
  toast(current ? 'Changed' : 'Written down');
  window._staffTab2 = 'settle';
  go('staffmember');
}, { hint: 'The last day she actually came in. Nothing after it is counted as an absence, and nothing after it is paid — so a day too far pays for days she was not here.' });
/* Recording the settling-up. The dialog names every row it is about to write,
   because this one tap can add several — and somebody who meant only to tick
   the advance off should see the salary months before, not after. */
window.settleUp = (id, months, advanceLeft) => {
  const lines = (months || []).map((m) => `   · ${monthLabel(m.m)} — ${moneyText(m.a)}`);
  const msg = `Record that this is settled?\n\nThis writes down:\n`
    + (lines.length ? `\n${lines.length} salary payment(s):\n${lines.join('\n')}\n` : '\nNo salary payments — every month is already recorded as sent.\n')
    + (advanceLeft ? `\nAnd the ${moneyText(advanceLeft)} still standing on her advance, ticked off as recovered.\n` : '\nHer advance is already fully recovered.\n')
    + `\nEach row can be deleted on its own afterwards if you need to put it right.`;
  confirmDel(msg, async () => {
    const r = await POST(`/api/staff/${id}/settlement`, { months: (months || []).map((m) => m.m) });
    toast(`Recorded · ${(r.salary_payments || []).length} month(s), ${r.instalments_settled || 0} instalment(s)`);
    go('staffmember');
  }, { yes: 'Record it' });
};
/* Taking somebody off the records for good.
   The endpoint has always been there; nothing on the staff screen reached it,
   so it could not be done at all. It cascades: her days, her leave, her
   advances, every salary recorded as sent to her. That is the whole of what
   the studio can later say about what it paid her, so the dialog names each
   kind before it goes, and her name has to be typed to be sure it is her. */
window.delStaff = async (id, name) => {
  const typed = await askSheet({ title: `Remove ${name} from the records?`, yes: 'Remove', danger: true,
    input: { label: 'To go ahead, type her name' },
    text: `This destroys, for good:\n`
    + `   · every day of attendance\n`
    + `   · her days off, her leave and her absences\n`
    + `   · her advances, and what was still standing on them\n`
    + `   · every salary recorded as sent to her, and the settling-up\n\n`
    + `After this the studio can no longer say what it paid her.\n`
    + `"She has left the studio" keeps all of it and takes her off the payroll just the same.` });
  if (typed === null) return;
  if (typed.trim() !== String(name).trim()) return toast('The name did not match — nothing was removed');
  await DEL('/api/users/' + id);
  toast(`${name} was removed`);
  go('staff');
};
window.markBack = (id) => confirmDel(
  'She is back?\n\nHer last day comes off, and her sheet goes back to counting every day of the month as it did before.',
  async () => { await PUT('/api/users/' + id, { left_on: '' }); toast('Done'); window._staffTab2 = 'overview'; go('staffmember'); });
window.addAdjustment = (id, type, month) => formModal(type === 'bonus' ? 'Add bonus' : 'Add deduction', [
  { name: 'amount', label: 'Amount', type: 'number', required: true },
  { name: 'month', label: 'Month', type: 'month', value: month },
  { name: 'note', label: 'Note (optional)' },
], async (d) => { d.user_id = id; d.type = type; await POST('/api/adjustments', d); toast('Saved'); go('staffmember'); });
window.delAdjustment = (aid) => confirmDel('Delete this?', async () => { await DEL('/api/adjustments/' + aid); go('staffmember'); });
window.addAdvance = (id) => formModal('Add advance', [
  { name: 'amount', label: 'Amount handed over', type: 'number', required: true },
  { name: 'instalments', label: 'Over how many months', type: 'number', value: 1 },
  { name: 'month', label: 'First deduction from', type: 'month', value: today().slice(0, 7) },
  { name: 'note', label: 'Note (optional)' },
], async (d) => {
  d.user_id = id;
  const r = await POST('/api/advances', d);
  toast(r.instalments > 1 ? `Split over ${r.instalments} months ✓` : 'Added');
  go('staffmember');
});
window.markInstalment = async (aid, paid) => {
  await PUT('/api/advances/' + aid + '/paid', { paid: paid ? 1 : 0 });
  go(state.page);
};

/* An advance as the thing it is: what was handed over, over how many months, how
   much of it has come off a salary, and what is left. Each month underneath says
   whether it has been taken yet. */
function advanceCard(a, canEdit) {
  const st = a.status || 'approved';
  const stPill = pillHtml(st === 'approved' ? 'Approved' : st === 'rejected' ? 'Rejected' : 'Pending', st === 'approved' ? 'ok' : st === 'rejected' ? 'bad' : 'warn');
  const multi = a.instalments > 1;
  const left = Math.round((a.total - a.paid_amount) * 100) / 100;
  const decide = st === 'pending' && canEdit;
  // Approve / Reject sit on their own line under the row: the row stays one
  // line wide on a phone, and both buttons keep a full 40 px. Rejecting is a
  // decision, not a delete, so it is not red.
  return `<div class="card adv-card${a.complete ? ' done' : ''}">
    ${listRow({
    icon: a.complete ? 'check' : 'banknote',
    titleHtml: money(a.total),
    sub: `${a.complete ? pillHtml('Complete', 'ok') : stPill} ${multi ? `${a.instalments} month(s) · ${a.paid_count} paid` : (a.month ? 'Deduct ' + esc(fmtMonth(a.month, true)) : 'No month set')}${a.note ? ` · <bdi>${esc(a.note)}</bdi>` : ''}`,
    end: !decide && canEdit ? iconBtn('trash', 'Delete advance', `delAdvance(${Number(a.id)})`, 'danger plain') : '',
  })}
    ${decide ? `<div class="btn-row even decide"><button class="btn sm" onclick="approveAdvance(${Number(a.id)},1)">Approve</button><button class="btn sec sm" onclick="approveAdvance(${Number(a.id)},0)">Reject</button></div>` : ''}
    ${multi ? `<div class="adv-bar"><span style="width:${Math.round((a.paid_count / a.instalments) * 100)}%"></span></div>
      <div class="adv-left">${a.complete ? 'Paid off in full' : `${money(left)} still to come off`}</div>
      <div class="adv-parts">${a.parts.map((p) => `<div class="adv-part${p.paid ? ' paid' : ''}">
        <span class="ap-m">${esc(p.month ? fmtMonth(p.month, true) : '—')}</span>
        <span class="ap-a">${money(p.amount)}</span>
        ${canEdit
          ? `<button class="ap-s" onclick="markInstalment(${p.id},${p.paid ? 0 : 1})">${p.paid ? 'Paid ✓' : 'Mark paid'}</button>`
          : `<span class="ap-s ${p.paid ? 'on' : ''}">${p.paid ? 'Paid ✓' : 'Due'}</span>`}
      </div>`).join('')}</div>` : ''}
  </div>`;
}
window.delAdvance = (aid) => confirmDel('Delete this advance?', async () => { await DEL('/api/advances/' + aid); go('staffmember'); });
window.sendSalary = (id, net, month) => formModal('Send salary', [
  { name: 'month', label: 'Month', type: 'month', value: month },
  { name: 'amount', label: 'Amount', type: 'number', value: net },
  { name: 'note', label: 'Note (optional)' },
  { name: 'image', label: 'Transfer screenshot', type: 'image' },
], async (d) => {
  d.user_id = id;
  if (!d.amount && d.amount !== 0) d.amount = net; // keep the prefilled amount if the field was left as-is
  try { await POST('/api/salary-payments', d); toast('Salary sent ✓'); go('staffmember'); }
  catch (e) {
    // That month is already paid. It is nearly always a second tap on Send, so
    // the question is asked rather than the money quietly sent twice.
    if (/already sent/i.test(e.message || '')) {
      if (!(await askSheet({ title: 'Already sent for that month', text: `${e.message}\n\nSend it anyway, as a second payment for that month?`,
        yes: 'Send it anyway' }))) throw e;
      await POST('/api/salary-payments', { ...d, force: 1 });
      toast('Sent as a second payment ✓'); go('staffmember');
      return;
    }
    toast(e.message || 'Could not send salary — try again', 'error'); throw e;
  }
});
window.delSalaryPay = (pid) => confirmDel('Delete this salary payment?', async () => { await DEL('/api/salary-payments/' + pid); go('staffmember'); });
window.approveAdvance = async (aid, ok) => { await PUT('/api/advances/' + aid, { status: ok ? 'approved' : 'rejected' }); toast(ok ? 'Approved' : 'Rejected'); go('staffmember'); };

/* ============ CONFIGURATION (admin settings) ============ */
/* ============ ATTENDANCE REQUESTS (manual log approvals) ============ */
PAGES.attreqs = async (c) => {
  if (noRight(c, 'attreqs')) return;
  const reqs = await GET('/api/attendance-requests');
  const pending = reqs.filter((r) => r.status === 'pending');
  const decided = reqs.filter((r) => r.status !== 'pending');
  const kindLbl = (k) => (k === 'in' ? 'Check-in' : 'Check-out');
  // The name and the reason get the whole width of the row; Approve / Reject
  // go on their own line underneath, each a full 40 px.
  const row = (r, act) => `<div class="decide-item">${listRow({
    icon: 'clock',
    title: `${r.user_name || ''} · ${kindLbl(r.kind)}${r.time ? ' ' + r.time : ''}`,
    // in the history nearly every request was approved, so only the exception
    // carries a word: a rejected one says so, an approved one says nothing
    sub: `${r.status === 'rejected' ? pillHtml('Rejected', 'bad') + ' ' : ''}${esc(fmtDay(r.date))}${r.reason ? ' · ' + esc(r.reason) : ''}`,
  })}${act ? `<div class="btn-row even decide"><button class="btn sm" onclick="decideAttReq(${Number(r.id)},'approved')">Approve</button><button class="btn sec sm" onclick="decideAttReq(${Number(r.id)},'rejected')">Reject</button></div>` : ''}</div>`;
  c.innerHTML = pageHead('Attendance requests', 'clock') +
    `<div class="sec-title">Pending (${pending.length})</div>
     ${pending.length ? `<div class="card list">${pending.map((r) => row(r, true)).join('')}</div>` : empty('No pending requests', 'clock', 'A manual check-in or check-out waiting for you shows here.')}
     ${decided.length ? `<div class="sec-title">History</div><div class="card list">${decided.slice(0, 40).map((r) => row(r, false)).join('')}</div>` : ''}`;
};
window.decideAttReq = async (id, status) => { await PUT('/api/attendance-requests/' + id + '/decide', { status }); toast(status === 'approved' ? 'Approved ✓' : 'Rejected'); go('attreqs'); };

PAGES.config = async (c) => {
  if (noRight(c, 'config')) return;
  const s = await GET('/api/settings');
  let tab = window._cfgTab || 'academy';
  if (tab === 'backup' && !canApp('settings', 'full')) tab = 'academy';
  const tabs = [['academy', 'Academy', 'graduation-cap'], ['salary', 'Salary & work', 'coins'], ['location', 'Location', 'map-pin'], ['payment', 'Payment', 'credit-card'], ['perms', 'Rights', 'lock'],
    ...(canApp('settings', 'full') ? [['backup', 'Backup', 'save']] : [])];
  let inner = '';
  if (tab === 'academy') {
    inner = `<div class="card"><label>Academy name</label><input id="cfg_academy_name" value="${esc(s.academy_name || '')}" />
      <button class="btn cfg-save" onclick="saveCfg(['academy_name'])">Save</button></div>`;
  } else if (tab === 'salary') {
    inner = `<div class="card">
      <label>Working days per month</label><input id="cfg_work_days_per_month" type="number" inputmode="numeric" value="${esc(s.work_days_per_month || '30')}" />
      <div class="hint mt6">The salary is divided over this many days. Days off and approved leave are paid, so this is the whole month — 30 — not just the days somebody is expected in.</div>
      <label>Check-in time</label><input id="cfg_check_in_time" type="time" value="${esc(s.check_in_time || '09:00')}" />
      <label>Check-out time</label><input id="cfg_check_out_time" type="time" value="${esc(s.check_out_time || '17:00')}" />
      <label>Late grace (minutes)</label><input id="cfg_late_grace_min" type="number" inputmode="numeric" value="${esc(s.late_grace_min || '15')}" />
      <label>Overtime and lateness multiplier (×)</label><input id="cfg_overtime_mult" type="number" inputmode="decimal" step="0.1" value="${esc(s.overtime_mult || '1.5')}" />
      <div class="hint mt6">One number, both directions: an extra hour pays this much, and an hour late costs this much.</div>
      <div class="hint mt6">Daily = base ÷ working days · Hourly = daily ÷ (check-out − check-in). Lateness beyond the grace and overtime are both counted at the multiplier, one off and one on. Each staff's paid weekly off-days are set on their profile — and a day off she comes in on anyway counts as overtime from the first hour to the last.</div>
      <button class="btn cfg-save" onclick="saveCfg(['work_days_per_month','check_in_time','check_out_time','late_grace_min','overtime_mult'])">Save</button></div>`;
  } else if (tab === 'location') {
    const gLat = esc(s.geo_lat || ''), gLng = esc(s.geo_lng || '');
    inner = `<div class="card">
        <div class="t-card">The studio pin</div>
        <div class="geo-pin" id="geoPin">${geoPinHtml(gLat, gLng)}</div>

        <label class="cfg-step">1 · I'm at the studio now</label>
        <button class="btn sec cfg-act" onclick="captureGeo()">Use my current location</button>

        <label class="cfg-step">2 · Paste a Google Maps link</label>
        <input id="geoPaste" placeholder="https://www.google.com/maps/@30.0444,31.2357,17z" />
        <button class="btn sec cfg-act" onclick="geoFromLink()">Read the pin from this link</button>
        <div class="hint mt6" id="geoPasteHint">On Google Maps, long-press the exact spot, then Share → Copy link. A short <span dir="ltr">maps.app.goo.gl</span> link works — it gets opened for you.</div>

        <label class="cfg-step">3 · Type the coordinates</label>
        <div class="cfg-two">
          <div><label>Latitude</label><input id="cfg_geo_lat" inputmode="decimal" value="${gLat}" oninput="geoEcho()" placeholder="30.044400" /></div>
          <div><label>Longitude</label><input id="cfg_geo_lng" inputmode="decimal" value="${gLng}" oninput="geoEcho()" placeholder="31.235700" /></div>
        </div>
      </div>

      <div class="card">
        <label class="mt0">Require location for check-in / out</label>
        <select id="cfg_geo_enabled"><option value="0" ${s.geo_enabled !== '1' ? 'selected' : ''}>No — allow from anywhere</option><option value="1" ${s.geo_enabled === '1' ? 'selected' : ''}>Yes — only at the studio</option></select>
        <label>Allowed radius (metres)</label>
        <input id="cfg_geo_radius" type="number" inputmode="numeric" value="${esc(s.geo_radius || '150')}" />
        <div class="hint mt6">Staff & students can only check in or out inside a circle this wide around the pin. Set the switch to “No” to allow from anywhere.</div>
        <button class="btn cfg-save" onclick="saveCfg(['geo_enabled','geo_lat','geo_lng','geo_radius'])">Save the pin & the rule</button>
      </div>`;
  } else if (tab === 'backup') {
    const st = await GET('/api/storage').catch(() => null);
    inner = `${st ? `<div class="card" style="border-inline-start:4px solid ${st.persistent ? 'var(--ok)' : 'var(--bad)'}">
        <div class="t-card">${st.persistent ? 'Your data is on a permanent disk' : 'Your data is NOT on a permanent disk'}</div>
        <div class="hint mt6">${st.persistent
          ? 'It survives a restart and a new version. Nothing to do.'
          : 'It is inside the app, so a restart or a new version wipes it. Set DATA_DIR to a mounted volume on your host, then restart.'}</div>
        <div class="hint cfg-mono">
          database → ${esc(st.data_dir)}<br/>photos &nbsp;&nbsp;→ ${esc(st.upload_dir)} ${st.uploads_persistent ? '' : ic('alert', 16, 'ic-lead')}</div>
      </div>` : ''}
      <div class="card">
        <div class="t-card">Download a copy of everything</div>
        <div class="hint mt6">Students, dresses, payments, salaries, attendance — the whole database in one file. Keep it somewhere safe: on hosting without a permanent disk, the app's own copy is wiped every time it restarts.</div>
        <button class="btn cfg-save" onclick="downloadBackup('db')">${ic('download', 16, 'ic-lead')}︎ Download backup</button>
        <button class="btn sec cfg-act" onclick="downloadBackup('json')">${ic('download', 16, 'ic-lead')}︎ Readable copy (JSON)</button>
        <div class="hint mt10">The backup restores the app exactly as it is now. The readable copy opens in any browser or notes app if you just need to look something up. Neither includes uploaded photos.</div>
      </div>
      ${st && st.photos ? `<div class="card">
        <div class="t-card">Download the photos</div>
        <div class="hint mt6">${st.photos} file${st.photos === 1 ? '' : 's'} (${mb(st.photos_bytes)}) — dress photos, fitting shots, receipts and profile pictures. These are files, not rows, so no backup above contains them: leaving this hosting without them loses them.</div>
        <button class="btn sec cfg-act" onclick="downloadPhotos()">${ic('download', 16, 'ic-lead')}︎ Download all photos (ZIP)</button>
        <div class="hint mt10">Opens on any phone or computer without installing anything. To put them back, upload them again — or copy them into the new host's uploads folder under the same names.</div>
      </div>` : ''}
      <div class="card">
        <div class="t-card">Put a backup back</div>
        <div class="hint mt6">Pick a backup file you downloaded before. Anything already here is kept — only what is missing is put back — so this is safe to run even if the app is not empty.</div>
        <button class="btn sec cfg-act" onclick="pickRestore()">${ic('upload', 16, 'ic-lead')}︎ Restore from a backup file</button>
      </div>`;
  } else if (tab === 'perms') {
    inner = await permissionsPane();
  } else {
    inner = `<div class="card"><label>Currency</label><input id="cfg_currency" value="${esc(s.currency || 'EGP')}" />
      <div class="hint mt6">Shown next to all amounts across the app.</div>
      <button class="btn cfg-save" onclick="saveCfg(['currency'])">Save</button></div>`;
  }
  // The settings sections are tabs of one screen, drawn as the tab strip.
  c.innerHTML = title('Configuration', 'settings') + tabsBar(tabs, tab, 'cfgTab') + inner;
};
window.cfgTab = (t) => { window._cfgTab = t; go('config'); };
/* Straight navigation rather than fetch-to-blob: the endpoint sends the filename
   in Content-Disposition, and phone browsers save that far more reliably than a
   blob URL. The service worker leaves /api alone, so this is a real download. */
/* Restoring from the phone. Hosting without a permanent disk starts the app
   empty after a redeploy, and there is no terminal to run the script on — so the
   file goes back the same way it came out. */
window.pickRestore = () => {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    let payload;
    try { payload = JSON.parse(await f.text()); }
    catch (e) { return toast('That file is not a backup', 'error'); }
    const taken = payload.exported_at ? new Date(payload.exported_at).toLocaleString() : 'an unknown date';
    if (!confirm(`Restore from this backup?\n\nTaken: ${taken}\n\nAnything already in the app is kept — only what is missing is put back.`)) return;
    toast('Restoring…');
    try {
      const r = await POST('/api/restore', { backup: payload });
      toast(`Restored ${r.written} row(s) ✓`);
      if (r.needPassword) alert(`${r.needPassword} account(s) came back without a password — nobody can sign in to them until you set one.\n\nAsk for a password reset for each, or add them again.`);
      go('config');
    } catch (e) { toast(e.message, 'error'); }
  };
  inp.click();
};
// Bytes as a person reads them, so "how big is this download" has an answer.
const mb = (n) => {
  const b = Number(n || 0);
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return Math.round(b / 1024) + ' KB';
  return (b / (1024 * 1024)).toFixed(1) + ' MB';
};
window.downloadPhotos = () => {
  const a = document.createElement('a');
  a.href = '/api/uploads.zip';
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('Packing the photos… a large one takes a moment');
};
window.downloadBackup = (kind) => {
  const a = document.createElement('a');
  a.href = kind === 'json' ? '/api/backup.json' : '/api/backup';
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('Preparing your backup…');
};
window.geoPinHtml = (lat, lng) => {
  if (!lat || !lng) return `<span class="gp-dot">${ic('map-pin')}</span><span class="gp-txt" style="opacity:.6">No pin set yet — choose one of the three ways below.</span>`;
  const q = encodeURIComponent(lat + ',' + lng);
  return `<span class="gp-dot">${ic('map-pin')}</span><span class="gp-txt">${esc(lat)}, ${esc(lng)}</span>` +
    `<a class="gp-open" href="https://www.google.com/maps?q=${q}" target="_blank" rel="noopener">Check on the map</a>`;
};
window.geoEcho = () => {
  const lat = (document.getElementById('cfg_geo_lat') || {}).value || '';
  const lng = (document.getElementById('cfg_geo_lng') || {}).value || '';
  const pin = document.getElementById('geoPin');
  if (pin) pin.innerHTML = geoPinHtml(lat.trim(), lng.trim());
};
window.setGeo = (lat, lng) => {
  document.getElementById('cfg_geo_lat').value = lat;
  document.getElementById('cfg_geo_lng').value = lng;
  geoEcho();
};
/* Pull "lat,lng" out of whatever Google Maps handed the user. */
window.parseLatLng = (text) => {
  const t = String(text || '').trim();
  if (!t) return null;
  const ok = (a, b) => {
    const la = parseFloat(a), ln = parseFloat(b);
    if (!isFinite(la) || !isFinite(ln)) return null;
    if (Math.abs(la) > 90 || Math.abs(ln) > 180) return null;
    return { lat: la.toFixed(6), lng: ln.toFixed(6) };
  };
  const N = '(-?\\d{1,3}(?:\\.\\d+)?)';
  let m = t.match(new RegExp('!3d' + N + '.*?!4d' + N));           // place pages
  if (m) return ok(m[1], m[2]);
  m = t.match(new RegExp('@' + N + ',' + N));                       // /maps/@lat,lng,17z
  if (m) return ok(m[1], m[2]);
  m = t.match(new RegExp('[?&](?:q|ll|sll|daddr|center|destination)=' + N + '(?:,|%2C)\\s*' + N, 'i'));
  if (m) return ok(m[1], m[2]);
  m = t.match(new RegExp('^' + N + '\\s*,\\s*' + N + '$'));          // plain "30.04, 31.23"
  if (m) return ok(m[1], m[2]);
  return null;
};
window.geoFromLink = async () => {
  const el = document.getElementById('geoPaste'), hint = document.getElementById('geoPasteHint');
  const raw = (el.value || '').trim();
  const done = (h) => {
    setGeo(h.lat, h.lng);
    hint.className = 'hint';
    hint.textContent = 'Pin read from the link ✓ — now press Save below.';
    toast('Pin set ✓ — now Save');
  };
  const hit = parseLatLng(raw);
  if (hit) return done(hit);

  // A link shared from the Maps app carries an identifier, not coordinates. The
  // app cannot open it — Google answers the browser without the header that
  // would let this page read the reply — so the server opens it instead.
  if (/goo\.gl|maps\.app|g\.co|google\./i.test(raw)) {
    hint.className = 'hint';
    hint.textContent = 'Opening the link…';
    try { return done(await POST('/api/geo/resolve', { link: raw })); }
    catch (e) {
      hint.className = 'hint err';
      hint.textContent = e.message || 'Could not read a pin from that link.';
      buzz();
      return;
    }
  }
  hint.className = 'hint err';
  hint.textContent = 'No coordinates in this text. It should carry something like @30.0444,31.2357 — or just type the two numbers below.';
  buzz();
};
window.captureGeo = async () => {
  toast('Getting location…');
  try {
    const pos = await getPosition(); // defined in portal.js
    setGeo(pos.coords.latitude.toFixed(6), pos.coords.longitude.toFixed(6));
    toast(`Location captured (±${Math.round(pos.coords.accuracy)}m) ✓ — now Save`);
  } catch (e) { toast(e && e.code === 1 ? 'Please allow location access' : 'Could not get location'); }
};
window.saveCfg = async (keys) => {
  const body = {};
  keys.forEach((k) => { const el = document.getElementById('cfg_' + k); if (el) body[k] = el.value; });
  await PUT('/api/settings', body);
  await loadConfig();
  toast('Saved'); go('config');
};

/* ============ ACCESS RIGHTS ============
   Rights are set per person (Members › 🔐 Rights). The role gives a starting
   preset; any app can then be raised or lowered for that one person. */
async function rightsMeta() {
  if (!state.rightsMeta) state.rightsMeta = await GET('/api/rights/meta');
  return state.rightsMeta;
}
const RT_LEVEL_CLS = { none: 'n', own: 'o', view: 'v', edit: 'e', approve: 'a', full: 'f' };
function rtLevelLabel(m, lv) { return (m.level_labels && m.level_labels[lv]) || lv; }
/* the apps a person can be given; "me" is everybody's own corner and not offered */
function rtApps(m) { return Object.keys(m.apps).filter((a) => a !== 'me'); }

/* Configuration › Rights: a short note and, to read only, what each role starts with */
async function permissionsPane() {
  const m = await rightsMeta();
  const roles = (m.roles || []).filter((r) => m.presets[r]);
  const cell = (lv) => `<span class="rt-lv ${RT_LEVEL_CLS[lv] || 'n'}">${esc(rtLevelLabel(m, lv))}</span>`;
  const flag = (on) => (on ? '<span class="rt-yes">✓</span>' : '<span class="muted">–</span>');
  // The role table is wider than a phone, so it is a wide sheet: it scrolls
  // sideways inside its card with the app names held still on the left.
  return `<div class="card">
      <div class="t-card">Rights are now set per person</div>
      <div class="hint mt6">Each person's role gives them the starting rights below. To give one person more or less, open <b>Members</b> and tap <b>${ic('lock', 16, 'ic-lead')}Rights</b> next to their name. Admins always have everything.</div>
      ${canApp('settings', 'view') ? `<button class="btn sec sm cfg-act" onclick="go('members')">${ic('users', 16, 'ic-lead')}Open Members</button>` : ''}
    </div>
    <div class="card"><div class="t-card">What each role starts with</div>
      <div class="tbl-wrap rt-tbl mt8"><table class="wide-table">
        <thead><tr><th>App</th>${roles.map((r) => `<th>${esc(roleLabel(r))}</th>`).join('')}</tr></thead>
        <tbody>${Object.keys(m.apps).map((a) => `<tr><td><span class="cell-clip">${esc(m.apps[a].label || a)}</span></td>
          ${roles.map((r) => `<td>${cell(m.presets[r].apps[a] || 'none')}</td>`).join('')}</tr>`).join('')}
          <tr><td><span class="cell-clip">Client names &amp; phones</span></td>${roles.map((r) => `<td>${flag(m.presets[r].clients)}</td>`).join('')}</tr>
          <tr><td>Money figures</td>${roles.map((r) => `<td>${flag(m.presets[r].money)}</td>`).join('')}</tr>
        </tbody></table></div></div>`;
}
PAGES.permissions = async (c) => {
  if (noRight(c, 'permissions')) return;
  c.innerHTML = title('Rights', 'lock') + await permissionsPane();
};

/* ---- one person's rights ---- */
let _rt = null; // the person being edited: { id, name, role, preset, apps, clients, money }
window.openRights = async (id) => {
  try {
    const [m, r] = await Promise.all([rightsMeta(), GET('/api/users/' + id + '/rights')]);
    const preset = r.preset || m.presets[r.role] || { apps: {}, clients: false, money: false };
    _rt = {
      id: r.user_id || id, name: r.name || '', role: r.role, custom: !!r.custom, preset,
      apps: { ...preset.apps, ...((r.rights && r.rights.apps) || {}) },
      clients: r.rights ? !!r.rights.clients : !!preset.clients,
      money: r.rights ? !!r.rights.money : !!preset.money,
    };
    drawRights();
    loadRightsLog(_rt.id);
  } catch (e) { toast(plainError(e), 'error'); }
};
function rtChanged() {
  const p = _rt.preset;
  return rtApps(state.rightsMeta).some((a) => (_rt.apps[a] || 'none') !== (p.apps[a] || 'none'))
    || _rt.clients !== !!p.clients || _rt.money !== !!p.money;
}
function rtRow(m, a) {
  const lv = _rt.apps[a] || 'none';
  const was = _rt.preset.apps[a] || 'none';
  const app = m.apps[a] || {};
  return `<div class="rt-row" id="rtRow_${esc(a)}">
    <div class="rt-app"><span>${esc(app.label || a)}</span>
      ${lv !== was ? `<span class="rt-chg" title="changed from preset"></span><span class="rt-chgt">changed from ${esc(roleLabel(_rt.role))} (${esc(rtLevelLabel(m, was))})</span>` : ''}</div>
    <div class="rt-seg" role="radiogroup" aria-label="${esc(app.label || a)}">${m.levels.map((l) =>
      `<button type="button" role="radio" aria-checked="${l === lv}" class="${l === lv ? 'on' : ''}" onclick="rtSet(${jsq(a)},${jsq(l)})">${esc(rtLevelLabel(m, l))}</button>`).join('')}</div>
    <select class="rt-sel" aria-label="${esc(app.label || a)}" onchange="rtSet(${jsq(a)},this.value)">${m.levels.map((l) =>
      `<option value="${esc(l)}" ${l === lv ? 'selected' : ''}>${esc(rtLevelLabel(m, l))}</option>`).join('')}</select>
  </div>`;
}
function rtSwitch(key, label, on, was) {
  return `<label class="rt-tog"><span>${esc(label)}${on !== was ? ' <span class="rt-chg" title="changed from preset"></span>' : ''}</span>
    <input type="checkbox" class="rt-sw" ${on ? 'checked' : ''} onchange="rtFlag(${jsq(key)},this.checked)" /></label>`;
}
function drawRights() {
  const m = state.rightsMeta;
  const changed = rtChanged();
  modal(`<h3>Rights</h3>
    <div class="rt-head"><div class="rt-who">${esc(_rt.name)}</div>
      <div class="rt-badges">${pillHtml(roleLabel(_rt.role), 'muted')}
        <span class="pill ${changed ? 'warn' : 'ok'}" id="rtBadge">${changed ? 'Custom · from ' + esc(roleLabel(_rt.role)) + ' preset' : esc(roleLabel(_rt.role)) + ' preset'}</span></div></div>
    <div id="rtRows">${rtApps(m).map((a) => rtRow(m, a)).join('')}</div>
    <div class="rt-flags" id="rtFlags">
      ${rtSwitch('clients', 'See client names & phones', _rt.clients, !!_rt.preset.clients)}
      ${rtSwitch('money', 'See money figures', _rt.money, !!_rt.preset.money)}
    </div>
    <div class="err hidden" id="rtErr"></div>
    <div class="hint mt10">Saving applies at once, also on their other phones. Every change is written to the history below.</div>
    <details class="rt-hist"><summary>History</summary><div id="rtLog"><div class="hint">Loading…</div></div></details>
    ${sheetFoot(`<button type="button" class="btn sec" onclick="rtReset()">↺ Reset to preset</button>
      <button type="button" class="btn" id="rtSave" onclick="rtSave()">Save rights</button>`)}`);
}
/* redraw only what moved, so the sheet does not jump back to the top */
function rtRefresh(app) {
  const m = state.rightsMeta;
  if (app) { const row = document.getElementById('rtRow_' + app); if (row) row.outerHTML = rtRow(m, app); }
  const fl = document.getElementById('rtFlags');
  if (fl) fl.innerHTML = rtSwitch('clients', 'See client names & phones', _rt.clients, !!_rt.preset.clients)
    + rtSwitch('money', 'See money figures', _rt.money, !!_rt.preset.money);
  const b = document.getElementById('rtBadge');
  if (b) {
    const changed = rtChanged();
    b.className = 'pill ' + (changed ? 'warn' : 'ok');
    b.textContent = changed ? 'Custom · from ' + roleLabel(_rt.role) + ' preset' : roleLabel(_rt.role) + ' preset';
  }
}
window.rtSet = (app, lv) => {
  if (!_rt || !state.rightsMeta.levels.includes(lv)) return;
  _rt.apps[app] = lv; rtRefresh(app);
};
window.rtFlag = (key, on) => {
  if (!_rt || (key !== 'clients' && key !== 'money')) return;
  _rt[key] = !!on; rtRefresh();
};
window.rtSave = async () => {
  const btn = document.getElementById('rtSave');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  try {
    const apps = {};
    rtApps(state.rightsMeta).forEach((a) => { apps[a] = _rt.apps[a] || 'none'; });
    const r = await PUT('/api/users/' + _rt.id + '/rights', { apps, clients: _rt.clients, money: _rt.money });
    toast(r && r.changed === false ? 'Nothing changed' : 'Rights saved ✓');
    closeModal(); go('members');
  } catch (e) {
    const x = document.getElementById('rtErr'); if (x) { x.textContent = e.message; x.classList.remove('hidden'); }
    if (btn) { btn.disabled = false; btn.textContent = 'Save rights'; }
  }
};
window.rtReset = () => confirmDel(`Put ${_rt.name}'s rights back to the ${roleLabel(_rt.role)} preset?`, async () => {
  const id = _rt.id;
  await PUT('/api/users/' + id + '/rights', { reset: true });
  toast('Back to the preset ✓');
  openRights(id);
});
/* a saved change, in words: what the person had on top of (or below) the preset */
function rtDiffText(raw) {
  if (!raw) return 'the role preset';
  let d; try { d = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return 'custom rights'; }
  if (!d || typeof d !== 'object') return 'the role preset';
  const m = state.rightsMeta || { apps: {}, level_labels: {} };
  const parts = Object.entries(d.apps || {}).map(([a, lv]) => `${(m.apps[a] && m.apps[a].label) || a} ${rtLevelLabel(m, lv)}`);
  if (typeof d.clients === 'boolean') parts.push('client names ' + (d.clients ? 'on' : 'off'));
  if (typeof d.money === 'boolean') parts.push('money ' + (d.money ? 'on' : 'off'));
  return parts.length ? parts.join(', ') : 'the role preset';
}
async function loadRightsLog(id) {
  let rows = [];
  let err = null;
  try { rows = await GET('/api/rights/log?user_id=' + encodeURIComponent(id)); } catch (e) { rows = null; err = e; }
  const el = document.getElementById('rtLog');
  if (!el || !_rt || _rt.id !== id) return;
  // A failed load says so, with a way to try again, rather than looking like
  // a person whose rights were never changed.
  if (!rows) { el.innerHTML = errorBlock(err, `loadRightsLog(${Number(id)})`); return; }
  if (!rows.length) { el.innerHTML = empty('No changes yet', 'clock', { sm: true, hint: 'This person has always had the preset.' }); return; }
  el.innerHTML = rows.slice(0, 15).map((x) => `<div class="rt-log">
      <div class="rt-log-h">${esc(fmtDay(x.created_at) + ' ' + String(x.created_at || '').slice(11, 16))} · by ${esc(x.changed_by_name || '—')}</div>
      <div>Now: ${esc(rtDiffText(x.new_rights))}</div>
      <div class="muted">Before: ${esc(rtDiffText(x.old_rights))}</div></div>`).join('');
}


/* ============ CUSTOMER SERVICE — the studio's inbox ============ */
PAGES.chats = async (c) => {
  const { threads } = await GET('/api/chats');
  window._chatsRefresh = () => go('chats');
  window._chatThreads = threads;
  const groups = [
    { key: 'dress', icon: 'dress', name: 'Couture', full: 'Daliessa Couture',
      c1: 'var(--accent-ink)', c2: 'var(--gold-light)', glow: 'var(--accent-ink-rgb)', blurb: 'Bookings, fittings and gown questions' },
    { key: 'course', icon: 'graduation-cap', name: 'Academy', full: 'Dalia Bassel Academy',
      c1: 'var(--primary-deep)', c2: 'var(--primary-mid)', glow: 'var(--primary-deep-rgb)', blurb: 'Rounds, fees and joining the course' },
    { key: 'general', icon: 'sparkles', name: 'Visitors', full: 'Visitors & general',
      c1: 'var(--teal)', c2: 'var(--teal-soft)', glow: 'var(--teal-rgb)', blurb: 'Everything else that comes in' },
  ];
  const of = (k) => threads.filter((t) => (t.topic || 'general') === k);
  const unreadOf = (k) => of(k).reduce((a, t) => a + (t.unread || 0), 0);
  // open on the pile that needs you, unless you already picked one
  const withNew = groups.find((g) => unreadOf(g.key));
  const cat = groups.some((g) => g.key === window._chatCat) ? window._chatCat : (withNew ? withNew.key : 'dress');
  window._chatCat = cat;
  const g = groups.find((x) => x.key === cat);
  const list = of(cat);
  const open = list.filter((t) => t.status !== 'closed').length;
  const total = threads.reduce((a, t) => a + (t.unread || 0), 0);

  c.innerHTML = '<div class="home-lux">' + title('Customer service', 'message-circle') +
    `<div class="card"><div class="t-card">${total ? `${total} new message${total === 1 ? '' : 's'}` : 'Nothing new'}</div>
      <div class="sub muted">${threads.length} conversation${threads.length === 1 ? '' : 's'} in total</div></div>
    <div class="cat-row">
      ${groups.map((x) => {
        const n = of(x.key).length, u = unreadOf(x.key);
        return `<button class="cat${x.key === cat ? ' on' : ''}" style="--c1:${x.c1};--c2:${x.c2};--glow:${x.glow}"
          onclick="chatCat('${x.key}')" aria-pressed="${x.key === cat}">
          ${u ? `<span class="cat-badge">${u}</span>` : ''}
          <span class="cat-ic">${glyph(x.icon, 22)}</span>
          <span class="cat-n">${x.name}</span>
          <span class="cat-c">${n} chat${n === 1 ? '' : 's'}</span>
        </button>`;
      }).join('')}
    </div>
    <div class="cat-head" style="--c1:${g.c1};--c2:${g.c2}">
      <div class="ch-name">${esc(g.full)}</div>
      <div class="ch-sub">${esc(g.blurb)} · ${open} open</div>
    </div>
    ${list.length ? `<div class="nav-list">${list.map(studioChatRow).join('')}</div>`
      : empty('Nothing here yet', g.icon, 'New conversations in this pile show here.')}
    </div>`;
  if (window._openChatAfter) { const id = window._openChatAfter; window._openChatAfter = null; openChat(id); }
};
window.chatCat = (k) => { window._chatCat = k; go('chats'); };

function studioChatRow(t) {
  const m = (window.TOPIC_META || {})[t.topic] || { icon: 'sparkles' };
  // the subject is in <bdi>: an Arabic subject otherwise split "22 Aug" in two
  return `<div class="chat-row studio" role="button" tabindex="0" onclick="openChat(${Number(t.id)})">
    <span class="ic">${esc(initials(t.user_name))}</span>
    <span class="txt">
      <span class="nm">${esc(t.user_name)} ${pillHtml(roleLabel(t.user_role), 'muted')}${t.status === 'closed' ? ' ' + pillHtml('handled', 'ok') : ''}</span>
      <span class="meta">${t.brief_line ? esc(t.brief_line) : (t.last_from_studio ? ic('undo', 14, 'ic-lead') : '') + esc((t.last_body || '').slice(0, 62) || 'No messages yet')}</span>
      <span class="when">${t.subject ? `<bdi>${esc(t.subject)}</bdi> · ` : ''}${esc(fmtDay(t.last_at))}</span></span>
    ${t.unread ? `<span class="chat-badge">${t.unread}</span>` : '<span class="chev">›</span>'}
  </div>`;
}


window.moveLine = async (lineId, dressId) => {
  await PUT('/api/purchase-lines/' + lineId, { dress_id: dressId ? Number(dressId) : null });
  toast(dressId ? 'Moved ✓' : 'Taken off the dress');
  window._purchases = await GET('/api/purchases');
  window._allDressesForPurchase = await GET('/api/dresses');
  window._dresses = window._allDressesForPurchase;
};

window.saveDressBrief = async (id) => {
  await PUT('/api/dresses/' + id, { brief: readBrief('od_') });
  toast('Saved ✓'); window._dressTab = 'occasion'; refreshDress(id);
};

/* Every app is a merged screen in GROUPS. One that has no page of its own yet
   (Dresses, HR, Payroll, Finance, Purchases, Feed, Messages…) is drawn as its
   tabs here; a page defined for it later (portal.js) still takes precedence. */
for (const k of Object.keys(GROUPS)) if (typeof PAGES[k] !== 'function') PAGES[k] = groupPage(k);
