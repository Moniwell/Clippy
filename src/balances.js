// Balance lookups. Only public addresses are ever sent. A failed lookup throws
// so that it is shown as "couldn't check" and never as a zero balance.
import { btcAddress, solTokenAccount, BTC_TYPES } from './derive.js';

const usdt = (address, decimals = 6) => ({ symbol: 'USDT', address, decimals });
const usdc = (address, decimals = 6) => ({ symbol: 'USDC', address, decimals });
export const EVM_CHAINS = [
  { name: 'Ethereum', symbol: 'ETH', rpc: ['https://ethereum-rpc.publicnode.com', 'https://eth.llamarpc.com'],
    tokens: [usdt('0xdAC17F958D2ee523a2206206994597C13D831ec7'), usdc('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48')] },
  { name: 'Base', symbol: 'ETH', rpc: ['https://base-rpc.publicnode.com', 'https://mainnet.base.org'],
    tokens: [usdc('0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913')] },
  { name: 'Arbitrum', symbol: 'ETH', rpc: ['https://arbitrum-one-rpc.publicnode.com', 'https://arb1.arbitrum.io/rpc'],
    tokens: [usdt('0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9'), usdc('0xaf88d065e77c8cC2239327C5EDb3A432268e5831')] },
  { name: 'Optimism', symbol: 'ETH', rpc: ['https://optimism-rpc.publicnode.com', 'https://mainnet.optimism.io'],
    tokens: [usdt('0x94b008aA00579c1307B0EF2c499aD98a8ce58e58'), usdc('0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85')] },
  { name: 'Polygon', symbol: 'POL', rpc: ['https://polygon-bor-rpc.publicnode.com', 'https://polygon.drpc.org'],
    tokens: [usdt('0xc2132D05D31c914a87C6611C10748AEb04B58e8F'), usdc('0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359')] },
  { name: 'BNB Chain', symbol: 'BNB', rpc: ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.bnbchain.org'],
    tokens: [usdt('0x55d398326f99059fF775485246999027B3197955', 18), usdc('0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', 18)] },
  { name: 'Avalanche', symbol: 'AVAX', rpc: ['https://avalanche-c-chain-rpc.publicnode.com', 'https://api.avax.network/ext/bc/C/rpc'],
    tokens: [usdt('0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7'), usdc('0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E')] },
];
// The official api.mainnet-beta.solana.com refuses browser pages, so it can't be a fallback.
const SOL_RPC = ['https://solana-rpc.publicnode.com'];
export const SOL_TOKENS = [
  usdc('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'), usdt('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'),
];
const BTC_BATCH = 'https://blockchain.info';
const BTC_ESPLORA = ['https://mempool.space', 'https://blockstream.info'];
const PRICES = 'https://api.coingecko.com';
export const HOSTS = [...EVM_CHAINS.flatMap((c) => c.rpc), ...SOL_RPC, BTC_BATCH, ...BTC_ESPLORA, PRICES]
  .map((u) => new URL(u).origin);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url, body, { tries = 3, timeout = 20000 } = {}) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(url, {
        ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(timeout), credentials: 'omit', referrerPolicy: 'no-referrer',
      });
    } catch (e) {
      // Rate-limited replies often lack CORS headers, which looks like a network error.
      if (attempt >= tries - 1) throw e;
      await sleep(1500 * 2 ** attempt);
      continue;
    }
    if (res.ok) return res.json();
    if ((res.status !== 429 && res.status < 500) || attempt >= tries - 1) throw new Error(`HTTP ${res.status}`);
    await sleep(1000 * 2 ** attempt);
  }
}
async function firstWorking(options, fn) {
  let last;
  for (const o of options) try { return await fn(o); } catch (e) { last = e; }
  throw last;
}
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

async function checkEvm(chain, addresses) {
  const calls = addresses.flatMap((address) => [
    { address, symbol: chain.symbol, decimals: 18, method: 'eth_getBalance', params: [address, 'latest'] },
    ...chain.tokens.map((t) => ({ address, symbol: t.symbol, decimals: t.decimals, method: 'eth_call',
      params: [{ to: t.address, data: '0x70a08231' + address.slice(2).toLowerCase().padStart(64, '0') }, 'latest'] })),
  ]);
  return firstWorking(chain.rpc, async (url) => {
    const holdings = [];
    for (const group of chunk(calls, 10)) {
      const reply = await getJson(url, group.map((c, id) => ({ jsonrpc: '2.0', id, method: c.method, params: c.params })));
      group.forEach((c, id) => {
        const result = Array.isArray(reply) && reply.find((r) => r.id === id)?.result;
        if (!/^0x[0-9a-f]+$/i.test(result || '')) throw new Error('Unexpected reply');
        holdings.push({ chain: chain.name, symbol: c.symbol, address: c.address, amount: BigInt(result), decimals: c.decimals });
      });
    }
    return holdings;
  });
}

async function checkSolana(addresses) {
  const targets = addresses.flatMap((address) => [
    { address, account: address, symbol: 'SOL', decimals: 9 },
    ...SOL_TOKENS.map((t) => ({ address, account: solTokenAccount(address, t.address), symbol: t.symbol, decimals: t.decimals })),
  ]);
  return firstWorking(SOL_RPC, async (url) => {
    const holdings = [];
    for (const group of chunk(targets, 10)) { // the server's per-request maximum
      const reply = await getJson(url, { jsonrpc: '2.0', id: 1, method: 'getMultipleAccounts',
        params: [group.map((t) => t.account), { encoding: 'jsonParsed' }] });
      const values = reply?.result?.value;
      if (values?.length !== group.length) throw new Error('Unexpected reply');
      group.forEach((t, i) => {
        const v = values[i]; // null: the account has never been funded
        const amount = !v ? 0 : t.symbol === 'SOL' ? v.lamports : v.data.parsed.info.tokenAmount.amount;
        holdings.push({ chain: 'Solana', symbol: t.symbol, address: t.address, amount: BigInt(amount), decimals: t.decimals });
      });
    }
    return holdings;
  });
}

// The batch service is quick but stalls when asked for a lot, so after a failure
// use the one-address-at-a-time servers for a while instead of waiting on it.
let batchPausedUntil = 0;
async function btcLookup(addresses) {
  const out = new Map();
  for (const group of chunk(addresses, 100)) {
    try {
      if (Date.now() < batchPausedUntil) throw new Error('Paused');
      const data = await getJson(`${BTC_BATCH}/balance?cors=true&active=${group.join('%7C')}`, null, { tries: 1, timeout: 8000 })
        .catch((e) => { batchPausedUntil = Date.now() + 30000; throw e; });
      for (const a of group) {
        if (!Number.isSafeInteger(data[a]?.final_balance)) throw new Error('Unexpected reply');
        out.set(a, { sats: data[a].final_balance, used: data[a].n_tx > 0 });
      }
    } catch {
      for (const five of chunk(group, 5)) {
        await Promise.all(five.map(async (a) => {
          const d = await firstWorking(BTC_ESPLORA, (u) => getJson(`${u}/api/address/${a}`));
          const net = (s) => s.funded_txo_sum - s.spent_txo_sum;
          out.set(a, { sats: net(d.chain_stats) + net(d.mempool_stats), used: d.chain_stats.tx_count + d.mempool_stats.tx_count > 0 });
        }));
      }
    }
  }
  return out;
}

// Bitcoin wallets use a new address per payment, so keep scanning each branch
// until 20 unused addresses in a row (the standard gap limit). Change addresses
// (branch 1) are only used once coins were received, so skip them until then.
const GAP = 20;
async function checkBitcoin(accounts) {
  const branches = accounts.flatMap((a) => [0, 1].map((change) => ({ ...a, change, next: 0, lastUsed: -1, sats: 0n })));
  for (;;) {
    const active = branches.filter((b) => b.next - b.lastUsed - 1 < GAP
      && (b.change === 0 || branches.some((r) => r.purpose === b.purpose && r.change === 0 && r.lastUsed >= 0)));
    if (!active.length) break;
    const batch = active.flatMap((b) => {
      const n = GAP - (b.next - b.lastUsed - 1);
      return Array.from({ length: n }, () => { const i = b.next++; return { b, i, address: btcAddress(b.xpub, b.purpose, b.change, i) }; });
    });
    const found = await btcLookup(batch.map((x) => x.address));
    for (const { b, i, address } of batch) {
      const r = found.get(address);
      b.sats += BigInt(r.sats);
      if (r.used) b.lastUsed = Math.max(b.lastUsed, i);
    }
  }
  return accounts.map((a) => ({
    chain: 'Bitcoin', symbol: 'BTC', address: BTC_TYPES[a.purpose].name, decimals: 8,
    amount: branches.filter((b) => b.purpose === a.purpose).reduce((s, b) => s + b.sats, 0n),
  }));
}

export async function checkWallet(wallet) {
  const jobs = [
    ['Bitcoin', () => checkBitcoin(wallet.btc)],
    ...EVM_CHAINS.map((c) => [c.name, () => checkEvm(c, wallet.evm)]),
    ['Solana', () => checkSolana(wallet.sol)],
  ];
  const results = await Promise.allSettled(jobs.map(([, run]) => run()));
  return {
    holdings: results.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).filter((h) => h.amount > 0n),
    failed: jobs.filter((_, i) => results[i].status === 'rejected').map(([name]) => name),
  };
}

const COINS = { BTC: 'bitcoin', ETH: 'ethereum', POL: 'polygon-ecosystem-token', BNB: 'binancecoin', AVAX: 'avalanche-2', SOL: 'solana', USDT: 'tether', USDC: 'usd-coin' };
export async function getPrices() {
  const data = await getJson(`${PRICES}/api/v3/simple/price?vs_currencies=usd&ids=${Object.values(COINS).join(',')}`);
  return Object.fromEntries(Object.entries(COINS).map(([s, id]) => [s, data[id]?.usd]));
}
export function formatAmount(amount, decimals) {
  const s = amount.toString().padStart(decimals + 1, '0');
  const frac = s.slice(-decimals).replace(/0+$/, '');
  return s.slice(0, -decimals) + (frac ? '.' + frac : '');
}
