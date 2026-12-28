// Finds recovery phrases in a notes / CSV / vCard file. Problems are reported
// by line number only, so a phrase is never echoed back to the screen.
import { validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

export const MAX_WALLETS = 25;
const WORDS = new Set(wordlist);
const LENGTHS = [12, 15, 18, 21, 24];

export function decodeFile(bytes) {
  const enc = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
    : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(enc).decode(bytes);
}

// Longest stretch of consecutive BIP-39 words. Numbering ("1." "2)") is skipped.
function longestRun(text) {
  let best = [], run = [];
  for (const raw of text.toLowerCase().split(/[\s,;|]+/)) {
    const word = raw.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '').replace(/^\d+[.):-]?(?=[a-z])/, '');
    if (!word || /^\d+$/.test(word)) continue;
    if (WORDS.has(word)) {
      run.push(word);
      if (run.length > best.length) best = run;
    } else run = [];
  }
  return best;
}

// vCard: join folded lines, undo escapes, and use the contact name as the label.
function vcardEntries(text) {
  const out = [];
  let start = 0, name = '', fields = [];
  text.split('\n').forEach((line, i) => {
    if (/^BEGIN:VCARD/i.test(line)) { start = i + 1; name = ''; fields = []; return; }
    if (/^[ \t]/.test(line) && fields.length) { fields[fields.length - 1] += line.slice(1); return; }
    if (/^END:VCARD/i.test(line)) {
      for (const f of fields) {
        const m = /^([^:]+):(.*)$/s.exec(f);
        if (m && /^FN\b/i.test(m[1])) name = m[2].trim();
      }
      for (const f of fields) {
        const m = /^([^:]+):(.*)$/s.exec(f);
        if (!m || !/^(?:[\w-]+\.)?(NOTE|X-)/i.test(m[1])) continue;
        let value = m[2];
        if (/QUOTED-PRINTABLE/i.test(m[1])) value = value.replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
        value.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').split('\n')
          .forEach((t) => out.push({ text: t, line: start, label: name }));
      }
      return;
    }
    fields.push(line);
  });
  return out;
}

const cleanLabel = (s) => s.replace(/["'#*]/g, '').replace(/[\s:=,;|–-]+$/, '').trim().slice(0, 60);
const isWordLine = (s) => /^\s*(?:\d+\s*[.):-]?\s*)?[a-z]+\s*$/i.test(s) && longestRun(s).length === 1;

export function parsePhrases(rawText) {
  const text = rawText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const source = /BEGIN:VCARD/i.test(text) ? vcardEntries(text)
    : text.split('\n').map((t, i) => ({ text: t, line: i + 1, label: '' }));

  // Phrases written one word per line become a single entry. A blank line ends one.
  const entries = [];
  let list = null;
  for (const e of source) {
    if (isWordLine(e.text)) {
      if (list) list.text += ' ' + e.text;
      else entries.push((list = { ...e }));
    } else { list = null; entries.push(e); }
  }

  const wallets = [], problems = [], seen = new Set();
  let heading = '';
  for (const e of entries) {
    if (!e.text.trim()) continue;
    // Prefer one cell / "label: phrase" segment, so labels can't blend into the phrase.
    const segments = e.text.split(/[:=|\t,;"]+/);
    let words = [], segment = -1;
    segments.forEach((s, i) => {
      const run = longestRun(s);
      if (run.length > words.length) { words = run; segment = i; }
    });
    if (words.length < 12) {
      const whole = longestRun(e.text);
      if (whole.length > words.length) { words = whole; segment = -1; }
    }
    if (words.length < 9) { heading = cleanLabel(e.text); continue; }

    if (!LENGTHS.includes(words.length)) {
      problems.push(`Line ${e.line}: found ${words.length} phrase words in a row, but a phrase has 12, 15, 18, 21 or 24. If there is a name on the line, put a colon after it.`);
      heading = '';
      continue;
    }
    const phrase = words.join(' ');
    if (!validateMnemonic(phrase, wordlist)) {
      problems.push(`Line ${e.line}: this looks like a recovery phrase but it isn't valid. Check for a wrong or out-of-order word.`);
      heading = '';
      continue;
    }
    if (seen.has(phrase)) { problems.push(`Line ${e.line}: same phrase as an earlier line, skipped.`); heading = ''; continue; }
    seen.add(phrase);
    // Only text from *other* cells can be a label, and never phrase-like text.
    const beside = segment < 0 ? '' : segments.filter((s, i) => i !== segment && longestRun(s).length < 4)
      .map(cleanLabel).find((s) => s && !/^(\d+|seed|phrase|(seed|recovery|secret) phrase|mnemonic|passphrase)$/i.test(s)) || '';
    wallets.push({ label: beside || e.label || heading || `Wallet ${wallets.length + 1}`, phrase });
    heading = '';
  }
  if (wallets.length > MAX_WALLETS) {
    throw new Error(`This file has ${wallets.length} phrases. The limit is ${MAX_WALLETS} per file.`);
  }
  return { wallets, problems };
}
