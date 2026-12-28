// Bundles everything into one HTML file that runs by double-clicking it.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { HOSTS } from './src/balances.js';

const out = await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'esm', write: false, target: 'es2022', charset: 'ascii', legalComments: 'none' });
const script = out.outputFiles[0].text.trim().replace(/<\/script/gi, '<\\/script');
const hash = createHash('sha256').update(script).digest('base64');
// The browser itself blocks any connection to a host that isn't listed here.
const csp = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; connect-src ${[...new Set(HOSTS)].join(' ')}; base-uri 'none'; form-action 'none'`;
writeFileSync('wallet-balance-checker.html', readFileSync('src/page.html', 'utf8').replace('%CSP%', () => csp).replace('%SCRIPT%', () => script));
