(() => {
  'use strict';
  const KEY = 'tingting.expenses.v1';   // same key as v1, so existing data is kept
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const $ = (id) => document.getElementById(id);

  // ---------- storage ----------
  let data = [];
  try { data = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { data = []; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { toast('Could not save. Storage is full or blocked.'); } };

  // ---------- helpers ----------
  const pad = (n) => String(n).padStart(2, '0');
  const round2 = (n) => Math.round(n * 100) / 100;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const money = (n) => 'RM ' + n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const parts = (ds) => ds.split('-').map(Number);
  const sum = (arr) => round2(arr.reduce((t, e) => t + e.amount, 0));
  const dow = (ds) => { const [y, m, d] = parts(ds); return DAYS[new Date(y, m - 1, d).getDay()]; };
  const niceDate = (ds, withYear = true) => { const [y, m, d] = parts(ds); return `${dow(ds)}, ${d} ${MONTHS[m - 1]}${withYear ? ' ' + y : ''}`; };
  const detail = (e) => [e.note, e.shop ? (e.note ? `(${e.shop})` : e.shop) : ''].filter(Boolean).join(' ');
  let toastTimer;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }

  // ---------- public API used by scan.js ----------
  window.TT = {
    toast, money, round2, todayStr, esc,
    getDate: () => $('date').value || todayStr(),
    addEntries(list) {
      list.forEach((e) => data.push({ id: uid(), date: e.date, amount: round2(e.amount), item: e.item || 'Others', note: e.note || '', shop: e.shop || '', src: e.src || 'manual' }));
      save(); renderAll();
    },
    showDay(date) { $('date').value = date; renderAll(); }
  };

  // ---------- tabs ----------
  document.querySelectorAll('.tab').forEach((btn) => btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => { b.classList.toggle('active', b === btn); b.setAttribute('aria-selected', b === btn); });
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === btn.dataset.tab));
    renderAll(); $('main').scrollTop = 0;
  }));

  // ---------- tab 1: daily ----------
  let selectedItem = 'Food';
  $('date').value = todayStr();
  document.querySelectorAll('.chip').forEach((chip) => chip.addEventListener('click', () => {
    selectedItem = chip.dataset.item;
    document.querySelectorAll('.chip').forEach((c) => { c.classList.toggle('active', c === chip); c.setAttribute('aria-checked', c === chip); });
    const manual = selectedItem === 'Others';
    $('customItem').hidden = !manual;
    if (manual) $('customItem').focus();
  }));

  $('entryForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = round2(parseFloat($('amount').value));
    const date = $('date').value;
    let item = selectedItem;
    if (item === 'Others') item = $('customItem').value.trim() || 'Others';
    if (!date || !(amount > 0)) { toast('Enter a date and an amount.'); return; }
    window.TT.addEntries([{ date, amount, item, note: $('note').value.trim(), src: 'manual' }]);
    $('amount').value = ''; $('note').value = ''; $('customItem').value = '';
    toast('Added ' + money(amount));
    $('amount').focus();
  });
  $('date').addEventListener('change', renderDaily);

  function emptyNote(ul, count, text) {
    const next = ul.nextElementSibling;
    if (next && next.classList.contains('empty')) next.remove();
    if (!count) ul.insertAdjacentHTML('afterend', `<div class="empty">${text}</div>`);
  }

  function renderDaily() {
    const date = $('date').value || todayStr();
    const rows = data.filter((e) => e.date === date);
    $('dayLabel').textContent = date === todayStr() ? 'Today' : niceDate(date);
    $('dayTotal').textContent = money(sum(rows));
    const ul = $('dayList');
    ul.innerHTML = rows.map((e) => `
      <li><div class="main"><span class="title">${esc(e.item)}</span>${detail(e) ? `<span class="sub">${esc(detail(e))}</span>` : ''}</div>
      <div class="right"><span class="amt">${money(e.amount)}</span>
      <button class="del" data-id="${e.id}" aria-label="Delete ${esc(e.item)}">&times;</button></div></li>`).join('');
    emptyNote(ul, rows.length, 'No spending for this date yet.');
  }
  $('dayList').addEventListener('click', (e) => {
    const b = e.target.closest('.del'); if (!b) return;
    if (!confirm('Delete this entry?')) return;
    data = data.filter((x) => x.id !== b.dataset.id); save(); renderAll(); toast('Entry deleted');
  });

  // ---------- tab 2: month ----------
  $('monthPicker').value = todayStr().slice(0, 7);
  $('monthPicker').addEventListener('change', renderMonth);
  const monthKey = () => $('monthPicker').value || todayStr().slice(0, 7);

  function renderMonth() {
    const ym = monthKey();
    const [y, m] = parts(ym + '-01');
    const rows = data.filter((e) => e.date.startsWith(ym));
    $('monthLabel').textContent = `${MONTHS[m - 1]} ${y}`;
    $('monthTotal').textContent = money(sum(rows));
    const byDay = {};
    rows.forEach((e) => { (byDay[e.date] = byDay[e.date] || []).push(e); });
    const days = Object.keys(byDay).sort();
    const ul = $('monthList');
    ul.innerHTML = days.map((ds) => {
      const d = parts(ds)[2];
      const items = byDay[ds].map((e) => esc(e.note || e.shop ? `${e.item} (${e.note || e.shop})` : e.item)).join(', ');
      return `<li class="${d % 2 === 0 ? 'alt' : ''}"><div class="main"><span class="title">${niceDate(ds, false)}</span>
        <span class="sub">${items}</span></div><span class="amt">${money(sum(byDay[ds]))}</span></li>`;
    }).join('');
    emptyNote(ul, days.length, 'No spending recorded in this month.');
  }

  // ---------- tab 3: summary ----------
  function renderSummary() {
    const byMonth = {};
    data.forEach((e) => { const k = e.date.slice(0, 7); byMonth[k] = (byMonth[k] || 0) + e.amount; });
    const keys = Object.keys(byMonth).sort().reverse();
    $('grandTotal').textContent = money(sum(data));
    const ul = $('summaryList');
    ul.innerHTML = keys.map((k) => {
      const [y, m] = parts(k + '-01');
      return `<li class="${m % 2 === 0 ? 'alt' : ''}"><div class="main"><span class="title">${MONTHS[m - 1]}</span><span class="sub">${y}</span></div>
        <span class="amt">${money(round2(byMonth[k]))}</span></li>`;
    }).join('');
    emptyNote(ul, keys.length, 'Your monthly totals will appear here.');
  }

  function renderAll() { renderDaily(); renderMonth(); renderSummary(); }
  renderAll();

  // ---------- export to spreadsheet (CSV opens in Excel / Google Sheets) ----------
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function exportCSV(rows, filename) {
    if (!rows.length) { toast('Nothing to export yet.'); return; }
    rows = [...rows].sort((a, b) => a.date.localeCompare(b.date));
    const out = [['Date', 'Day', 'Category', 'Details', 'Shop', 'Amount (RM)', 'Source'].join(',')];
    rows.forEach((e) => out.push([e.date, dow(e.date), cell(e.item), cell(e.note), cell(e.shop), e.amount.toFixed(2), e.src === 'receipt' ? 'Receipt scan' : 'Manual'].join(',')));
    const blob = new Blob(['\ufeff' + out.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast(`Exported ${rows.length} entries. Check your Downloads.`);
  }
  $('exportMonth').addEventListener('click', () => { const ym = monthKey(); exportCSV(data.filter((e) => e.date.startsWith(ym)), `ting-ting-duit-${ym}.csv`); });
  $('exportAll').addEventListener('click', () => exportCSV(data, `ting-ting-duit-all-${todayStr()}.csv`));

  // ---------- install + offline ----------
  let deferred;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; $('installBtn').hidden = false; });
  $('installBtn').addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('installBtn').hidden = true; });
  window.addEventListener('appinstalled', () => { $('installBtn').hidden = true; });
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
})();
