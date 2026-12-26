import assert from 'node:assert/strict';
import { API_URL, createLink, DESKTOP_UA, expectErrorBody, expectStatus, http, registerUser, runScript, step, uniqueSuffix } from './lib.mjs';

/**
 * K3 — nevarne sheme, lastna domena in neveljavne/rezervirane kode (R1, R2).
 * Vse prepovedane zahteve morajo vrniti 400 z enotno obliko napake in ne smejo ustvariti povezave.
 */
await runScript('K3 nevarne sheme in lastna domena', async () => {
  const user = await registerUser('k3');

  step('Registriran testni uporabnik; ustvari veljavno povezavo z lastno kodo');
  const customCode = `k3-${uniqueSuffix()}`.slice(0, 20);
  const valid = await createLink(user.token, {
    targetUrl: 'https://example.com/varen-cilj?od=k3',
    code: customCode,
  });
  expectStatus(valid, 201, 'veljavna povezava');
  assert.equal(valid.data.code, customCode, 'lastna koda naj bo upoštevana');
  assert.equal(valid.data.clickCount, 0);
  assert.equal(valid.data.status, 'ACTIVE');

  step('Prepovedane sheme (javascript:, data:, vbscript:, file:, ftp:) vrnejo 400');
  const dangerousTargets = [
    'javascript:alert(1)',
    'JavaScript:alert(document.cookie)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    'ftp://example.com/datoteka.txt',
  ];
  for (const targetUrl of dangerousTargets) {
    const res = await createLink(user.token, { targetUrl });
    expectErrorBody(res, 400, `zavrnitev cilja ${targetUrl}`);
  }

  step('Povezava na lastno domeno (frontend in API) je zavrnjena z 400 (preprečitev zanke)');
  const frontendBase = (process.env.FRONTEND_URL ?? 'http://localhost:5173').split(',')[0].trim().replace(/\/+$/, '');
  const ownTargets = [
    `${frontendBase}/links`,
    `${frontendBase.replace(/^http/, 'https')}/`,
    `${API_URL}/r/${customCode}`,
  ];
  for (const targetUrl of new Set(ownTargets)) {
    const res = await createLink(user.token, { targetUrl });
    expectErrorBody(res, 400, `zavrnitev lastne domene ${targetUrl}`);
  }

  step('Rezervirana koda, prekratka koda, nedovoljeni znaki in null Polja vrnejo 400');
  const invalidCodes = ['admin', 'ADMIN', 'docs', 'health', 'r', 'ab', 'a'.repeat(21), 'koda_z_podcrtajem', 'koda s presledkom'];
  for (const code of invalidCodes) {
    const res = await createLink(user.token, { targetUrl: 'https://example.com/veljaven-cilj', code });
    expectErrorBody(res, 400, `neveljavna koda "${code}"`);
  }
  const nullCode = await createLink(user.token, { targetUrl: 'https://example.com/veljaven-cilj', code: null });
  expectErrorBody(nullCode, 400, 'code: null mora biti 400 (ne 500)');
  const nullPassword = await createLink(user.token, {
    targetUrl: 'https://example.com/veljaven-cilj',
    password: null,
  });
  expectErrorBody(nullPassword, 400, 'password: null pri ustvarjanju mora biti 400 (ne 500)');

  step('Seznam povezav vsebuje samo veljavno povezavo (zavrnjene zahteve niso ustvarile zapisov)');
  const list = await http('/links?page=1&limit=100', { token: user.token });
  expectStatus(list, 200, 'seznam povezav');
  assert.equal(list.headers.get('x-total-count'), '1', 'X-Total-Count naj bo 1');
  assert.equal(list.data.length, 1, 'samo ena povezava');
  assert.equal(list.data[0].id, valid.data.id);

  step('Preverjanje meje stranjenja: limit=101 vrne 400 (S-11)');
  const badLimit = await http('/links?page=1&limit=101', { token: user.token });
  expectErrorBody(badLimit, 400, 'limit nad 100');

  step('Preverjanje oblike napake 404 za neobstoječo kodo redirecta (API odjemalec)');
  const missing = await http(`/r/ne-obstaja-${uniqueSuffix()}`, {
    headers: { Accept: '*/*', 'User-Agent': DESKTOP_UA },
  });
  expectErrorBody(missing, 404, 'neobstoječa koda');
});
