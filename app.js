(() => {
  'use strict';
  const KEY = 'tingting.expenses.v1';
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const $ = (id) => document.getElementById(id);

  // ---------- storage ----------
  let data = [];
  try { data = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { data = []; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { toast('Could not save. Storage is full or blocked.'); } };

  // ---------- helpers ----------
  const pad = (n) => String(n).padStart(2, '0');
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const money = (n) => 'RM ' + n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const parts = (ds) => ds.split('-').map(Number);               // [y, m, d]
  const sum = (arr) => Math.round(arr.reduce((t, e) => t + e.amount, 0) * 100) / 100;
  const niceDate = (ds) => { const [y, m, d] = parts(ds); return `${DAYS[new Date(y, m - 1, d).getDay()]}, ${d} ${MONTHS[m - 1]} ${y}`; };
  let toastTimer;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800); }

  // ---------- tabs ----------
  document.querySelectorAll('.tab').forEach((btn) => btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => { b.classList.toggle('active', b === btn); b.setAttribute('aria-selected', b === btn); });
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === btn.dataset.tab));
    renderAll();
    $('tab-' + btn.dataset.tab.split('-')[1]).scrollIntoView?.({ block: 'start' });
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
    const amount = Math.round(parseFloat($('amount').value) * 100) / 100;
    const date = $('date').value;
    let item = selectedItem;
    if (item === 'Others') item = $('customItem').value.trim() || 'Others';
    if (!date || !(amount > 0)) { toast('Enter a date and an amount.'); return; }
    data.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date, amount, item });
    save();
    $('amount').value = ''; $('customItem').value = '';
    toast('Added ' + money(amount));
    renderAll();
    $('amount').focus();
  });
  $('date').addEventListener('change', renderDaily);

  function renderDaily() {
    const date = $('date').value || todayStr();
    const rows = data.filter((e) => e.date === date);
    $('dayLabel').textContent = date === todayStr() ? 'Today' : niceDate(date);
    $('dayTotal').textContent = money(sum(rows));
    const ul = $('dayList');
    if (!rows.length) { ul.innerHTML = ''; ul.insertAdjacentHTML('afterend', ''); }
    ul.innerHTML = rows.map((e) => `
      <li><div class="main"><span class="title">${esc(e.item)}</span></div>
      <div class="right"><span class="amt">${money(e.amount)}</span>
      <button class="del" data-id="${e.id}" aria-label="Delete ${esc(e.item)}">&times;</button></div></li>`).join('');
    emptyNote(ul, rows.length, 'No spending for this date yet.');
  }
  $('dayList').addEventListener('click', (e) => {
    const b = e.target.closest('.del'); if (!b) return;
    if (!confirm('Delete this entry?')) return;
    data = data.filter((x) => x.id !== b.dataset.id); save(); renderAll(); toast('Entry deleted');
  });

  function emptyNote(ul, count, text) {
    const next = ul.nextElementSibling;
    if (next && next.classList.contains('empty')) next.remove();
    if (!count) ul.insertAdjacentHTML('afterend', `<div class="empty">${text}</div>`);
  }

  // ---------- tab 2: month ----------
  $('monthPicker').value = todayStr().slice(0, 7);
  $('monthPicker').addEventListener('change', renderMonth);

  function renderMonth() {
    const ym = $('monthPicker').value || todayStr().slice(0, 7);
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
      const items = byDay[ds].map((e) => esc(e.item)).join(', ');
      return `<li class="${d % 2 === 0 ? 'alt' : ''}"><div class="main"><span class="title">${niceDate(ds).replace(/ \d{4}$/, '')}</span>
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
        <span class="amt">${money(Math.round(byMonth[k] * 100) / 100)}</span></li>`;
    }).join('');
    emptyNote(ul, keys.length, 'Your monthly totals will appear here.');
  }

  function renderAll() { renderDaily(); renderMonth(); renderSummary(); }
  renderAll();

  // ---------- install + offline ----------
  let deferred;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; $('installBtn').hidden = false; });
  $('installBtn').addEventListener('click', async () => {
    if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('installBtn').hidden = true;
  });
  window.addEventListener('appinstalled', () => { $('installBtn').hidden = true; });
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
})();
