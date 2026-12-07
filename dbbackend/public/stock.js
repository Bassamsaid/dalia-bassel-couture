/* ===================================================================
   STOCK — the shelf between the shop and the dress (screens).
   Loaded after app.js and admin.js; it uses their globals (esc, jsq, ic,
   money, money0, listRow, kpis, chipsBar, searchBox, modal, sheetFoot,
   actionSheet, toast, GET/POST/PUT/DEL, canApp, seesMoneyUI, state, go,
   today, fmtDay, dressPicker, readDressPicker, pickImage, mediaUrl).

   How the money works (the server keeps it; these screens only show it):
   - Buying into stock is money out the day it is bought: the purchase line
     keeps its amount, so vendor spend, the float of whoever paid and the
     cash statement count it exactly like any other purchase. It is NOT a
     dress cost yet.
   - A dress's materials = purchase lines put on it + stock USED on it. A use
     is priced at the weighted average cost of the item at that moment and
     the price is stored on the move, so later purchases never rewrite an
     earlier dress's cost.
   - What is still on the shelf (left × average) is shown here as the stock
     value — an asset, not a cost of anything.
   - A count fix that takes stock away is a studio cost (finance → studio
     costs), never a dress cost. "Returned to shop" is a plain write-off.
   - Staff see quantities only: the server drops every price, value and cost
     for them, and these screens draw no empty slot where a figure would be.
   =================================================================== */
(function () {
  'use strict';
  const M = money; // the app's money(); several functions below call a yes/no "money"

  // ---- line icons this part needs (same 24-grid, 1.5 stroke as ICONS) ----
  Object.assign(ICONS, {
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
    scale: '<path d="M12 4v16"/><path d="M7 20h10"/><path d="M5 7h14"/><path d="m5 7-3 6a3 3 0 0 0 6 0L5 7z"/><path d="m19 7-3 6a3 3 0 0 0 6 0l-3-6z"/>',
    gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20"/><path d="m12 21-4-12 4-6 4 6-4 12"/>',
    roll: '<rect x="8" y="3" width="8" height="18" rx="1.5"/><path d="M8 7h8M8 11h8M8 15h8"/>',
  });

  // ---- words ----
  const CATS = [['fabric', 'Fabric'], ['lace', 'Lace'], ['tulle', 'Tulle'], ['beads', 'Beads & stones'], ['thread', 'Thread'], ['notions', 'Notions'], ['other', 'Other']];
  const CAT_LABEL = Object.fromEntries(CATS);
  const CAT_ICON = { fabric: 'layers', lace: 'sparkles', tulle: 'dress', beads: 'gem', thread: 'spool', notions: 'paperclip', other: 'package' };
  const UNITS = ['m', 'piece', 'kg', 'spool', 'roll', 'yard'];
  const WHOLE = ['piece', 'spool', 'roll'];
  const REASONS = [['waste', 'Waste', -1], ['lost', 'Lost', -1], ['returned', 'Returned to shop', -1], ['counted_wrong', 'Counted wrong before', 0], ['found_extra', 'Found extra', 1]];
  const REASON_LABEL = Object.fromEntries(REASONS.map(([k, l]) => [k, l]));

  const fq = (q) => Number(q || 0).toLocaleString('en-US', { maximumFractionDigits: 3 });
  function unitWord(u, q) {
    const n = Math.abs(Number(q));
    if (u === 'm' || u === 'kg') return u;
    if (u === 'yard') return n === 1 ? 'yard' : 'yards';
    return n === 1 ? u : u + 's';
  }
  const qtyText = (q, u) => `${fq(q)} ${unitWord(u, q)}`;
  const perUnit = (u) => (u === 'm' || u === 'kg' ? u : unitWord(u, 1));
  const signed = (q) => (q > 0 ? '+' : q < 0 ? '−' : '') + fq(Math.abs(q));
  const nameHtml = (i) => `<bdi dir="auto">${esc(i.name)}</bdi>${i.variant ? ` · <bdi dir="auto">${esc(i.variant)}</bdi>` : ''}`;
  const nameText = (i) => (i.variant ? `${i.name} · ${i.variant}` : i.name);
  const q3 = (x) => Math.round(Number(x) * 1000) / 1000;

  // ---- who may do what (the server checks the same; this only hides buttons) ----
  const seesStock = () => canApp('dresses', 'view') || canApp('purchases', 'view');
  // stock values: buyers, the money flag, and admin/managers (server's seesStockMoney)
  const stockMoney = () => canApp('purchases', 'view') || seesMoneyUI()
    || (!!state.user && ['admin', 'manager'].includes(state.user.role) && seesStock());
  // admin and managers run the shelf (purchases Edit, or dresses Edit — the
  // server's managesStock); buying into stock stays on purchases Edit (canBuy)
  const managesStock = () => canApp('purchases', 'edit') || (isEmployee() && canApp('dresses', 'edit'));
  const canBuy = () => canApp('purchases', 'edit');
  const isEmployee = () => !!(state.user && ['admin', 'manager', 'staff'].includes(state.user.role));

  function thumb(i, size) {
    const s = size || 'md';
    if (i && i.photo) return `<span class="sk-th ${s}"><img src="${esc(mediaUrl(i.photo))}" alt="" loading="lazy" decoding="async"/></span>`;
    return `<span class="sk-th ${s} c-${esc((i && i.category) || 'other')}">${ic(CAT_ICON[(i && i.category)] || 'package', s === 'lg' ? 28 : 20)}</span>`;
  }
  function barHtml(i) {
    const of = Math.max(Number(i.bought_qty) || 0, Number(i.qty) || 0);
    const pct = of > 0 ? Math.max(0, Math.min(100, (Number(i.qty) / of) * 100)) : 0;
    return `<span class="sk-bar${i.low ? ' low' : ''}"><i style="width:${pct.toFixed(1)}%"></i></span>`;
  }
  const errMsg = (e) => (window.plainError ? plainError(e) : String((e && e.message) || e));

  // ---- the list, kept for the pickers ----
  const SK = window._sk = window._sk || { items: null, at: 0, cat: '', q: '' };
  async function loadItems(fresh) {
    if (fresh || !SK.items || Date.now() - SK.at > 20000) {
      const r = await GET('/api/stock');
      SK.items = r.items || []; SK.totals = r.totals || {}; SK.at = Date.now();
    }
    return SK.items;
  }
  function itemById(id) { return (SK.items || []).find((x) => x.id === Number(id)) || null; }
  function forget() { SK.at = 0; _low = null; }

  /* =================================================================
     01 · STOCK LIST  — stockListPage(c)
     ================================================================= */
  async function stockListPage(c) {
    if (!seesStock()) { c.innerHTML = empty('forbidden', 'lock'); return; }
    await loadItems(true);
    const money = stockMoney();
    const t = SK.totals || {};
    const low = t.low_count || 0;
    const head = window._inGroup ? '' : title('Stock');
    c.innerHTML = `<div class="sk">${head}
      ${kpis([
        money ? ['Stock value', money0(t.value || 0)] : ['Materials', String(SK.items.length)],
        ['Running low', low ? `${low} item${low === 1 ? '' : 's'}` : 'None', low ? 'warn' : ''],
      ])}
      ${canBuy() || managesStock() ? `<div class="btn-row sk-acts">${canBuy() ? `<button type="button" class="btn" onclick="stockBuyMore()">${ic('plus', 18, 'ic-lead')}New purchase</button>` : ''}${managesStock() ? `<button type="button" class="btn sec" onclick="newStockItem()">${ic('plus', 18, 'ic-lead')}New material</button>` : ''}</div>` : ''}
      ${searchBox({ id: 'skSearch', value: SK.q, placeholder: 'Search materials', oninput: 'stockSearch(this.value)' })}
      ${chipsBar([['', 'All'], ...CATS.map(([k, l]) => [k, k === 'beads' ? 'Beads' : l])], SK.cat, 'stockCat', 'sk-chips')}
      <div id="skList"></div></div>`;
    paintList();
  }
  function paintList() {
    const box = document.getElementById('skList');
    if (!box) return;
    const money = stockMoney();
    const q = SK.q.trim().toLowerCase();
    const list = (SK.items || []).filter((i) => (!SK.cat || i.category === SK.cat)
      && (!q || [i.name, i.variant, i.note].some((v) => String(v || '').toLowerCase().includes(q))));
    if (!list.length) {
      box.innerHTML = (SK.items || []).length ? empty('Nothing matches', 'search', { sm: true })
        : empty('No materials yet', 'package', { hint: managesStock() ? 'Add a material with its opening count, or buy into stock from a purchase.' : 'Materials show here once Dalia or a manager adds them.' });
      return;
    }
    box.innerHTML = `<div class="sec-title sm sk-cap"><span>${list.length} material${list.length === 1 ? '' : 's'}</span><span class="sk-cap-r">Low first</span></div>
      <div class="card list sk-list">${list.map((i) => {
        const end = money
          ? { amount: money0(i.value || 0), amountSub: i.low ? pillHtml('Low', 'warn') : (i.avg_cost != null ? `<bdi class="m">${fq(i.avg_cost)}/${esc(perUnit(i.unit))}</bdi>` : '') }
          : { amount: i.low ? pillHtml('Low', 'warn') : '' };
        return listRow({
          avatar: thumb(i), titleHtml: nameHtml(i), cls: 'big sk-row' + (i.low ? ' is-low' : ''),
          // "360 pieces left of 400": the unit once, so a narrow phone never cuts a number
          sub: `<span class="sk-left"><b>${esc(qtyText(i.qty, i.unit))}</b> left${Number(i.bought_qty) > 0 ? ` of ${esc(fq(Math.max(i.bought_qty, i.qty)))}` : ''}</span>${barHtml(i)}`,
          onclick: `openStockItem(${Number(i.id)})`, ...end,
        });
      }).join('')}</div>`;
  }
  window.stockSearch = (v) => { SK.q = String(v || ''); paintList(); };
  window.stockCat = (k) => {
    SK.cat = k || '';
    document.querySelectorAll('.sk-chips .chip').forEach((b) => { const on = b.getAttribute('onclick') === `stockCat(${JSON.stringify(SK.cat)})`; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    paintList();
  };

  /* =================================================================
     02 · STOCK ITEM  — stockItemPage(c)  (item id in window._stockItemId)
     ================================================================= */
  window.openStockItem = (id) => { window._stockItemId = Number(id); go('stockitem'); };
  async function stockItemPage(c) {
    if (!seesStock()) { c.innerHTML = empty('forbidden', 'lock'); return; }
    const id = Number(window._stockItemId);
    if (!id) { c.innerHTML = empty('Pick a material from Stock', 'package'); return; }
    const i = await GET('/api/stock/items/' + id);
    SK.cur = i;
    const money = stockMoney();
    const bits = [i.variant, CAT_LABEL[i.category]].filter(Boolean);
    const stats = [];
    if (money) {
      // one line: "570.62 EGP/m" never breaks inside its unit (the cell is nowrap)
      stats.push(['Average cost', i.avg_cost != null ? `<bdi class="m">${esc(Number(i.avg_cost).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}</bdi><small>&nbsp;${esc(_curName())}/${esc(perUnit(i.unit))}</small>` : '—', 'nw']);
      stats.push(['Value now', money0(i.value || 0)]);
    }
    // "2 dresses" on one line: the number, the word small beside it (nowrap cell)
    stats.push(['Used on', `${Number(i.used_on_dresses) || 0}<small>&nbsp;dress${i.used_on_dresses === 1 ? '' : 'es'}</small>`, 'nw']);
    // what came in (opening count + purchases — an opening count is not a
    // purchase, so it is not called "bought"), used, written off; a
    // non-breaking space keeps each figure's words together
    const nb = (t) => esc(t).replace(/ /g, '&nbsp;');
    const empty0 = !(Number(i.qty) > 0.0005);
    const parts = Number(i.bought_qty) > 0 || Number(i.used_qty) > 0
      ? [`${nb(qtyText(i.bought_qty || 0, i.unit))} in`, `${nb(qtyText(i.used_qty || 0, i.unit))} used`] : [];
    if (Number(i.written_off_qty)) parts.push(nb(`${qtyText(Math.abs(i.written_off_qty), i.unit)} ${i.written_off_qty > 0 ? 'written off' : 'found'}`));
    const figS = parts.length ? parts.join(' · ') : (empty0 ? 'Nothing on the shelf' : '');
    // an empty shelf leads with what refills it (Buy more / Fix count), and
    // "Use on a dress" steps back to a quiet button
    const acts = [];
    const useBtn = isEmployee() && i.active ? `<button type="button" class="btn${empty0 ? ' sec' : ''}" onclick="useFromStock({itemId:${i.id}})">Use on a dress</button>` : '';
    const fixBtn = managesStock() && i.active ? `<button type="button" class="btn sec" onclick="fixStockCount(${i.id})">Fix count</button>` : '';
    const buyBtn = canBuy() && i.active ? `<button type="button" class="btn${empty0 ? '' : ' sec'}" onclick="stockBuyMore(${i.id})">Buy more</button>` : '';
    if (empty0) { if (buyBtn) acts.push(buyBtn); if (fixBtn) acts.push(buyBtn ? fixBtn : fixBtn.replace('btn sec', 'btn')); if (useBtn) acts.push(useBtn); }
    else { if (useBtn) acts.push(useBtn); if (fixBtn) acts.push(fixBtn); if (buyBtn) acts.push(buyBtn); }
    const menu = managesStock() ? [
      { label: 'Edit material', icon: 'pen', onclick: `editStockItem(${i.id})` },
      i.active ? { label: 'Archive', icon: 'folder', onclick: `stockArchive(${i.id},0)`, hint: i.qty > 0 ? 'Fix the count to 0 first' : 'Hidden from the lists, history kept' }
        : { label: 'Bring back', icon: 'undo', onclick: `stockArchive(${i.id},1)` },
      !(i.moves || []).length ? { label: 'Delete', icon: 'trash', danger: true, onclick: `stockDelete(${i.id})` } : null,
    ] : null;
    c.innerHTML = `<div class="sk sk-item">
      <div class="sk-ihead">${thumb(i, 'lg')}<div class="sk-ih-t"><div class="serif sk-ih-name" role="heading" aria-level="1"><bdi dir="auto">${esc(i.name)}</bdi></div>
        <div class="sk-ih-sub">${bits.map((b) => `<bdi dir="auto">${esc(b)}</bdi>`).join(' · ')}${i.active ? '' : ' · ' + pillHtml('Archived', 'muted')}</div></div>
        ${menu ? iconBtn('settings', 'Material settings', 'stockItemMenu()', 'sk-ih-menu') : ''}</div>
      <div class="card sk-fig">
        <div class="t-label">Left in stock</div>
        <div class="sk-big serif${i.low ? ' low' : ''}">${esc(qtyText(i.qty, i.unit))}</div>
        ${figS ? `<div class="sk-fig-s">${parts.length ? figS : esc(figS)}</div>` : ''}
        ${barHtml(i)}
        <div class="sk-stats n${stats.length}">${stats.map(([l, v, k]) => `<div><div class="sk-st-l">${esc(l)}</div><div class="sk-st-v${k ? ' ' + k : ''}">${v}</div></div>`).join('')}</div>
        <div class="sk-warn">${ic('bell', 16)}<span>${i.warn_level != null ? `Warn me when below <b>${esc(qtyText(i.warn_level, i.unit)).replace(/ /g, '&nbsp;')}</b>` : 'No warning level'}</span>
          ${managesStock() ? `<button type="button" class="btn ghost sm" onclick="stockWarnLevel(${i.id})">${i.warn_level != null ? 'Change' : 'Set'}</button>` : ''}</div>
      </div>
      ${acts.length ? `<div class="sk-acts3 n${acts.length}">${acts.join('')}</div>` : ''}
      <div class="sec-title sm sk-cap"><span>History</span><span class="sk-cap-r">Newest first</span></div>
      <div class="card list sk-hist">${(i.moves || []).length ? i.moves.map((m) => moveRow(i, m, money)).join('') : empty('Nothing has happened yet', 'clock', { sm: true })}</div>
    </div>`;
    window._skMenu = menu;
  }
  window.stockItemMenu = () => { if (window._skMenu) actionSheet(window._skMenu, { title: SK.cur ? nameText(SK.cur) : '' }); };
  function moveRow(i, m, money) {
    const K = {
      use: ['scissors', `Used ${qtyText(-m.qty, i.unit)}`, [m.dress_label]],
      in: ['bag', `Bought ${qtyText(m.qty, i.unit)}`, []],
      opening: ['package', `Opening count ${qtyText(m.qty, i.unit)}`, []],
      adjust: ['scale', `${signed(m.qty)} ${unitWord(i.unit, m.qty)} · Count fix`, [REASON_LABEL[m.reason] || m.reason]],
      undo: ['undo', `Undone · ${signed(m.qty)} ${unitWord(i.unit, m.qty)}`, []],
    }[m.kind] || ['info', m.kind, []];
    const when = m.day === today() ? 'today' : fmtDay(m.date);
    // a use names its dress on the first line and the day and who on the
    // next, so a long client name never pushes them out of sight
    const bit = (x) => `<bdi dir="auto">${esc(x)}</bdi>`;
    const lead = K[2].filter(Boolean);
    const sub = (m.kind === 'use' && lead.length
      ? `${lead.map(bit).join(' · ')}<br>${[when, m.by_name].filter(Boolean).map(bit).join(' · ')}`
      : [...lead, when, m.by_name].filter(Boolean).map(bit).join(' · '))
      + (m.note ? `<br><span class="sk-note"><bdi dir="auto">${esc(m.note)}</bdi></span>` : '');
    let amount = '';
    if (money && m.value != null) {
      // a use is shown as what the dress was charged; everything else signed
      amount = m.kind === 'use' ? M(-m.value) : (m.kind === 'adjust' || m.kind === 'undo') ? M(m.value) : M(m.value);
    }
    const acts = m.can_undo ? [{ label: m.kind === 'use' ? 'Undo — put it back on the shelf' : 'Undo this', icon: 'undo', onclick: `stockUndo(${m.id},'item')` }] : null;
    return listRow({
      avatar: `<span class="sk-mi k-${esc(m.kind)}">${ic(K[0], 20)}</span>`, title: K[1], sub,
      amount: amount || (m.undone ? pillHtml('Undone', 'muted') : ''), amountSub: amount && m.undone ? pillHtml('Undone', 'muted') : '',
      cls: 'sk-mv' + (m.undone ? ' undone' : ''), actions: acts,
      onclick: m.kind === 'use' && m.dress_id && window.openDress ? `openDress(${Number(m.dress_id)})` : '',
    });
  }

  // ---- warn level, archive, delete, undo ----
  window.stockWarnLevel = (id) => {
    const i = SK.cur && SK.cur.id === id ? SK.cur : itemById(id);
    if (!i) return;
    modal(`<h3>Warn me when it runs low</h3>
      <p class="hint sk-sh-sub">${nameHtml(i)} · ${esc(qtyText(i.qty, i.unit))} left now</p>
      <label for="skWarn">Warn when below</label>
      <div class="sk-num"><input id="skWarn" type="number" inputmode="decimal" min="0" step="any" value="${i.warn_level != null ? esc(String(i.warn_level)) : ''}" placeholder="No warning"/><span class="sk-u">${esc(unitWord(i.unit, 2))}</span></div>
      <p class="hint">Low materials show on Home under Today and as a small number on Purchases. Leave it empty for no warning.</p>
      ${sheetFoot(`<button type="button" class="btn sec" onclick="closeModal()">Cancel</button><button type="button" class="btn" onclick="stockWarnSave(${id})">Save</button>`)}`);
  };
  window.stockWarnSave = async (id) => {
    const v = document.getElementById('skWarn').value.trim();
    try { await PUT('/api/stock/items/' + id, { warn_level: v === '' ? null : Number(v) }); } catch (e) { return toast(errMsg(e), 'error'); }
    closeModal(); forget(); toast('Saved'); refresh();
  };
  window.stockArchive = async (id, on) => {
    try { await PUT('/api/stock/items/' + id, { active: on ? 1 : 0 }); } catch (e) { return toast(errMsg(e), 'error'); }
    forget(); toast(on ? 'Back in the list' : 'Archived'); refresh();
  };
  window.stockDelete = async (id) => {
    if (!(await askSheet({ title: 'Delete this material?', text: 'It has no history, so nothing else changes.', yes: 'Delete', danger: true }))) return;
    try { await DEL('/api/stock/items/' + id); } catch (e) { return toast(errMsg(e), 'error'); }
    forget(); toast('Deleted'); go('stock');
  };
  window.stockUndo = async (moveId, from) => {
    if (!(await askSheet({ title: 'Put it back on the shelf?', text: 'The stock goes back exactly as it was before, and so does the dress’s cost.', yes: 'Undo', danger: true }))) return;
    try { await POST(`/api/stock/moves/${Number(moveId)}/undo`, {}); } catch (e) { return toast(errMsg(e), 'error'); }
    forget(); toast('Undone');
    if (from === 'dress' && SK.dressEl) {
      // the dress's materials and profit change with it (Costs tab redraws)
      if (SK.dressOpts && typeof SK.dressOpts.onChange === 'function') return SK.dressOpts.onChange({ undone: moveId });
      return renderStockDressBlock(SK.dressEl, SK.dressId, SK.dressOpts);
    }
    refresh();
  };
  function refresh() {
    if (state.page === 'stockitem' || (window._stockItemId && document.querySelector('.sk-item'))) {
      const c = document.querySelector('.page-view'); if (c && document.querySelector('.sk-item')) return stockItemPage(c);
    }
    if (document.getElementById('skList')) { const c = document.getElementById('skList').closest('.page-view') || document.querySelector('.page-view'); if (c) return stockListPage(c); }
    if (SK.dressEl && document.body.contains(SK.dressEl)) return renderStockDressBlock(SK.dressEl, SK.dressId, SK.dressOpts);
    return null;
  }

  /* "Buy more" / "New purchase" from Stock: the purchase sheet opens with its
     first line set To stock on this item (WIRING: newPurchase reads
     window._skBuyItem through stockPurchaseLineHtml). */
  window.stockBuyMore = (id) => {
    window._skBuyItem = id ? Number(id) : null;
    if (typeof window.newPurchase === 'function') window.newPurchase();
    else toast('Purchases are not open for you');
  };

  /* =================================================================
     05/06 · USE FROM STOCK  — useFromStock({ dressId?, dressLabel?, itemId?, afterSave? })
     ================================================================= */
  async function useFromStock(o = {}) {
    if (!isEmployee() || !seesStock()) return toast('Only the studio team can take from stock', 'error');
    let items;
    try { items = (await loadItems(true)).filter((x) => x.active); } catch (e) { return toast(errMsg(e), 'error'); }
    const U = window._skUse = { dressId: o.dressId ? Number(o.dressId) : null, dressLabel: o.dressLabel || '', itemId: o.itemId ? Number(o.itemId) : null, afterSave: o.afterSave || null, q: '' };
    if (U.itemId && !items.find((x) => x.id === U.itemId)) U.itemId = null;
    const pre = U.itemId ? items.find((x) => x.id === U.itemId) : null;
    // the picker offers delivered dresses too (late alterations, decision c);
    // they come after the open ones, marked "· delivered"
    const dressField = U.dressId ? '' : `<label>Which dress?</label>${await dressPicker({ name: 'sk_dress', emptyLabel: '— Which dress? —', includeDelivered: true, value: o.pickDress || null })}`;
    const weekAgo = new Date(Date.parse(today() + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
    modal(`<h3>Use from stock</h3>
      ${o.dressLabel ? `<p class="hint sk-sh-sub">For <bdi dir="auto">${esc(o.dressLabel)}</bdi></p>` : ''}
      <div class="sk-use">
      ${dressField}
      <label for="skUseQ">Material</label>
      ${searchBox({ id: 'skUseQ', value: pre ? nameText(pre) : '', placeholder: 'Search materials', oninput: 'skUseFind(this.value)' })}
      <div class="sk-pick" id="skUsePick" role="listbox" aria-label="Materials"></div>
      <label for="skUseQty" id="skUseQtyL">How much</label>
      <div class="sk-num big" id="skUseQtyBox"><input id="skUseQty" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="${o.qty != null && o.qty !== '' ? esc(String(o.qty)) : ''}" oninput="skUsePaint()"/><span class="sk-u" id="skUseU">${pre ? esc(unitWord(pre.unit, 2)) : ''}</span></div>
      <div class="sk-ferr" id="skUseErr" role="alert" hidden></div>
      <div class="sk-after" id="skUseAfter" hidden></div>
      <details class="sk-more"><summary>${ic('plus', 16)}<span>More details: date (today), note</span></summary>
        <label for="skUseDate">Day</label><input id="skUseDate" type="date" value="${esc(o.date || today())}" max="${esc(today())}" ${managesStock() ? '' : `min="${esc(weekAgo)}"`}/>
        <label for="skUseNote">Note <span class="hint">(optional)</span></label><input id="skUseNote" maxlength="300" placeholder="e.g. second fitting, skirt panels" value="${esc(o.note || '')}"/>
      </details>
      ${sheetFoot('<button type="button" class="btn" id="skUseSave" onclick="skUseSave()" disabled>Save</button>')}
      </div>`);
    paintUsePick(pre ? '' : '');
    skUsePaint();
    if (!pre) { const s = document.getElementById('skUseQ'); if (s) s.focus(); }
  }
  // what is typed in the Use sheet, so a detour (fix the count, record a
  // purchase) can bring the same sheet back afterwards
  function useDraft() {
    const U = window._skUse; if (!U) return null;
    const root = document.querySelector('#modal-root .sk-use');
    let pickDress = null;
    if (!U.dressId && root && window.readDressPicker) { try { pickDress = readDressPicker(root, 'sk_dress').dress_id || null; } catch (e) { /* none picked */ } }
    const v = (id) => (document.getElementById(id) || {}).value;
    return { dressId: U.dressId, dressLabel: U.dressLabel, pickDress, itemId: U.itemId, afterSave: U.afterSave, qty: v('skUseQty'), date: v('skUseDate'), note: v('skUseNote') };
  }
  // "Fix the count" from the Use sheet: the count sheet, then back to the use
  window.skUseFix = (id) => { const d = useDraft(); fixStockCount(id, { back: d }); };
  window.skUseBuy = (id) => { closeModal(); stockBuyMore(id); };
  function paintUsePick(qRaw) {
    const U = window._skUse; const box = document.getElementById('skUsePick');
    if (!U || !box) return;
    const money = stockMoney();
    const q = String(qRaw || '').trim().toLowerCase();
    let list = (SK.items || []).filter((x) => x.active);
    if (q) list = list.filter((x) => [x.name, x.variant].some((v) => String(v || '').toLowerCase().includes(q)));
    // the one chosen stays on top, whatever was typed after
    const sel = list.find((x) => x.id === U.itemId) || itemById(U.itemId);
    // nothing typed and one chosen: show just that one (the field stays short)
    list = !q && sel ? [sel] : [sel, ...list.filter((x) => !sel || x.id !== sel.id)].filter(Boolean).slice(0, 6);
    box.innerHTML = list.length ? list.map((x) => `<button type="button" role="option" aria-selected="${x.id === U.itemId}" class="sk-pr${x.id === U.itemId ? ' on' : ''}${x.qty <= 0 ? ' none' : ''}" onclick="skUsePickItem(${x.id})">
        ${thumb(x, 'sm')}<span class="sk-pr-t"><b>${nameHtml(x)}</b><small>${esc(qtyText(x.qty, x.unit))} left${money && x.avg_cost != null ? ` · <bdi class="m">${esc(moneyText(x.avg_cost))}</bdi>/${esc(perUnit(x.unit))}` : ''}</small></span>
        ${x.id === U.itemId ? `<span class="sk-ck">${ic('check', 18)}</span>` : ''}</button>`).join('')
      : `<div class="sk-pr-none">${(SK.items || []).length ? 'No material by that name' : 'No materials in stock yet'}</div>`;
  }
  window.skUseFind = (v) => { const U = window._skUse; if (U) U.q = v; paintUsePick(v); };
  window.skUsePickItem = (id) => {
    const U = window._skUse; if (!U) return;
    U.itemId = id;
    const x = itemById(id);
    const s = document.getElementById('skUseQ'); if (s && x) s.value = nameText(x);
    const u = document.getElementById('skUseU'); if (u && x) u.textContent = unitWord(x.unit, 2);
    paintUsePick('');
    skUsePaint();
    const q = document.getElementById('skUseQty'); if (q) q.focus();
  };
  window.skUsePaint = () => {
    const U = window._skUse; if (!U) return;
    const x = itemById(U.itemId);
    const raw = (document.getElementById('skUseQty') || {}).value;
    const q = Number(raw);
    const err = document.getElementById('skUseErr');
    const after = document.getElementById('skUseAfter');
    const box = document.getElementById('skUseQtyBox');
    const lab = document.getElementById('skUseQtyL');
    const save = document.getElementById('skUseSave');
    let bad = '', ok = !!x && raw !== '' && q > 0;
    if (x && raw !== '' && q > 0) {
      if (WHOLE.includes(x.unit) && Math.abs(q - Math.round(q)) > 1e-9) { bad = `Whole ${unitWord(x.unit, 2)} only.`; ok = false; }
      // staff cannot record a purchase or fix a count: their message says only what they can do
      else if (q > q3(x.qty) + 0.0005) { bad = `Only ${qtyText(x.qty, x.unit)} left. Lower the amount${canBuy() || managesStock() ? ', or record what came in first' : ''}.`; ok = false; }
    }
    const tooMuch = !!x && q > q3(x.qty) + 0.0005;
    box.classList.toggle('bad', !!bad); lab.classList.toggle('bad', !!bad);
    if (bad) {
      const btns = [];
      if (tooMuch && canBuy()) btns.push(`<button type="button" class="btn sec sm" onclick="skUseBuy(${x.id})">${ic('bag', 16, 'ic-lead')}Record a purchase</button>`);
      if (tooMuch && managesStock()) btns.push(`<button type="button" class="btn sec sm" onclick="skUseFix(${x.id})">${ic('scale', 16, 'ic-lead')}Fix the count</button>`);
      err.innerHTML = `<p>! ${esc(bad)}</p>${btns.length ? `<div class="sk-ferr-b">${btns.join('')}</div>` : (tooMuch ? '<p class="hint">Ask Dalia or a manager to record the purchase or fix the count.</p>' : '')}`;
      err.hidden = false;
    } else { err.hidden = true; err.innerHTML = ''; }
    // a wrong amount (whole pieces only) shows its error and no "after this"
    // line — a count of 357.5 pieces is never printed
    if (x && raw !== '' && q > 0 && !(bad && !tooMuch)) {
      const left = q3(x.qty - q);
      after.hidden = false;
      after.classList.toggle('bad', tooMuch);
      if (tooMuch) after.innerHTML = `<span class="t-label">After this</span> <b>${esc(signed(left))} ${esc(unitWord(x.unit, left))}</b> — not possible`;
      else {
        // the price shown is the average now; the server stores what it really is at save
        const cost = stockMoney() && x.avg_cost != null ? (Math.abs(left) < 0.0005 ? x.value : Math.round(q * (x.value / x.qty) * 100) / 100) : null;
        after.innerHTML = `<div><span class="t-label">After this</span> <b>${esc(qtyText(left, x.unit))} left</b>${cost != null ? ` · cost <b>${M(cost)}</b>` : ''}</div>`
          + `<div class="sk-after-s">${cost != null ? `${esc(qtyText(q, x.unit))} × ${M(x.avg_cost)} average · ` : ''}added to this dress's materials</div>`;
      }
    } else after.hidden = true;
    if (save) save.disabled = !ok;
  };
  window.skUseSave = async () => {
    const U = window._skUse; if (!U) return;
    const root = document.querySelector('#modal-root .sk-use');
    let dressId = U.dressId;
    if (!dressId) { const d = readDressPicker(root, 'sk_dress'); dressId = d.dress_id; }
    if (!dressId) { toast('Pick the dress', 'error'); return; }
    const x = itemById(U.itemId);
    const q = Number(document.getElementById('skUseQty').value);
    const save = document.getElementById('skUseSave'); if (save) save.disabled = true;
    try {
      const r = await POST(`/api/dresses/${dressId}/stock-uses`, {
        stock_item_id: U.itemId, qty: q, date: document.getElementById('skUseDate').value || undefined,
        note: document.getElementById('skUseNote').value.trim() || undefined,
      });
      closeModal(); forget();
      toast(`Taken: ${qtyText(q, x ? x.unit : '')} ${x ? nameText(x) : ''}${r && r.cost != null ? ' · ' + moneyText(r.cost) : ''}`);
      if (typeof U.afterSave === 'function') U.afterSave(r); else refresh();
    } catch (e) {
      // somebody took some at the same moment: show what is really left now
      try { await loadItems(true); } catch (e2) {}
      paintUsePick(''); window.skUsePaint();
      toast(errMsg(e), 'error');
      if (save) save.disabled = false;
    }
  };

  /* =================================================================
     07 · FIX THE COUNT  — fixStockCount(itemId)
     ================================================================= */
  async function fixStockCount(id, opts = {}) {
    if (!managesStock()) return toast('Only Dalia or a manager can fix a count', 'error');
    let i;
    try { i = await GET('/api/stock/items/' + Number(id)); } catch (e) { return toast(errMsg(e), 'error'); }
    // back: the Use sheet it was opened from, reopened as it was after saving
    window._skFix = { item: i, reason: null, back: opts.back || null };
    modal(`<h3>Fix the count</h3>
      <p class="hint sk-sh-sub">${nameHtml(i)}</p>
      <div class="sk-fix">
        <div class="sk-fix-row">
          <div><label>App says</label><div class="sk-says">${esc(qtyText(i.qty, i.unit))}</div></div>
          <span class="sk-fix-ar" aria-hidden="true">›</span>
          <div><label for="skCount">I counted</label><div class="sk-num big"><input id="skCount" type="number" inputmode="decimal" min="0" step="any" placeholder="${esc(fq(i.qty))}" oninput="skFixPaint()"/><span class="sk-u">${esc(unitWord(i.unit, 2))}</span></div></div>
        </div>
        <div class="sk-fix-res" id="skFixRes" hidden></div>
        <label>Why</label>
        <div class="filters wrap sk-why" id="skWhy"></div>
        <label for="skFixNote">Note · optional</label>
        <input id="skFixNote" maxlength="300" placeholder="e.g. off-cuts from the skirt panels"/>
        <p class="hint" id="skFixFoot"></p>
        <div class="err" id="skFixErr" hidden></div>
        ${sheetFoot(`${opts.back ? '<button type="button" class="btn sec" onclick="skFixBack()">Back</button>' : ''}<button type="button" class="btn" id="skFixSave" onclick="skFixSave()" disabled>Save count</button>`)}
      </div>`);
    window.skFixPaint();
    const el = document.getElementById('skCount'); if (el) el.focus();
  }
  window.skFixPaint = () => {
    const F = window._skFix; if (!F) return;
    const i = F.item;
    const raw = document.getElementById('skCount').value;
    const counted = Number(raw);
    const diff = raw === '' || counted < 0 ? null : q3(counted - i.qty);
    const dir = diff == null || Math.abs(diff) < 0.0005 ? 0 : diff < 0 ? -1 : 1;
    const allowed = REASONS.filter(([, , d]) => (dir === 0 ? true : d === 0 || d === dir));
    if (F.reason && !allowed.some(([k]) => k === F.reason)) F.reason = null;
    if (!F.reason && dir === 1) F.reason = 'found_extra';
    document.getElementById('skWhy').innerHTML = allowed.map(([k, l]) => `<button type="button" class="chip${F.reason === k ? ' active' : ''}" aria-pressed="${F.reason === k}" onclick="skFixWhy('${k}')" ${dir === 0 ? 'disabled' : ''}>${F.reason === k ? ic('check', 15, 'ic-lead') : ''}${esc(l)}</button>`).join('');
    const res = document.getElementById('skFixRes');
    const foot = document.getElementById('skFixFoot');
    const money = stockMoney() && i.qty > 0 && i.avg_cost != null;
    const avg = i.qty > 0 ? i.value / i.qty : 0;
    if (dir === 0) {
      res.hidden = raw === '';
      res.className = 'sk-fix-res';
      res.innerHTML = raw === '' ? '' : '<b>The count matches — nothing to fix.</b>';
      foot.textContent = '';
    } else {
      const d = Math.abs(diff);
      const val = dir < 0 && Math.abs(counted) < 0.0005 ? i.value : Math.round(d * avg * 100) / 100;
      const why = F.reason ? (REASON_LABEL[F.reason] || '').toLowerCase() : null;
      res.hidden = false;
      res.className = 'sk-fix-res ' + (dir < 0 ? 'out' : 'in');
      res.innerHTML = dir < 0
        ? `<b>${esc(qtyText(d, i.unit))} will be written off${why ? ' as ' + esc(why) : ''}</b>${money ? `<div>${M(val)} at ${M(i.avg_cost)}/${esc(perUnit(i.unit))} · shows under studio costs, not on a dress</div>` : '<div>Shows under studio costs, not on a dress</div>'}`
        : `<b>${esc(qtyText(d, i.unit))} more than the app says</b>${money ? `<div>Added back at ${M(i.avg_cost)}/${esc(perUnit(i.unit))} · ${M(val)}</div>` : '<div>Added back to the shelf</div>'}`;
      const nv = dir < 0 ? i.value - val : i.value + val;
      foot.innerHTML = `Stock will read <b>${esc(qtyText(counted, i.unit))}</b>${money ? ` · value ${M(Math.max(0, nv))}` : ''}. You can undo this from the history.`;
    }
    document.getElementById('skFixSave').disabled = !(dir !== 0 && F.reason);
  };
  window.skFixBack = () => { const F = window._skFix; if (F && F.back) useFromStock(F.back); else closeModal(); };
  window.skFixWhy = (k) => { if (window._skFix) { window._skFix.reason = k; window.skFixPaint(); } };
  window.skFixSave = async () => {
    const F = window._skFix; if (!F) return;
    const btn = document.getElementById('skFixSave'); btn.disabled = true;
    const errEl = document.getElementById('skFixErr');
    try {
      await POST(`/api/stock/items/${F.item.id}/count`, {
        counted: Number(document.getElementById('skCount').value), expected_qty: F.item.qty, reason: F.reason,
        note: document.getElementById('skFixNote').value.trim() || undefined,
      });
      closeModal(); forget(); toast('Count fixed');
      if (F.back) return useFromStock(F.back);
      refresh();
    } catch (e) {
      errEl.textContent = errMsg(e); errEl.hidden = false;
      // the item moved while she counted: take the new figure and let her look again
      try { F.item = await GET('/api/stock/items/' + F.item.id); const s = document.querySelector('.sk-says'); if (s) s.textContent = qtyText(F.item.qty, F.item.unit); } catch (e2) {}
      window.skFixPaint();
    }
  };

  /* =================================================================
     NEW / EDIT MATERIAL  — newStockItem({ name?, afterSave? }), editStockItem(id)
     ================================================================= */
  function itemForm(i, opts) {
    const edit = !!i;
    const locked = edit && (i.moves || []).length;
    const F = window._skItem = { edit, id: edit ? i.id : null, cat: edit ? i.category : 'fabric', unit: edit ? i.unit : 'm', photo: undefined, afterSave: opts.afterSave || null };
    modal(`<h3>${edit ? 'Edit material' : 'New material'}</h3>
      <div class="sk-form">
        <div class="sk-photo-row">
          <button type="button" class="sk-photo" id="skPhoto" onclick="skItemPhoto()" aria-label="Photo">${edit && i.photo ? `<img src="${esc(mediaUrl(i.photo))}" alt=""/>` : ic('camera', 22)}</button>
          <div class="sk-photo-t"><label for="skName">Name *</label><input id="skName" dir="auto" maxlength="80" value="${esc(edit ? i.name : (opts.name || ''))}" placeholder="e.g. Marline · مارلين"/></div>
        </div>
        <label for="skVar">Colour or kind <span class="hint">(optional)</span></label><input id="skVar" dir="auto" maxlength="60" value="${esc(edit ? (i.variant || '') : '')}" placeholder="e.g. ivory"/>
        <label>Category</label><div class="filters wrap" id="skCats"></div>
        <label>Unit${locked ? ' <span class="hint">(fixed once it has a history)</span>' : ''}</label><div class="filters wrap" id="skUnits"></div>
        <label for="skWarnN">Warn me when below <span class="hint">(optional)</span></label>
        <div class="sk-num"><input id="skWarnN" type="number" inputmode="decimal" min="0" step="any" value="${edit && i.warn_level != null ? esc(String(i.warn_level)) : ''}" placeholder="No warning"/><span class="sk-u" id="skWarnU"></span></div>
        ${edit ? '' : `<div class="sk-open">
          <div class="t-label">Opening count</div>
          <p class="hint">What is on the shelf today. It was paid for before, so no money moves; its cost per unit is what it will cost a dress when used.</p>
          <div class="sk-two"><div><label for="skOQ">On the shelf</label><div class="sk-num"><input id="skOQ" type="number" inputmode="decimal" min="0" step="any" placeholder="0"/><span class="sk-u" id="skOU"></span></div></div>
          <div><label for="skOP">Cost per <span id="skOPU">m</span></label><div class="sk-num"><input id="skOP" type="number" inputmode="decimal" min="0" step="any" placeholder="0"/><span class="sk-u">${esc(_curName())}</span></div></div></div>
        </div>`}
        <label for="skNote">Note <span class="hint">(optional)</span></label><input id="skNote" dir="auto" maxlength="300" value="${esc(edit ? (i.note || '') : '')}"/>
        <div class="err" id="skItemErr" hidden></div>
        ${sheetFoot(`<button type="button" class="btn sec" onclick="closeModal()">Cancel</button><button type="button" class="btn" onclick="skItemSave()">${edit ? 'Save' : 'Add material'}</button>`)}
      </div>`);
    F.locked = !!locked;
    paintItemChips();
  }
  const _curName = () => (window._cfg && window._cfg.currency) || 'EGP';
  function paintItemChips() {
    const F = window._skItem; if (!F) return;
    document.getElementById('skCats').innerHTML = CATS.map(([k, l]) => `<button type="button" class="chip${F.cat === k ? ' active' : ''}" aria-pressed="${F.cat === k}" onclick="skItemSet('cat','${k}')">${esc(l)}</button>`).join('');
    document.getElementById('skUnits').innerHTML = UNITS.map((u) => `<button type="button" class="chip${F.unit === u ? ' active' : ''}" aria-pressed="${F.unit === u}" onclick="skItemSet('unit','${u}')" ${F.locked && F.unit !== u ? 'disabled' : ''}>${esc(u)}</button>`).join('');
    ['skWarnU', 'skOU'].forEach((id) => { const e = document.getElementById(id); if (e) e.textContent = unitWord(F.unit, 2); });
    const p = document.getElementById('skOPU'); if (p) p.textContent = perUnit(F.unit);
  }
  window.skItemSet = (k, v) => { const F = window._skItem; if (!F) return; if (k === 'unit' && F.locked) return; F[k] = v; paintItemChips(); };
  window.skItemPhoto = () => pickImage((b64) => {
    const F = window._skItem; if (!F) return;
    F.photo = b64;
    const b = document.getElementById('skPhoto'); if (b) b.innerHTML = `<img src="${esc(b64)}" alt=""/>`;
  });
  window.skItemSave = async () => {
    const F = window._skItem; if (!F) return;
    const v = (id) => (document.getElementById(id) || {}).value;
    const errEl = document.getElementById('skItemErr');
    const name = String(v('skName') || '').trim();
    if (!name) { errEl.textContent = 'Give it a name'; errEl.hidden = false; return; }
    const warn = String(v('skWarnN') || '').trim();
    const body = { name, variant: String(v('skVar') || '').trim() || null, category: F.cat, warn_level: warn === '' ? null : Number(warn), note: String(v('skNote') || '').trim() || null };
    if (!F.locked) body.unit = F.unit;
    if (F.photo !== undefined) body.photo = F.photo;
    if (!F.edit) {
      const oq = String(v('skOQ') || '').trim(); const op = String(v('skOP') || '').trim();
      if (oq !== '' && Number(oq) > 0) {
        if (op === '') { errEl.textContent = 'Say what one ' + perUnit(F.unit) + ' cost, so a dress that uses it gets a cost'; errEl.hidden = false; return; }
        body.opening = { qty: Number(oq), unit_cost: Number(op) };
      }
    }
    try {
      const r = F.edit ? await PUT('/api/stock/items/' + F.id, body) : await POST('/api/stock/items', body);
      closeModal(); forget(); toast(F.edit ? 'Saved' : 'Material added');
      const id = F.edit ? F.id : r && r.id;
      if (typeof F.afterSave === 'function') F.afterSave(id); else if (!F.edit && id) window.openStockItem(id); else refresh();
    } catch (e) { errEl.textContent = errMsg(e); errEl.hidden = false; }
  };
  function newStockItem(opts = {}) {
    if (!managesStock()) return toast('Only Dalia or a manager can add materials', 'error');
    itemForm(null, opts);
  }
  async function editStockItem(id) {
    if (!managesStock()) return;
    let i; try { i = await GET('/api/stock/items/' + Number(id)); } catch (e) { return toast(errMsg(e), 'error'); }
    itemForm(i, {});
  }

  /* =================================================================
     04 · DRESS COSTS — renderStockDressBlock(el, dressId, { dressLabel, onChange, compact })
     The stock part of a dress: its uses (each priced when taken), a "Use from
     stock" button, undo by the rules (the server's can_undo). Staff see
     quantities only. Returns the uses it drew.
     ================================================================= */
  async function renderStockDressBlock(el, dressId, opts = {}) {
    if (!el) return [];
    SK.dressEl = el; SK.dressId = Number(dressId); SK.dressOpts = opts;
    if (!seesStock()) { el.innerHTML = ''; return []; }
    let uses;
    try { uses = await GET(`/api/dresses/${Number(dressId)}/stock-uses`); } catch (e) { el.innerHTML = errorBlock(e, 'stockDressReload()'); return []; }
    const live = uses.filter((u) => !u.undone);
    const money = stockMoney();
    const total = money ? live.reduce((s, u) => s + (Number(u.cost) || 0), 0) : null;
    const t = today();
    el.innerHTML = `<div class="sk-dress">
      <div class="sec-title sm sk-cap"><span>From stock${money && live.length ? ` · ${money0(total)}` : ''}</span><span class="sk-cap-r">${ic('roll', 15)} ${live.length} line${live.length === 1 ? '' : 's'}</span></div>
      ${isEmployee() ? `<button type="button" class="btn sk-use-btn" onclick="stockDressUse()">${ic('layers', 18, 'ic-lead')}Use from stock</button>` : ''}
      ${live.length ? `<div class="card list sk-uses">${live.map((u) => listRow({
        avatar: `<span class="sk-mi k-use">${ic('roll', 20)}</span>`,
        titleHtml: nameHtml(u),
        sub: money && u.unit_cost != null ? `${esc(qtyText(u.qty, u.unit))} × <bdi class="m">${esc(fq(Math.round(u.unit_cost * 100) / 100))}</bdi>/${esc(perUnit(u.unit))} · ${esc(u.day === t ? 'today' : fmtDay(u.date))}`
          : `${esc(qtyText(u.qty, u.unit))} · ${esc(u.day === t ? 'today' : fmtDay(u.date))} · <bdi dir="auto">${esc(u.by_name || '')}</bdi>`,
        amount: money ? M(u.cost) : '', // staff: the sub line already says 'today'
        // no "New" pill here: on a phone it took the room the name needed
        amountSub: '',
        end: u.can_undo ? iconBtn('undo', 'Undo — put it back on the shelf', `stockUndo(${Number(u.move_id)},'dress')`, 'plain sk-undo') : '',
        cls: 'sk-urow',
      })).join('')}</div>` : `<p class="hint sk-none">Nothing taken from stock for this dress yet.</p>`}
    </div>`;
    return live;
  }
  window.stockDressReload = () => renderStockDressBlock(SK.dressEl, SK.dressId, SK.dressOpts);
  window.stockDressUse = () => useFromStock({
    dressId: SK.dressId, dressLabel: SK.dressOpts && SK.dressOpts.dressLabel,
    afterSave: (r) => {
      renderStockDressBlock(SK.dressEl, SK.dressId, SK.dressOpts);
      if (SK.dressOpts && typeof SK.dressOpts.onChange === 'function') SK.dressOpts.onChange(r);
    },
  });

  /* =================================================================
     03 · NEW PURCHASE LINE — "To stock" / "To a dress"
     stockPurchaseLineHtml({ dresses, presetDressId, to, itemId }) → one line's HTML
     readStockPurchaseLines(root) → { lines, total, error, el }
       lines are exactly what POST /api/purchases (and /:id/lines) takes:
       { to:'stock', stock_item_id, qty, unit_price, item? }  or  { dress_id, item, amount }
     Every change dispatches a bubbling 'spl:change' event with { total }.
     ================================================================= */
  let _splN = 0;
  function stockPurchaseLineHtml(o = {}) {
    const n = ++_splN;
    const buyItem = o.itemId || window._skBuyItem || null;
    if (window._skBuyItem) window._skBuyItem = null; // used once
    const to = o.presetDressId ? 'dress' : (o.to || (buyItem ? 'stock' : 'dress'));
    const dresses = o.dresses || window._puDresses || [];
    const dressSel = o.presetDressId
      ? `<input type="hidden" class="spl-dress" value="${esc(String(o.presetDressId))}"/>`
      : `<label>Which dress?</label><select class="spl-dress"><option value="">— which dress? —</option>${dresses.map((d) => `<option value="${Number(d.id)}">${esc([d.customer_name, d.note ? String(d.note).slice(0, 26) : '', d.delivery_date ? 'due ' + fmtDay(String(d.delivery_date).slice(0, 10)) : ''].filter(Boolean).join(' · '))}</option>`).join('')}</select>`;
    // stock lines need someone who may buy (purchases Edit); without it the switch is not offered
    const seg = canBuy() && !o.presetDressId ? `<div class="sk-seg" role="tablist">
        <button type="button" role="tab" class="${to === 'stock' ? 'on' : ''}" aria-selected="${to === 'stock'}" onclick="splTo(${n},'stock')">${ic('package', 16)}To stock</button>
        <button type="button" role="tab" class="${to === 'dress' ? 'on' : ''}" aria-selected="${to === 'dress'}" onclick="splTo(${n},'dress')">${ic('dress', 16)}To a dress</button></div>` : '';
    return `<div class="spl card" id="spl${n}" data-n="${n}" data-to="${to}" data-item="${buyItem ? Number(buyItem) : ''}">
      <div class="spl-top">${seg}<button type="button" class="icon-btn plain spl-x" onclick="splDel(${n})" aria-label="Remove this line" title="Remove this line">✕</button></div>
      <div class="spl-stock" ${to === 'stock' ? '' : 'hidden'}>
        <label>Material</label>
        <button type="button" class="spl-pick" onclick="splPickOpen(${n})" aria-haspopup="listbox"></button>
        <div class="spl-list" hidden></div>
        <div class="sk-three"><div><label>Qty</label><input class="spl-qty" type="number" inputmode="decimal" min="0" step="any" placeholder="0" oninput="splQty(${n})"/></div>
          <div><label>Unit</label><div class="spl-unit sk-ro">—</div></div>
          <div><label>Price / <span class="spl-pu">unit</span></label><div class="sk-num"><input class="spl-price" type="number" inputmode="decimal" min="0" step="any" placeholder="0" oninput="splPrice(${n})"/><span class="sk-u">${esc(_curName())}</span></div></div></div>
        <div class="spl-sum"><span class="spl-calc"></span><label class="spl-paid">Paid<span class="sk-num"><input class="spl-total" type="number" inputmode="decimal" min="0" step="any" placeholder="0" aria-label="Paid in total" oninput="splTotal(${n})"/><span class="sk-u">${esc(_curName())}</span></span></label></div>
      </div>
      <div class="spl-dressp" ${to === 'dress' ? '' : 'hidden'}>
        ${dressSel}
        <label>Item</label><input class="spl-item" dir="auto" placeholder="Item — fabric, beading, delivery…" oninput="splPaint(${n})"/>
        <label>Amount</label><div class="sk-num"><input class="spl-amount" type="number" inputmode="decimal" min="0" step="any" placeholder="0" oninput="splPaint(${n})"/><span class="sk-u">${esc(_curName())}</span></div>
      </div>
    </div>`;
  }
  // a line drawn into the page needs the list loaded and painted once
  async function splInit(root) {
    try { await loadItems(); } catch (e) { /* no stock right: the stock half stays empty */ }
    (root || document).querySelectorAll('.spl').forEach((el) => splPaint(Number(el.dataset.n)));
  }
  const splEl = (n) => document.getElementById('spl' + n);
  window.splTo = (n, to) => {
    const el = splEl(n); if (!el) return;
    el.dataset.to = to;
    el.querySelectorAll('.sk-seg button').forEach((b, i) => { const on = (i === 0) === (to === 'stock'); b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    el.querySelector('.spl-stock').hidden = to !== 'stock';
    el.querySelector('.spl-dressp').hidden = to !== 'dress';
    if (to === 'stock' && !el.dataset.item) window.splPickOpen(n);
    splPaint(n);
  };
  window.splDel = (n) => { const el = splEl(n); if (!el) return; const p = el.parentElement; el.remove(); fireChange(p); };
  window.splPickOpen = (n, q) => {
    const el = splEl(n); if (!el) return;
    const box = el.querySelector('.spl-list');
    if (q === undefined && !box.hidden) { box.hidden = true; return; }
    box.hidden = false;
    const qq = String(q || '').trim().toLowerCase();
    const list = (SK.items || []).filter((x) => x.active && (!qq || [x.name, x.variant].some((v) => String(v || '').toLowerCase().includes(qq)))).slice(0, 8);
    const sel = Number(el.dataset.item) || null;
    if (q === undefined) {
      box.innerHTML = `${searchBox({ placeholder: 'Search materials', oninput: `splPickFind(${n},this.value)` })}<div class="sk-pick spl-opts"></div>
        ${managesStock() ? `<button type="button" class="btn ghost sm spl-new" onclick="splNewOpen(${n})">${ic('plus', 16, 'ic-lead')}New material</button><div class="spl-newf" hidden></div>` : ''}`;
    }
    box.querySelector('.spl-opts').innerHTML = list.length ? list.map((x) => `<button type="button" class="sk-pr${x.id === sel ? ' on' : ''}" onclick="splPick(${n},${x.id})">${thumb(x, 'sm')}<span class="sk-pr-t"><b>${nameHtml(x)}</b><small>${esc(qtyText(x.qty, x.unit))} now</small></span>${x.id === sel ? `<span class="sk-ck">${ic('check', 18)}</span>` : ''}</button>`).join('')
      : `<div class="sk-pr-none">${(SK.items || []).length ? 'No material by that name' : 'No materials yet'}</div>`;
  };
  window.splPickFind = (n, v) => window.splPickOpen(n, v || '');
  window.splPick = (n, id) => {
    const el = splEl(n); if (!el) return;
    el.dataset.item = String(id);
    el.querySelector('.spl-list').hidden = true;
    splPaint(n);
    const q = el.querySelector('.spl-qty'); if (q) q.focus();
  };
  // "＋ New material" inside the purchase sheet: a small form in the line
  // itself (a second sheet would close the purchase being typed)
  window.splNewOpen = (n) => {
    const el = splEl(n); if (!el) return;
    const f = el.querySelector('.spl-newf');
    f.hidden = !f.hidden;
    if (f.hidden) return;
    f.dataset.cat = 'fabric'; f.dataset.unit = 'm';
    f.innerHTML = `<label>Name *</label><input class="spl-nn" dir="auto" maxlength="80" placeholder="e.g. Marline · مارلين"/>
      <label>Colour or kind <span class="hint">(optional)</span></label><input class="spl-nv" dir="auto" maxlength="60"/>
      <label>Category</label><select class="spl-nc">${CATS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select>
      <label>Unit</label><select class="spl-nu">${UNITS.map((u) => `<option value="${u}">${esc(u)}</option>`).join('')}</select>
      <div class="err spl-nerr" hidden></div>
      <button type="button" class="btn sec sm" onclick="splNewSave(${n})">Add material</button>`;
    f.querySelector('.spl-nn').focus();
  };
  window.splNewSave = async (n) => {
    const el = splEl(n); if (!el) return;
    const f = el.querySelector('.spl-newf');
    const name = f.querySelector('.spl-nn').value.trim();
    const errEl = f.querySelector('.spl-nerr');
    if (!name) { errEl.textContent = 'Give it a name'; errEl.hidden = false; return; }
    try {
      const r = await POST('/api/stock/items', { name, variant: f.querySelector('.spl-nv').value.trim() || null, category: f.querySelector('.spl-nc').value, unit: f.querySelector('.spl-nu').value });
      forget(); await loadItems(true);
      window.splPick(n, r.id);
    } catch (e) { errEl.textContent = errMsg(e); errEl.hidden = false; }
  };
  /* Price per unit and Paid in total follow each other. What was typed last
     is the truth (data-src): a total typed by hand ("7 m for 1,000") is sent
     as the amount, so the purchase records exactly what was paid; a price
     typed by hand makes the total qty × price, rounded the way the server
     rounds it. The quantity is taken to 3 decimals, as the server keeps it. */
  const c2 = (x) => Math.round(Number(x) * 100) / 100;
  function splSync(el, from) {
    const qty = q3(Number(el.querySelector('.spl-qty').value) || 0);
    const pEl = el.querySelector('.spl-price'), tEl = el.querySelector('.spl-total');
    if (from) el.dataset.src = from;
    if (el.dataset.src === 'total') {
      const t = tEl.value === '' ? null : Number(tEl.value);
      pEl.value = t != null && qty > 0 ? String(Math.round((t / qty) * 100) / 100) : '';
    } else {
      const p = pEl.value === '' ? null : Number(pEl.value);
      tEl.value = p != null && qty > 0 ? String(c2(qty * p)) : '';
    }
  }
  window.splQty = (n) => { const el = splEl(n); if (!el) return; splSync(el); splPaint(n); };
  window.splPrice = (n) => { const el = splEl(n); if (!el) return; splSync(el, 'price'); splPaint(n); };
  window.splTotal = (n) => { const el = splEl(n); if (!el) return; splSync(el, 'total'); splPaint(n); };
  function splPaint(n) {
    const el = splEl(n); if (!el) return;
    const x = itemById(el.dataset.item);
    const pick = el.querySelector('.spl-pick');
    const qty = q3(Number(el.querySelector('.spl-qty').value) || 0);
    if (pick) {
      pick.innerHTML = x ? `${thumb(x, 'sm')}<span class="spl-pn">${nameHtml(x)}</span><span class="spl-arrow">${esc(fq(x.qty))} → <b>${esc(qtyText(q3(Number(x.qty) + qty), x.unit))}</b></span>`
        : `<span class="spl-pn ph">Pick a material</span>${ic('search', 18)}`;
    }
    el.querySelector('.spl-unit').textContent = x ? x.unit : '—';
    el.querySelector('.spl-pu').textContent = x ? perUnit(x.unit) : 'unit';
    const price = Number(el.querySelector('.spl-price').value) || 0;
    el.querySelector('.spl-calc').textContent = x && qty ? `${qtyText(qty, x.unit)} × ${fq(price)}` : '';
    fireChange(el.parentElement);
  }
  window.splPaint = splPaint;
  function fireChange(root) {
    if (!root) return;
    const r = readStockPurchaseLines(root);
    root.dispatchEvent(new CustomEvent('spl:change', { bubbles: true, detail: { total: r.total } }));
  }
  function readStockPurchaseLines(root) {
    const out = { lines: [], total: 0, error: null, el: null };
    for (const el of (root || document).querySelectorAll('.spl')) {
      if (el.dataset.to === 'stock') {
        const x = itemById(el.dataset.item);
        const qRaw = el.querySelector('.spl-qty').value; const pRaw = el.querySelector('.spl-price').value;
        const tRaw = el.querySelector('.spl-total').value;
        if (!x && !qRaw && !pRaw && !tRaw) continue; // an untouched line
        const q = q3(Number(qRaw)); const t = Number(tRaw);
        let err = null;
        if (!x) err = 'Pick the material for every "To stock" line';
        else if (!(q > 0)) err = `${nameText(x)}: how much was bought?`;
        else if (WHOLE.includes(x.unit) && Math.abs(q - Math.round(q)) > 1e-9) err = `${nameText(x)}: whole ${unitWord(x.unit, 2)} only`;
        else if (tRaw === '' || !(t >= 0)) err = `${nameText(x)}: the price per ${perUnit(x.unit)} or what was paid`;
        if (err) { if (!out.error) { out.error = err; out.el = el; } continue; }
        // what was paid is sent as the amount; the server keeps price = amount / qty
        const amt = c2(t);
        out.lines.push({ to: 'stock', stock_item_id: x.id, qty: q, amount: amt });
        out.total += amt;
      } else {
        const a = Number(el.querySelector('.spl-amount').value);
        if (!(a > 0)) continue;
        const d = Number(el.querySelector('.spl-dress').value) || null;
        out.lines.push({ dress_id: d, item: el.querySelector('.spl-item').value.trim() || null, amount: a });
        out.total += a;
      }
    }
    out.total = Math.round(out.total * 100) / 100;
    return out;
  }

  /* =================================================================
     08 · LOW STOCK — lowStockCount(), lowStockTodayRow()
     ================================================================= */
  let _low = null, _lowAt = 0;
  async function lowStock(fresh) {
    if (!seesStock()) return { count: 0, items: [] };
    if (fresh || !_low || Date.now() - _lowAt > 60000) {
      _lowAt = Date.now();
      _low = GET('/api/stock/low').catch(() => ({ count: 0, items: [] }));
    }
    return _low;
  }
  async function lowStockCount(fresh) { return (await lowStock(fresh)).count || 0; }
  async function lowStockTodayRow() {
    const r = await lowStock();
    if (!r.count) return '';
    // each name kept short, so every quantity (bold) stays on the line
    const short = (t) => { const a = [...String(t || '')]; return a.length > 14 ? a.slice(0, 13).join('').trim() + '…' : a.join(''); };
    const names = r.items.slice(0, 3).map((x) => `<bdi dir="auto">${esc(short(x.name))}</bdi> <b>${esc(qtyText(x.qty, x.unit))}</b>`).join(' · ');
    return listRow({
      avatar: `<span class="lr-pic sk-low-pic" aria-hidden="true">${ic('package', 20)}</span>`,
      title: `${r.count} material${r.count === 1 ? '' : 's'} running low`,
      sub: names + (r.count > 3 ? ' …' : ''), onclick: "go('stock')", cls: 'sk-today',
    });
  }

  Object.assign(window, {
    stockListPage, stockItemPage, useFromStock, fixStockCount, newStockItem, editStockItem,
    renderStockDressBlock, stockPurchaseLineHtml, readStockPurchaseLines, stockPurchaseLinesInit: splInit,
    lowStockCount, lowStockTodayRow, stockLowList: lowStock,
    stockUnitWord: unitWord, stockQtyText: qtyText,
  });
})();
