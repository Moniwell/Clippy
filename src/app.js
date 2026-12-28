import { decodeFile, parsePhrases } from './parse.js';
import { deriveWallet, exportWatchList, importWatchList } from './derive.js';
import { checkWallet, formatAmount, getPrices } from './balances.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const usd = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
let publicWallets = [], rows = [], prices = null, busy = false;

const value = (h) => prices?.[h.symbol] == null ? null : Number(formatAmount(h.amount, h.decimals)) * prices[h.symbol];
const sum = (hs) => hs.reduce((t, h) => t + (value(h) ?? 0), 0);

function download(name, text, type) {
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function note(text) { $('notes').append(el('li', '', text)); }

function renderResult(card, result) {
  const total = card.querySelector('.amount');
  const { holdings, failed } = result;
  const unpriced = holdings.some((h) => value(h) === null);
  total.textContent = !holdings.length
    ? (failed.length ? 'Not fully checked' : 'Empty')
    : unpriced ? 'See coins below' : usd(sum(holdings));
  card.classList.toggle('empty', !holdings.length && !failed.length);
  if (holdings.length) {
    const table = el('table');
    for (const h of [...holdings].sort((a, b) => (value(b) ?? 0) - (value(a) ?? 0))) {
      const tr = el('tr'), v = value(h), where = el('td', 'where', h.chain);
      where.append(el('span', 'addr', h.address));
      tr.append(where, el('td', 'num', `${formatAmount(h.amount, h.decimals)} ${h.symbol}`), el('td', 'num', v === null ? '–' : usd(v)));
      table.append(tr);
    }
    card.append(table);
  }
  if (failed.length) card.append(el('p', 'warn', `Couldn't check: ${failed.join(', ')}. There may be a balance there. Try again in a minute.`));
}

async function run(wallets) {
  rows = [];
  $('results').hidden = false;
  $('cards').replaceChildren();
  $('actions').hidden = true;
  $('total').textContent = '…';
  const cards = wallets.map((w) => {
    const card = el('section', 'card'), head = el('header');
    head.append(el('h3', '', w.label), el('span', 'amount', 'Waiting'));
    card.append(head);
    $('cards').append(card);
    return card;
  });
  prices = await getPrices().catch(() => null);
  if (!prices) note("Couldn't get dollar prices, so only coin amounts are shown.");
  // One wallet at a time keeps within the free services' rate limits.
  for (const [i, w] of wallets.entries()) {
    $('status').textContent = `Checking ${i + 1} of ${wallets.length}: ${w.label}`;
    cards[i].querySelector('.amount').textContent = 'Checking…';
    const result = await checkWallet(w);
    rows.push({ label: w.label, ...result });
    renderResult(cards[i], result);
  }
  const partial = rows.some((r) => r.failed.length);
  $('total').textContent = prices ? usd(sum(rows.flatMap((r) => r.holdings))) : '–';
  $('status').textContent = `${wallets.length} wallet${wallets.length === 1 ? '' : 's'} checked${partial ? '. Some networks could not be reached, so the total may be too low.' : '.'}`;
  $('actions').hidden = false;
}

async function start(job) {
  if (busy) return;
  busy = true;
  document.body.classList.add('busy');
  $('file').disabled = $('again').disabled = true;
  $('notes').replaceChildren();
  try { await job(); } catch (e) { $('status').textContent = e.message; }
  busy = false;
  document.body.classList.remove('busy');
  $('file').disabled = $('again').disabled = false;
}

const openFile = (file) => start(async () => {
  $('results').hidden = true;
  $('status').textContent = 'Reading file…';
  if (file.size > 1_000_000) throw new Error('That file is too big to be a list of phrases.');
  const text = decodeFile(new Uint8Array(await file.arrayBuffer()));
  let wallets = importWatchList(text);
  if (!wallets) {
    const parsed = parsePhrases(text);
    parsed.problems.forEach(note);
    if (!parsed.wallets.length) throw new Error('No valid recovery phrases found. Use a plain text, CSV or vCard file with one phrase per line. Word and PDF files need to be saved as plain text first.');
    wallets = [];
    for (const [i, w] of parsed.wallets.entries()) {
      $('status').textContent = `Working out addresses on this device (${i + 1} of ${parsed.wallets.length})…`;
      await new Promise((r) => setTimeout(r));
      wallets.push(await deriveWallet(w, Number($('accounts').value)));
    }
  }
  publicWallets = wallets;
  await run(wallets);
});

$('file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f); });
document.addEventListener('dragover', (e) => { e.preventDefault(); $('drop').classList.add('over'); });
document.addEventListener('dragleave', () => $('drop').classList.remove('over'));
document.addEventListener('drop', (e) => { e.preventDefault(); $('drop').classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) openFile(f); });
$('again').addEventListener('click', () => start(() => run(publicWallets)));
$('watch').addEventListener('click', () => download('watch-list.json', exportWatchList(publicWallets), 'application/json'));
$('csv').addEventListener('click', () => {
  // Prefix formula-like labels so a spreadsheet won't execute them.
  const cell = (v) => `"${String(v).replace(/^([=+\-@\t])/, "'$1").replace(/"/g, '""')}"`;
  const lines = [['Wallet', 'Network', 'Coin', 'Amount', 'USD', 'Address', 'Could not check']];
  for (const r of rows) {
    for (const h of r.holdings) lines.push([r.label, h.chain, h.symbol, formatAmount(h.amount, h.decimals), value(h)?.toFixed(2) ?? '', h.address, '']);
    if (!r.holdings.length || r.failed.length) lines.push([r.label, '', '', r.failed.length ? '' : '0', '', '', r.failed.join(' / ')]);
  }
  download('wallet-balances.csv', lines.map((l) => l.map(cell).join(',')).join('\n'), 'text/csv');
});
