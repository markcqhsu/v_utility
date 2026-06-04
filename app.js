'use strict';

// ── State ────────────────────────────────────────────────
let _id = 0;
const state = { debit: [], credit: [] };

// ── Row CRUD ─────────────────────────────────────────────
function addRow(side) {
  const id = _id++;
  const entry = { id, account: '', memo: '', amount: 0 };
  state[side].push(entry);

  const tbody = document.getElementById(side + '-body');
  const tr = document.createElement('tr');
  tr.dataset.id = id;
  tr.innerHTML = `
    <td><input type="text" placeholder="如：什支"></td>
    <td><input type="text" placeholder="摘要說明"></td>
    <td><input type="number" min="0" step="0.01" placeholder="0" class="amount-input"></td>
    <td><button class="btn-remove" type="button" title="刪除此列">✕</button></td>
  `;

  const [acctIn, memoIn, amtIn] = tr.querySelectorAll('input');
  acctIn.oninput = () => { entry.account = acctIn.value; save(); };
  memoIn.oninput = () => { entry.memo   = memoIn.value; save(); };
  amtIn.oninput  = () => { entry.amount = parseFloat(amtIn.value) || 0; refreshTotals(); save(); };
  tr.querySelector('.btn-remove').onclick = () => { removeRow(side, id, tr); };

  tbody.appendChild(tr);
  refreshTotals();
}

function removeRow(side, id, tr) {
  state[side] = state[side].filter(e => e.id !== id);
  tr.remove();
  refreshTotals();
  save();
}

// ── Totals & Balance ─────────────────────────────────────
function sum(rows) {
  return rows.reduce((s, r) => s + (r.amount || 0), 0);
}

function fmt(n) {
  return n.toLocaleString('zh-TW', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function refreshTotals() {
  const dt = sum(state.debit);
  const ct = sum(state.credit);

  document.querySelector('#debit-sum strong').textContent  = fmt(dt);
  document.querySelector('#credit-sum strong').textContent = fmt(ct);

  const notice = document.getElementById('balance-notice');
  const anyData = state.debit.length > 0 || state.credit.length > 0;

  if (!anyData) {
    notice.className = 'balance-notice hidden';
  } else if (Math.abs(dt - ct) < 0.005) {
    notice.className = 'balance-notice ok';
    notice.textContent = '借貸平衡';
  } else {
    notice.className = 'balance-notice warn';
    notice.textContent = `借貸不平衡，差額：${fmt(Math.abs(dt - ct))} 元`;
  }
}

// ── Amount → digit grid ──────────────────────────────────
// Columns: 億 千(萬) 百(萬) 十(萬) 萬 千 百 十 元 角 分
function toDigits(amount) {
  const fen = Math.round(Math.abs(parseFloat(amount) || 0) * 100);
  const pos = [10000000000, 1000000000, 100000000, 10000000, 1000000, 100000, 10000, 1000, 100, 10, 1];
  let r = fen;
  return pos.map(p => { const d = Math.floor(r / p); r %= p; return d; });
}

function digitCells(amount) {
  const digits = toDigits(amount);
  const first = digits.findIndex(d => d !== 0);
  if (first === -1) return '<td class="dc"></td>'.repeat(11);

  // find last non-zero digit; always show at least through 元 (index 8)
  let last = 8;
  for (let i = 10; i > 8; i--) { if (digits[i] !== 0) { last = i; break; } }

  return digits.map((d, i) => {
    if (i < first || i > last) return '<td class="dc"></td>';
    return `<td class="dc">${d}</td>`;
  }).join('');
}

function blankCells(n = 11) {
  return `<td class="dc"></td>`.repeat(n);
}

// ── Print ────────────────────────────────────────────────
function printVoucher() {
  const g = id => document.getElementById(id).value.trim();

  const company    = g('company-name');
  const totalNo    = g('total-no');
  const transferNo = g('transfer-no');
  const year       = g('roc-year');
  const month      = g('month');
  const day        = g('day');
  const attached   = g('attached-docs') || '0';
  const sigs = {
    approve:    g('sig-approve'),
    accounting: g('sig-accounting'),
    review:     g('sig-review'),
    cashier:    g('sig-cashier'),
    posted:     g('sig-posted'),
    prepared:   g('sig-prepared'),
  };

  const dt = sum(state.debit);
  const ct = sum(state.credit);
  const maxRows = Math.max(state.debit.length, state.credit.length, 6);

  let rows = '';
  for (let i = 0; i < maxRows; i++) {
    const d = state.debit[i]  || { account: '', memo: '', amount: 0 };
    const c = state.credit[i] || { account: '', memo: '', amount: 0 };
    rows += `<tr>
      <td class="tc">${esc(d.account)}</td>
      <td class="tc">${esc(d.memo)}</td>
      ${d.amount ? digitCells(d.amount) : blankCells()}
      <td class="tc">${esc(c.account)}</td>
      <td class="tc">${esc(c.memo)}</td>
      ${c.amount ? digitCells(c.amount) : blankCells()}
    </tr>`;
  }

  const HEADERS = ['億','千','百','十','萬','千','百','十','元','角','分'];
  const dh = HEADERS.map(h => `<th class="dh">${h}</th>`).join('');

  document.getElementById('print-area').innerHTML = `
<div class="voucher">
  <div class="v-head">
    <div>
      ${company ? `<div class="v-company">${esc(company)}</div>` : ''}
    </div>
    <div class="v-title">轉 帳 傳 票</div>
    <div class="v-meta">
      <table>
        <tr><td>總　號</td><td class="meta-val">${esc(totalNo)}</td></tr>
        <tr><td>轉帳號數</td><td class="meta-val">${esc(transferNo)}</td></tr>
      </table>
    </div>
  </div>

  <div class="v-date-row">
    <span>（借方）</span>
    <span class="v-date">中 華 民 國 &ensp;${esc(year)}&ensp; 年 &ensp;${esc(month)}&ensp; 月 &ensp;${esc(day)}&ensp; 日</span>
    <span>（貸方）</span>
  </div>

  <table class="v-table">
    <thead>
      <tr>
        <th rowspan="2" class="th-acct">會計科目</th>
        <th rowspan="2" class="th-memo">摘　要</th>
        <th colspan="11" class="th-amt">金　額</th>
        <th rowspan="2" class="th-acct">會計科目</th>
        <th rowspan="2" class="th-memo">摘　要</th>
        <th colspan="11" class="th-amt">金　額</th>
      </tr>
      <tr>${dh}${dh}</tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr class="total-row">
        <td class="tc" colspan="2">合　計</td>
        ${digitCells(dt)}
        <td class="tc" colspan="2">合　計</td>
        ${digitCells(ct)}
      </tr>
    </tfoot>
  </table>

  <div class="v-footer">
    <div class="v-sigs">
      ${Object.entries({
        '核　准': sigs.approve,
        '會　計': sigs.accounting,
        '覆　核': sigs.review,
        '出　納': sigs.cashier,
        '登　帳': sigs.posted,
        '製　單': sigs.prepared,
      }).map(([label, val]) => `
        <div class="v-sig">
          <div class="sig-label">${label}</div>
          <div class="sig-val">${esc(val)}</div>
        </div>`).join('')}
    </div>
    <div class="v-attached">附單據 ${esc(attached)} 張</div>
  </div>
</div>`;

  window.print();
}

function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ── Clear ────────────────────────────────────────────────
function clearForm() {
  if (!confirm('確定要清除所有資料嗎？')) return;

  const fields = [
    'total-no','transfer-no','roc-year','month','day','attached-docs',
    'sig-approve','sig-accounting','sig-review','sig-cashier','sig-posted','sig-prepared',
    'company-name'
  ];
  fields.forEach(id => { document.getElementById(id).value = ''; });

  state.debit  = [];
  state.credit = [];
  document.getElementById('debit-body').innerHTML  = '';
  document.getElementById('credit-body').innerHTML = '';
  refreshTotals();
  for (let i = 0; i < 6; i++) addRow('debit');
  for (let i = 0; i < 6; i++) addRow('credit');
  localStorage.removeItem('voucher_draft');
}

// ── LocalStorage persistence ─────────────────────────────
function save() {
  const meta = {};
  ['company-name','total-no','transfer-no','roc-year','month','day',
   'attached-docs','sig-approve','sig-accounting','sig-review','sig-cashier',
   'sig-posted','sig-prepared'].forEach(id => {
    meta[id] = document.getElementById(id).value;
  });
  localStorage.setItem('voucher_draft', JSON.stringify({ meta, debit: state.debit, credit: state.credit }));
}

function restore() {
  const raw = localStorage.getItem('voucher_draft');
  if (!raw) return false;
  try {
    const data = JSON.parse(raw);
    Object.entries(data.meta || {}).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    });
    (data.debit  || []).forEach(e => restoreRow('debit',  e));
    (data.credit || []).forEach(e => restoreRow('credit', e));
    refreshTotals();
    return true;
  } catch { return false; }
}

function restoreRow(side, entry) {
  const id = _id++;
  entry.id = id;
  state[side].push(entry);

  const tbody = document.getElementById(side + '-body');
  const tr = document.createElement('tr');
  tr.dataset.id = id;
  tr.innerHTML = `
    <td><input type="text" placeholder="如：什支" value="${esc(entry.account)}"></td>
    <td><input type="text" placeholder="摘要說明" value="${esc(entry.memo)}"></td>
    <td><input type="number" min="0" step="0.01" placeholder="0" class="amount-input" value="${entry.amount || ''}"></td>
    <td><button class="btn-remove" type="button" title="刪除此列">✕</button></td>
  `;

  const [acctIn, memoIn, amtIn] = tr.querySelectorAll('input');
  acctIn.oninput = () => { entry.account = acctIn.value; save(); };
  memoIn.oninput = () => { entry.memo   = memoIn.value; save(); };
  amtIn.oninput  = () => { entry.amount = parseFloat(amtIn.value) || 0; refreshTotals(); save(); };
  tr.querySelector('.btn-remove').onclick = () => { removeRow(side, id, tr); };

  tbody.appendChild(tr);
}

// ── Meta field auto-save ─────────────────────────────────
function bindMetaSave() {
  ['company-name','total-no','transfer-no','roc-year','month','day',
   'attached-docs','sig-approve','sig-accounting','sig-review','sig-cashier',
   'sig-posted','sig-prepared'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.oninput = save;
  });
}

// ── Init ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('debit-add-btn').onclick  = () => { addRow('debit');  save(); };
  document.getElementById('credit-add-btn').onclick = () => { addRow('credit'); save(); };
  document.getElementById('print-btn').onclick = printVoucher;
  document.getElementById('clear-btn').onclick = clearForm;

  bindMetaSave();

  const restored = restore();
  if (!restored) {
    for (let i = 0; i < 6; i++) addRow('debit');
    for (let i = 0; i < 6; i++) addRow('credit');
  }
});
