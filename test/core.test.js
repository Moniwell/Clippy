import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePhrases, decodeFile } from '../src/parse.js';
import { deriveWallet, btcAddress, checksumAddress, solTokenAccount, exportWatchList, importWatchList } from '../src/derive.js';
import { checkWallet, EVM_CHAINS, formatAmount } from '../src/balances.js';

// Published test phrases. Never real wallets.
const A = 'abandon '.repeat(11) + 'about';
const B = 'legal winner thank year wave sausage worth useful legal winner thank yellow';
const C = 'letter advice cage absurd amount doctor acoustic avoid letter advice cage above';
const pairs = (t) => parsePhrases(t).wallets.map((w) => [w.label, w.phrase]);

test('notes: labels, headings, numbering, one word per line', () => {
  assert.deepEqual(pairs(`Main: ${A}\n\nSavings\n${B}\n\nOld phone\n${C.split(' ').map((w, i) => `${i + 1}. ${w}`).join('\n')}`),
    [['Main', A], ['Savings', B], ['Old phone', C]]);
  assert.deepEqual(pairs(C.split(' ').map((w, i) => `${i + 1}. ${w}`).join(' ')), [['Wallet 1', C]]);
  assert.deepEqual(pairs(`${A.toUpperCase()}\r\n${B}`), [['Wallet 1', A], ['Wallet 2', B]]);
});
test('csv: phrase in one cell or a word per cell', () => {
  assert.deepEqual(pairs(`name,phrase\nCold,"${A}"\n${B},Hot`), [['Cold', A], ['Hot', B]]);
  assert.deepEqual(pairs(B.split(' ').join(',')), [['Wallet 1', B]]);
});
test('vcard: folded and escaped note', () => {
  assert.deepEqual(pairs(`BEGIN:VCARD\r\nVERSION:3.0\r\nNOTE:Seed\\n${B.slice(0, 30)}\r\n ${B.slice(30)}\r\nFN:My Ledger\r\nEND:VCARD`), [['My Ledger', B]]);
});
test('bad phrases are reported without echoing them; duplicates skipped; limit', () => {
  const r = parsePhrases(`x: ${'abandon '.repeat(12)}\ny: ${B} zoo\nz: ${A}\nz2: ${A}`);
  assert.equal(r.wallets.length, 1);
  assert.equal(r.problems.length, 3);
  assert.doesNotMatch(r.problems.join(), /abandon|legal/);
});
test('UTF-16 notes', () => assert.equal(decodeFile(new Uint8Array([0xff, 0xfe, 0x68, 0, 0x69, 0])), 'hi'));

test('addresses match published vectors', async () => {
  const w = await deriveWallet({ label: 'a', phrase: A }, 2);
  assert.equal(w.evm[0], '0x9858EfFD232B4033E47d90003D41EC34EcaEda94');
  assert.equal(w.sol[0], 'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk');
  const x = Object.fromEntries(w.btc.map((b) => [b.purpose, b.xpub]));
  assert.equal(btcAddress(x[44], 44, 0, 0), '1LqBGSKuX5yYUonjxT5qGfpUsXKYYWeabA');
  assert.equal(btcAddress(x[49], 49, 0, 0), '37VucYSaXLCAsxYyAPfbSi9eh4iEcbShgf');
  assert.equal(btcAddress(x[84], 84, 0, 0), 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu');
  assert.equal(btcAddress(x[84], 84, 1, 0), 'bc1q8c6fshw2dlwun7ekn9qwf37cu2rn755upcp6el');
  assert.equal(btcAddress(x[86], 86, 0, 0), 'bc1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqkedrcr');
  const saved = exportWatchList([w]);
  assert.doesNotMatch(saved, /abandon|xprv/);
  assert.deepEqual(importWatchList(saved), [w]);
});
test('token contracts have valid checksums', () => {
  for (const c of EVM_CHAINS) for (const t of c.tokens) assert.equal(checksumAddress(t.address), t.address);
});
test('solana token accounts are 32-byte addresses', () =>
  assert.match(solTokenAccount('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'), /^[1-9A-HJ-NP-Za-km-z]{32,44}$/));
test('amounts keep full precision', () => {
  assert.equal(formatAmount(1n, 18), '0.000000000000000001');
  assert.equal(formatAmount(1500000n, 6), '1.5');
});

test('balances: BTC past the first gap, failures surfaced, no phrase sent', async (t) => {
  const w = await deriveWallet({ label: 'a', phrase: A }, 1);
  const x = w.btc.find((b) => b.purpose === 84).xpub;
  const at15 = btcAddress(x, 84, 0, 15), at30 = btcAddress(x, 84, 0, 30), change = btcAddress(x, 84, 1, 2);
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (url, o) => {
    sent.push(url + (o.body || ''));
    const body = o.body && JSON.parse(o.body);
    if (url.includes('blockchain.info')) {
      const list = decodeURIComponent(url.split('active=')[1]).split('|');
      return Response.json(Object.fromEntries(list.map((a) => [a, { final_balance: a === at30 ? 5000 : a === change ? 700 : 0, n_tx: [at15, at30, change].includes(a) ? 1 : 0 }])));
    }
    if (url.includes('polygon')) return new Response('', { status: 403 });
    if (url.includes('ethereum-rpc')) return Response.json({ error: 'down' }); // falls back to the second server
    if (Array.isArray(body)) return Response.json(body.map((c) => ({ id: c.id, result: c.method === 'eth_getBalance' && url.includes('llama') ? '0xde0b6b3a7640000' : '0x0' })).reverse());
    return Response.json({ result: { value: body.params[0].map((_, i) => i === 0 ? { lamports: 2e9 } : i === 1 ? { data: { parsed: { info: { tokenAmount: { amount: '7000000' } } } } } : null) } });
  });
  const r = await checkWallet(w);
  assert.deepEqual(r.failed, ['Polygon']);
  assert.deepEqual(r.holdings.map((h) => [h.chain, h.symbol, h.amount]),
    [['Bitcoin', 'BTC', 5700n], ['Ethereum', 'ETH', 10n ** 18n], ['Solana', 'SOL', 2000000000n], ['Solana', 'USDC', 7000000n]]);
  assert.doesNotMatch(sent.join(), /abandon|xpub/);
});
