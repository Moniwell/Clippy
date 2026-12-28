// Recovery phrase -> PUBLIC addresses. Nothing here touches the network, and
// nothing private is returned.
import { mnemonicToSeed } from '@scure/bip39';
import { HDKey } from '@scure/bip32';
import * as btc from '@scure/btc-signer';
import { base58 } from '@scure/base';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { ed25519 } from '@noble/curves/ed25519.js';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { sha256, sha512 } from '@noble/hashes/sha2.js';
import { hmac } from '@noble/hashes/hmac.js';
import { bytesToHex, concatBytes, utf8ToBytes } from '@noble/hashes/utils.js';

export function checksumAddress(hex) {
  const a = hex.toLowerCase().replace(/^0x/, '');
  const h = bytesToHex(keccak_256(utf8ToBytes(a)));
  return '0x' + [...a].map((c, i) => (parseInt(h[i], 16) >= 8 ? c.toUpperCase() : c)).join('');
}

function evmAddress(publicKey) {
  const full = secp256k1.Point.fromBytes(publicKey).toBytes(false);
  return checksumAddress(bytesToHex(keccak_256(full.slice(1)).slice(-20)));
}

// SLIP-0010 ed25519 (hardened only), as used by Solana wallets.
function solAddress(seed, path) {
  let I = hmac(sha512, utf8ToBytes('ed25519 seed'), seed);
  for (const index of path) {
    const i = new Uint8Array(4);
    new DataView(i.buffer).setUint32(0, index + 0x80000000);
    I = hmac(sha512, I.slice(32), concatBytes(Uint8Array.of(0), I.slice(0, 32), i));
  }
  return base58.encode(ed25519.getPublicKey(I.slice(0, 32)));
}

const TOKEN_PROGRAM = base58.decode('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const ATA_PROGRAM = base58.decode('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
export function solTokenAccount(owner, mint) {
  for (let bump = 255; bump >= 0; bump--) {
    const h = sha256(concatBytes(base58.decode(owner), TOKEN_PROGRAM, base58.decode(mint),
      Uint8Array.of(bump), ATA_PROGRAM, utf8ToBytes('ProgramDerivedAddress')));
    try { ed25519.Point.fromBytes(h); } catch { return base58.encode(h); }
  }
  throw new Error('No token account address');
}

export const BTC_TYPES = {
  44: { name: 'Legacy (1…)', make: (pk) => btc.p2pkh(pk).address },
  49: { name: 'SegWit (3…)', make: (pk) => btc.p2sh(btc.p2wpkh(pk)).address },
  84: { name: 'Native SegWit (bc1q…)', make: (pk) => btc.p2wpkh(pk).address },
  86: { name: 'Taproot (bc1p…)', make: (pk) => btc.p2tr(pk.slice(1)).address },
};
export function btcAddress(xpub, purpose, change, index) {
  return BTC_TYPES[purpose].make(HDKey.fromExtendedKey(xpub).deriveChild(change).deriveChild(index).publicKey);
}

export async function deriveWallet({ label, phrase }, accounts) {
  const seed = await mnemonicToSeed(phrase);
  const root = HDKey.fromMasterSeed(seed);
  const evm = new Set(), sol = new Set();
  for (let i = 0; i < accounts; i++) {
    evm.add(evmAddress(root.derive(`m/44'/60'/0'/0/${i}`).publicKey)); // MetaMask, Trust, Rabby…
    evm.add(evmAddress(root.derive(`m/44'/60'/${i}'/0/0`).publicKey)); // Ledger Live
    sol.add(solAddress(seed, [44, 501, i, 0])); // Phantom, Solflare
    sol.add(solAddress(seed, [44, 501, i])); // Trust, Ledger Live
  }
  const btcAccounts = Object.keys(BTC_TYPES).map((p) => ({
    purpose: Number(p), xpub: root.derive(`m/${p}'/0'/0'`).publicExtendedKey,
  }));
  root.wipePrivateData();
  seed.fill(0);
  return { label, evm: [...evm], sol: [...sol], btc: btcAccounts };
}

// A watch list holds public data only, so it can replace the phrase file later.
export const exportWatchList = (wallets) => JSON.stringify({ format: 'wallet-watch-list', version: 1, wallets }, null, 2);
export function importWatchList(text) {
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (data?.format !== 'wallet-watch-list') return null;
  const bad = () => { throw new Error('This watch list is damaged. Make a new one from your phrases.'); };
  if (!Array.isArray(data.wallets)) bad();
  return data.wallets.map((w) => {
    try {
      if (!w.evm.every((a) => /^0x[0-9a-fA-F]{40}$/.test(a))) bad();
      if (!w.sol.every((a) => base58.decode(a).length === 32)) bad();
      for (const b of w.btc) if (HDKey.fromExtendedKey(b.xpub).privateKey || !BTC_TYPES[b.purpose]) bad();
      return { label: String(w.label).slice(0, 60), evm: w.evm, sol: w.sol, btc: w.btc.map(({ purpose, xpub }) => ({ purpose, xpub })) };
    } catch { return bad(); }
  });
}
