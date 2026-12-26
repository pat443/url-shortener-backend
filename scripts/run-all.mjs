import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_URL, http } from './lib.mjs';

/**
 * S-32: en ukaz (`npm run test:acceptance`) izvede vse dokazne skripte K1–K5 po vrstnem redu.
 * Vrstni red upošteva deljeno okno omejitve preusmeritev (60/min/IP):
 * najprej K3, K2, K5 in K4, nato 61 s premora in nazadnje K1 s 60 × 302 + 140 × 429.
 * K1 na koncu porabi še okno prijave (5/min/IP), zato je vedno zadnja.
 */
const here = dirname(fileURLToPath(import.meta.url));
const waitMs = 61_000;
const scripts = [
  'k3-dangerous-target.mjs',
  'k2-max-clicks.mjs',
  'k5-password-unlock.mjs',
  'k4-admin-disable.mjs',
];

async function checkHealth() {
  try {
    const res = await http('/health');
    return res.status === 200 && res.data !== null && res.data.status === 'ok';
  } catch {
    return false;
  }
}

console.log(`[run-all] Preverjam dosegljivost API-ja in baze: ${API_URL}/health`);
if (!(await checkHealth())) {
  console.error(
    `[run-all] NEUSPEŠNO — GET ${API_URL}/health ni vrnil 200 { status: "ok" }. Preverite, ali strežnik teče in je baza dosegljiva.`,
  );
  process.exit(1);
}
console.log('[run-all] API in baza sta dosegljiva.');

const failures = [];

function runScript(file) {
  const result = spawnSync(process.execPath, [resolve(here, file)], {
    stdio: 'inherit',
    env: process.env,
  });
  if (result.status !== 0) {
    failures.push(file);
  }
}

for (const script of scripts) {
  runScript(script);
}

console.log(
  `\n[run-all] Čakanje ${waitMs / 1000} s, da se sprosti okno omejitve preusmeritev (60/min/IP) pred K1 ...`,
);
await new Promise((resolvePromise) => setTimeout(resolvePromise, waitMs));

runScript('k1-rate-limit.mjs');

if (failures.length > 0) {
  console.error(`\n[run-all] NEUSPEŠNO — neuspešne skripte: ${failures.join(', ')}`);
  process.exit(1);
}
console.log('\n[run-all] USPEŠNO — vse dokazne skripte K1–K5 so prestale preverjanje.');
