import assert from 'node:assert/strict';
import { createLink, DESKTOP_UA, expectErrorBody, expectStatus, http, registerUser, runScript, step, uniqueSuffix } from './lib.mjs';

/**
 * K1 — omejevanje hitrosti (R5, S-22, O2):
 * - GET /r/:code: največ 60 zahtev/minuto na IP => 60 × 302, nato 140 × 429 + Retry-After;
 * - POST /links: največ 20 ustvarjenih povezav/uro na uporabnika => 21. vrne 429 + Retry-After;
 * - POST /auth/login: največ 5 poskusov/minuto na IP => 6. vrne 429 + Retry-After.
 * Skripta naj teče na svežem 60-sekundnem oknu (run-all.mjs pred njo počaka 61 s).
 */
await runScript('K1 omejevanje hitrosti', async () => {
  step('Registriraj uporabnika in ustvari veljavno povezavo za preskus preusmeritev');
  const redirectUser = await registerUser('k1r');
  const created = await createLink(redirectUser.token, {
    targetUrl: 'https://example.com/omejitev-60',
  });
  expectStatus(created, 201, 'ustvarjanje povezave');
  const link = created.data;

  step('200 zaporednih zahtev GET /r/:code z istega IP: prvih 60 → 302, preostalih 140 → 429 + Retry-After');
  const responses = [];
  for (let index = 0; index < 200; index += 1) {
    responses.push(
      await http(`/r/${encodeURIComponent(link.code)}`, {
        headers: { Accept: '*/*', 'User-Agent': DESKTOP_UA },
      }),
    );
  }

  const redirects = responses.slice(0, 60);
  const limited = responses.slice(60);
  const unexpectedRedirects = redirects.filter(
    (res) =>
      res.status !== 302 ||
      res.headers.get('location') !== 'https://example.com/omejitev-60' ||
      res.headers.get('cache-control') !== 'no-store',
  );
  assert.equal(
    unexpectedRedirects.length,
    0,
    `prvih 60 zahtev naj bo 302 z Location in no-store; nepričakovano: ${unexpectedRedirects
      .slice(0, 3)
      .map((res) => `${res.status} ${res.headers.get('location')} ${String(res.text).slice(0, 100)}`)
      .join(' | ')}`,
  );
  const unexpectedLimited = limited.filter((res) => res.status !== 429);
  assert.equal(
    unexpectedLimited.length,
    0,
    `po 60 zahtevah naj bo vseh 140 odgovorov 429; nepričakovano: ${unexpectedLimited
      .slice(0, 3)
      .map((res) => `${res.status} ${String(res.text).slice(0, 100)}`)
      .join(' | ')}`,
  );
  for (const res of limited) {
    const retryAfter = Number(res.headers.get('retry-after'));
    assert.ok(
      Number.isInteger(retryAfter) && retryAfter >= 1 && retryAfter <= 60,
      `Retry-After naj bo celo število 1–60, dobljeno ${res.headers.get('retry-after')}`,
    );
  }
  expectErrorBody(limited[0], 429, '61. zahteva');
  assert.equal(limited[0].data.error, 'Too Many Requests');

  step('Ustvarjanje povezav: nov uporabnik; prvih 20 → 201, 21. → 429 + Retry-After (20/h/uporabnik)');
  const createUser = await registerUser('k1c');
  const createdIds = [];
  for (let index = 1; index <= 20; index += 1) {
    const res = await createLink(createUser.token, {
      targetUrl: `https://example.com/ustvari-${index}`,
    });
    expectStatus(res, 201, `${index}. ustvarjanje povezave`);
    createdIds.push(res.data.id);
  }
  const twentyFirst = await createLink(createUser.token, {
    targetUrl: 'https://example.com/ustvari-21',
  });
  expectErrorBody(twentyFirst, 429, '21. ustvarjanje povezave');
  const createRetryAfter = Number(twentyFirst.headers.get('retry-after'));
  assert.ok(
    Number.isInteger(createRetryAfter) && createRetryAfter >= 1 && createRetryAfter <= 3600,
    `Retry-After pri ustvarjanju naj bo 1–3600 s, dobljeno ${twentyFirst.headers.get('retry-after')}`,
  );

  const list = await http('/links?page=1&limit=100', { token: createUser.token });
  expectStatus(list, 200, 'seznam ustvarjenih povezav');
  assert.equal(list.headers.get('x-total-count'), '20', 'X-Total-Count naj bo 20');
  assert.equal(list.data.length, 20, '21. povezava se ne sme ustvariti');
  assert.deepEqual(
    list.data.map((item) => item.id).sort(),
    [...createdIds].sort(),
    'ustvarjenih naj bo natanko prvih 20 povezav',
  );

  step('Prijava: 5 napačnih poskusov → 401, 6. poskus → 429 + Retry-After (5/min/IP)');
  const loginEmail = `k1-login-${uniqueSuffix()}@example.com`;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const res = await http('/auth/login', {
      method: 'POST',
      body: { email: loginEmail, password: 'napacno-geslo-123' },
    });
    expectErrorBody(res, 401, `${attempt}. neuspešna prijava`);
  }
  const sixthLogin = await http('/auth/login', {
    method: 'POST',
    body: { email: loginEmail, password: 'napacno-geslo-123' },
  });
  expectErrorBody(sixthLogin, 429, '6. poskus prijave');
  const loginRetryAfter = Number(sixthLogin.headers.get('retry-after'));
  assert.ok(
    Number.isInteger(loginRetryAfter) && loginRetryAfter >= 1 && loginRetryAfter <= 60,
    `Retry-After pri prijavi naj bo 1–60 s, dobljeno ${sixthLogin.headers.get('retry-after')}`,
  );
  console.log(
    '  Opomba: okno prijave za ta IP je zdaj porabljeno do 60 s; za novo prijavo počakajte ali uporabite run-all.mjs.',
  );
});
