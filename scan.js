'use strict';
/* Receipt / e-bill scanner for TiNG-TiNG DuIT.
   - Parser: turns raw text into items, prices, total, date, shop (works offline, testable in Node).
   - UI: photo / image / PDF -> text (Tesseract.js OCR or pdf.js, loaded from CDN on first use) -> review sheet. */

const ReceiptParser = (() => {
  const PRICE_END = /(?<![\d.,])(-?)\s*(?:RM\s*)?(\d{1,3}(?:,\d{3})+\.\d{2}|\d{1,6}[.,]\d{2})\s*(-|CR)?\s*(?:SR|ZR|TX|[STZABE])?$/i;
  const NOISE = /(sub\s*-?\s*total|jumlah\s*kecil|\bcash\b|tunai|\bchange\b|\bbaki\b|tender|balance|\bvisa\b|master\s*card|debit\s*card|credit\s*card|card\s*(no|type|number)|qr\s*pay|e-?wallet|touch\s*'?n\s*go|\btng\b|grab\s*pay|\bboost\b|duitnow|payment\s*(method|mode)|\bpoints?\b|\bmata\b|\bqty\b|quantity|item\(s\)|items?\s*(count|sold)|no\.?\s*of\s*items?|total\s*(qty|items?|discount|disc|saving)|saving|you\s*saved|\btel\b|phone|\bfax\b|(gst|sst)\s*(id|no|reg)|reg(istration)?\s*no|invoice|receipt|inv\s*no|bill\s*no|\btable\b|cashier|server|order\s*(no|#)|terminal|approval|\bref\b|www\.|\.com|thank|terima\s*kasih|\bdate\b|\btime\b|tarikh|\bmasa\b)/i;
  const TOTAL = /(grand\s*total|net\s*total|total\s*(due|amount|payable|sales?|rm|bill)?|amount\s*(due|payable)|jumlah(\s*(besar|bayaran|perlu\s*dibayar))?)/i;
  const EXTRA = /(\bsst\b|\bgst\b|\btax\b|cukai|service\s*(charge|chg)?|\bsvc\b|s\/c|round(ing)?(\s*adj\w*)?|pembundaran|discount|diskaun|\bdisc\b|voucher|promo)/i;
  const HEADER_WORDS = /^(qty|price|amount|description|item|items|rm|desc|total|jumlah)$/i;

  const CATEGORY_HINTS = [
    ['Petrol', /(petronas|shell|petron|caltex|bhpetrol|\bbhp\b|ron\s?9[5-7]|petrol|diesel|fuel|minyak)/i],
    ['Bills', /(tnb|tenaga|unifi|telekom|celcom|maxis|u\s?mobile|umobile|digi|syabas|air\s*selangor|indah\s*water|astro|statement|e-?bill|bill\s*(date|period)|utility|akaun)/i],
    ['Groceries', /(mart\b|market|tesco|aeon|giant|99\s*speedmart|lotus|jaya\s*grocer|econsave|mydin|village\s*grocer|7-?eleven|kk\s*super|supermarket|hypermarket|pasar)/i],
    ['Food', /(restoran|restaurant|cafe|caf\u00e9|kopitiam|mcd|mcdonald|kfc|pizza|nasi|mee\b|teh|kopi|coffee|bakery|burger|sushi|warung|mamak|dine)/i]
  ];

  function num(s) {
    s = s.replace(/\s/g, '');
    if (/^\d{1,3}(,\d{3})+\.\d{2}$/.test(s)) s = s.replace(/,/g, ''); else s = s.replace(',', '.');
    return parseFloat(s);
  }
  const titleCase = (s) => (s === s.toUpperCase() ? s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : s);

  function cleanDesc(s) {
    s = s.replace(/\b\d+[.,]\d{2}\b(?!\s*%)/g, ' ').replace(/[|_~=*#]+/g, ' ').replace(/\s+/g, ' ').trim();
    let qty = 1, m;
    if ((m = s.match(/^(\d{1,2})\s*[xX@*]\s*(?=\S)/))) { qty = +m[1]; s = s.slice(m[0].length); }
    else if ((m = s.match(/\s+(\d{1,2})\s*[xX@*]\s*$/))) { qty = +m[1]; s = s.slice(0, m.index); }
    else if ((m = s.match(/^1\s+(?=[A-Za-z]{2})/))) { s = s.slice(m[0].length); }
    s = s.replace(/^[A-Z]{0,2}\d{4,}\s+/, '');
    s = s.replace(/^[^A-Za-z0-9(]+|[^A-Za-z0-9)%]+$/g, '').trim();
    s = titleCase(s);
    return qty > 1 && s ? `${s} x${qty}` : s;
  }

  function findDate(text) {
    const now = new Date(); now.setDate(now.getDate() + 1);
    const ok = (y, m, d) => { const dt = new Date(y, m - 1, d); return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d && dt <= now && y >= 2000; };
    const fmt = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    let m = text.match(/\b(20\d{2})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/);
    if (m && ok(+m[1], +m[2], +m[3])) return fmt(+m[1], +m[2], +m[3]);
    const re = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})\b/g;
    while ((m = re.exec(text))) {
      let d = +m[1], mo = +m[2], y = +m[3]; if (y < 100) y += 2000;
      if (mo > 12 && d <= 12) [d, mo] = [mo, d];          // dd/mm is the Malaysian default
      if (ok(y, mo, d)) return fmt(y, mo, d);
    }
    return null;
  }

  function findShop(rawLines) {
    for (const l of rawLines.slice(0, 6)) {
      const letters = (l.match(/[A-Za-z]/g) || []).length;
      if (letters >= 3 && !PRICE_END.test(l) && !NOISE.test(l) && !/^\W*(no\.?|lot|jalan|jln|lorong)\b/i.test(l)) {
        const s = titleCase(l.replace(/[^\w &'.\-()]/g, ' ').replace(/\s+/g, ' ').trim());
        return s.slice(0, 40);
      }
    }
    return '';
  }

  function guessCategory(text) {
    for (const [name, re] of CATEGORY_HINTS) if (re.test(text)) return name;
    return 'Groceries';
  }

  function parseReceipt(text) {
    const raw = String(text || '').split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const lines = [], totals = [];
    for (const l of raw) {
      const m = l.match(PRICE_END);
      if (!m) continue;
      let amt = num(m[2]);
      if (!isFinite(amt) || amt > 99999) continue;
      if (m[1] === '-' || m[3]) amt = -amt;
      const before = l.slice(0, m.index).trim();
      if (NOISE.test(l)) continue;
      if (TOTAL.test(l)) {
        const score = /grand|net|payable|due|besar/i.test(l) ? 3 : 2;
        totals.push({ amt: Math.abs(amt), score });
        continue;
      }
      if (EXTRA.test(before)) {
        const kw = before.match(EXTRA)[0];
        lines.push({ desc: (cleanDesc(before) || titleCase(kw.trim())).replace(/\b(sst|gst|svc)\b/gi, (w) => w.toUpperCase()), amount: amt, extra: true });
        continue;
      }
      const desc = cleanDesc(before);
      if ((desc.match(/[A-Za-z]/g) || []).length < 2 || HEADER_WORDS.test(desc)) continue;
      lines.push({ desc, amount: amt, extra: false });
    }
    let total = null;
    if (totals.length) {
      const best = Math.max(...totals.map((t) => t.score));
      total = totals.filter((t) => t.score === best).pop().amt;
    }
    return { shop: findShop(raw), date: findDate(String(text || '')), total, lines, category: guessCategory(String(text || '')) };
  }
  return { parseReceipt };
})();

if (typeof module !== 'undefined') module.exports = ReceiptParser;

/* ---------------------------- UI ---------------------------- */
if (typeof document !== 'undefined') (() => {
  const $ = (id) => document.getElementById(id);
  const TT = window.TT;
  const TESS_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  const PDF_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  const PDF_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  const loaded = {};
  const loadScript = (url) => loaded[url] || (loaded[url] = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = url; s.onload = res;
    s.onerror = () => { delete loaded[url]; const e = new Error('load'); e.code = 'LOAD'; rej(e); };
    document.head.appendChild(s);
  }));

  // ----- sheet states -----
  const show = (id, on) => { $(id).hidden = !on; };
  function openSheet() { show('sheet', true); document.body.classList.add('noscroll'); }
  function closeSheet() { show('sheet', false); document.body.classList.remove('noscroll'); }
  function busy(text) { show('sheetBusy', true); show('sheetError', false); show('sheetReview', false); $('busyText').textContent = text; }
  function fail(msg) { show('sheetBusy', false); show('sheetReview', false); $('sheetError').textContent = msg; show('sheetError', true); }
  $('sheetClose').addEventListener('click', closeSheet);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });

  // ----- pick files -----
  $('camBtn').addEventListener('click', () => $('camInput').click());
  $('fileBtn').addEventListener('click', () => $('fileInput').click());
  ['camInput', 'fileInput'].forEach((id) => $(id).addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; handleFile(f); }));

  async function handleFile(file) {
    if (!file) return;
    openSheet(); busy('Opening file…');
    try {
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      const text = isPdf ? await readPdf(file) : await ocr([await toCanvas(file)]);
      showReview(ReceiptParser.parseReceipt(text), text);
    } catch (err) {
      console.error(err);
      fail(err.code === 'LOAD'
        ? 'The scanner could not load. Connect to the internet once and try again.'
        : 'Could not read this file. Try a clear, well-lit photo with the whole receipt in view.');
    }
  }

  // ----- image -> canvas (resize + boost contrast for OCR) -----
  async function toCanvas(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) {
      bmp = await new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = URL.createObjectURL(file); });
    }
    const w = bmp.width, h = bmp.height, max = Math.max(w, h);
    const s = max > 2200 ? 2200 / max : max < 1200 ? Math.min(2, 1500 / max) : 1;
    const c = document.createElement('canvas');
    c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    enhance(c);
    return c;
  }
  function enhance(c) {
    const ctx = c.getContext('2d'), img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = Math.max(0, Math.min(255, (g - 128) * 1.3 + 138));
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
  }

  // ----- OCR -----
  async function ocr(canvases) {
    busy('Preparing scanner (first time needs internet)…');
    await loadScript(TESS_URL);
    const worker = await Tesseract.createWorker('eng', 1, {
      logger: (m) => { if (m.status === 'recognizing text') busy(`Reading text… ${Math.round(m.progress * 100)}%`); }
    });
    try {
      await worker.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '1' });
      let text = '';
      for (const c of canvases) { const r = await worker.recognize(c); text += r.data.text + '\n'; }
      return text;
    } finally { await worker.terminate(); }
  }

  // ----- PDF (e-bills): read text directly, OCR only if the PDF is a scanned image -----
  async function readPdf(file) {
    busy('Opening PDF…');
    await loadScript(PDF_URL);
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER;
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = Math.min(pdf.numPages, 5);
    let text = '';
    for (let i = 1; i <= pages; i++) text += itemsToLines((await (await pdf.getPage(i)).getTextContent()).items) + '\n';
    if (text.replace(/\s/g, '').length >= 40) return text;
    const canvases = [];
    for (let i = 1; i <= pages; i++) {
      const page = await pdf.getPage(i), vp = page.getViewport({ scale: 2 });
      const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      enhance(c); canvases.push(c);
    }
    return ocr(canvases);
  }
  function itemsToLines(items) {
    const rows = [];
    items.forEach((it) => {
      const s = it.str.trim(); if (!s) return;
      const x = it.transform[4], y = it.transform[5];
      let row = rows.find((r) => Math.abs(r.y - y) < 3);
      if (!row) { row = { y, cells: [] }; rows.push(row); }
      row.cells.push({ x, s });
    });
    rows.sort((a, b) => b.y - a.y);
    return rows.map((r) => r.cells.sort((a, b) => a.x - b.x).map((c) => c.s).join('  ')).join('\n');
  }

  // ----- review sheet -----
  let rows = [], total = null;
  function showReview(r, rawText) {
    rows = r.lines.map((l) => ({ desc: l.desc, amount: l.amount.toFixed(2) }));
    total = r.total;
    $('rDate').value = r.date || TT.getDate();
    $('rCat').value = r.category;
    $('rShop').value = r.shop;
    $('rawText').textContent = rawText.trim() || '(nothing was read)';
    const hint = $('rHint');
    hint.hidden = false;
    hint.textContent = rows.length
      ? 'Check each line. Fix names or prices, remove lines you do not want, or add missing ones.'
      : 'No items were found automatically. Add lines yourself, or save the total only.';
    show('sheetBusy', false); show('sheetError', false); show('sheetReview', true);
    renderLines();
  }
  function renderLines() {
    $('lineList').innerHTML = rows.map((r, i) => `
      <div class="line" data-i="${i}">
        <input type="text" class="ln-desc" value="${TT.esc(r.desc)}" placeholder="Item name" maxlength="60" aria-label="Item name">
        <input type="number" class="ln-amt" value="${TT.esc(r.amount)}" step="0.01" inputmode="decimal" placeholder="0.00" aria-label="Price">
        <button type="button" class="rm" aria-label="Remove line">&times;</button>
      </div>`).join('');
    updateSummary();
  }
  function itemsSum() { return TT.round2(rows.reduce((t, r) => t + (parseFloat(r.amount) || 0), 0)); }
  function updateSummary() {
    const s = itemsSum();
    $('sumItems').textContent = TT.money(s);
    $('sumTotal').textContent = total == null ? 'not found' : TT.money(total);
    const w = $('sumWarn');
    if (total != null && Math.abs(s - total) > 0.05) {
      w.textContent = `Items and receipt total differ by ${TT.money(Math.abs(TT.round2(s - total)))}. Check for a missing or wrong line.`;
      w.hidden = false;
    } else w.hidden = true;
    const n = rows.filter((r) => parseFloat(r.amount)).length;
    $('saveLines').textContent = n ? `Save ${n} item${n > 1 ? 's' : ''} (${TT.money(s)})` : 'Save items';
    $('saveLines').disabled = !n;
    $('saveTotal').hidden = total == null;
    if (total != null) $('saveTotal').textContent = `Save total only (${TT.money(total)})`;
  }
  $('lineList').addEventListener('input', (e) => {
    const line = e.target.closest('.line'); if (!line) return;
    const r = rows[+line.dataset.i];
    if (e.target.classList.contains('ln-desc')) r.desc = e.target.value; else r.amount = e.target.value;
    updateSummary();
  });
  $('lineList').addEventListener('click', (e) => {
    const b = e.target.closest('.rm'); if (!b) return;
    rows.splice(+b.closest('.line').dataset.i, 1); renderLines();
  });
  $('addLine').addEventListener('click', () => { rows.push({ desc: '', amount: '' }); renderLines(); const l = $('lineList').lastElementChild; l && l.querySelector('input').focus(); });

  function commit(list) {
    const date = $('rDate').value || TT.todayStr();
    TT.addEntries(list.map((x) => ({ date, item: $('rCat').value, shop: $('rShop').value.trim(), src: 'receipt', ...x })));
    TT.showDay(date);
    closeSheet();
    TT.toast(`Saved ${list.length} ${list.length > 1 ? 'entries' : 'entry'}`);
  }
  $('saveLines').addEventListener('click', () => {
    const list = rows.map((r) => ({ note: r.desc.trim(), amount: parseFloat(r.amount) })).filter((x) => x.amount);
    if (list.length) commit(list);
  });
  $('saveTotal').addEventListener('click', () => { if (total != null) commit([{ note: 'Receipt total', amount: total }]); });
})();
