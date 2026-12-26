import assert from 'node:assert/strict';
import { createLink, DESKTOP_UA, expectErrorBody, expectStatus, http, registerUser, runScript, step, uniqueSuffix } from './lib.mjs';

/**
 * K5 — geslo, odklepanje in omejitev napačnih poskusov (E7, R7, ADR-002):
 * - GET /r/:code z geslom vedno preusmeri na /unlock/:code in NE šteje klika;
 * - 5 napačnih poskusov vrne 403, 6. poskus (tudi s pravilnim geslom) vrne 429;
 * - napačna gesla ne porabijo maxClicks;
 * - pravilno geslo šele sproži klik in vrne { targetUrl }.
 */
await runScript('K5 geslo in odklepanje', async () => {
  const user = await registerUser('k5');
  const password = 'skrivno-geslo-A1';
  const frontendBase = (process.env.FRONTEND_URL ?? 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');

  step('Ustvari povezavo A z geslom in maxClicks=2');
  const createdA = await createLink(user.token, {
    targetUrl: 'https://example.com/geslo-a',
    code: `k5a-${uniqueSuffix()}`.slice(0, 20),
    password,
    maxClicks: 2,
  });
  expectStatus(createdA, 201, 'ustvarjanje povezave A');
  const linkA = createdA.data;
  assert.equal(linkA.hasPassword, true, 'hasPassword');
  assert.equal(Object.hasOwn(linkA, 'password'), false, 'geslo se ne vrne');
  assert.equal(Object.hasOwn(linkA, 'passwordHash'), false, 'passwordHash se ne vrne');
  assert.equal(linkA.clickCount, 0);

  step('GET /r/:codeA (brskalnik) vrne 302 na /unlock/:codeA z no-store in ne šteje klika');
  const initial = await http(`/r/${encodeURIComponent(linkA.code)}`, {
    headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': DESKTOP_UA },
  });
  expectStatus(initial, 302, 'prvi obisk zaščitene povezave');
  assert.equal(initial.headers.get('cache-control'), 'no-store');
  const location = new URL(initial.headers.get('location') ?? '', 'http://placeholder.invalid');
  assert.equal(location.pathname, `/unlock/${linkA.code}`, 'Location naj kaže na /unlock/:code');
  assert.notEqual(initial.headers.get('location'), linkA.targetUrl, 'brez gesla ne sme biti preusmeritve na cilj');
  const expectedUnlockUrl = `${frontendBase}/unlock/${linkA.code}`;
  assert.equal(initial.headers.get('location'), expectedUnlockUrl, 'Location naj ustreza FRONTEND_URL/unlock/code');

  const afterVisit = await http(`/links/${linkA.id}`, { token: user.token });
  expectStatus(afterVisit, 200, 'branje povezave A');
  assert.equal(afterVisit.data.clickCount, 0, 'obisk brez gesla ne šteje klika');

  step('5 napačnih poskusov odklepanja vrne 403; klik se ne zabeleži');
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const wrong = await http(`/r/${encodeURIComponent(linkA.code)}/unlock`, {
      method: 'POST',
      body: { password: `napacno-geslo-${attempt}` },
    });
    expectErrorBody(wrong, 403, `${attempt}. napačen poskus`);
  }
  const afterWrong = await http(`/links/${linkA.id}`, { token: user.token });
  expectStatus(afterWrong, 200, 'branje povezave A po napačnih poskusih');
  assert.equal(afterWrong.data.clickCount, 0, 'napačna gesla ne povečajo clickCount');
  assert.equal(afterWrong.data.status, 'ACTIVE', 'povezava A ostane aktivna');

  step('6. poskus (tudi s pravilnim geslom) vrne 429 + Retry-After; klik se ne zabeleži');
  const locked = await http(`/r/${encodeURIComponent(linkA.code)}/unlock`, {
    method: 'POST',
    body: { password },
  });
  expectErrorBody(locked, 429, '6. poskus odklepanja');
  const retryAfter = Number(locked.headers.get('retry-after'));
  assert.ok(Number.isInteger(retryAfter) && retryAfter >= 1 && retryAfter <= 900, 'Retry-After naj bo 1–900 s');
  const afterLocked = await http(`/links/${linkA.id}`, { token: user.token });
  expectStatus(afterLocked, 200, 'branje povezave A po zaklepu');
  assert.equal(afterLocked.data.clickCount, 0, 'maxClicks se ni porabil');

  const statsA = await http(`/links/${linkA.id}/stats?includeBots=true`, { token: user.token });
  expectStatus(statsA, 200, 'statistika povezave A');
  assert.equal(statsA.data.totalClicks, 0, 'statistika A naj ne kaže klikov');
  assert.equal(statsA.data.byDay.length, 0, 'byDay A naj bo prazen');

  step('Ustvari povezavo B z geslom in maxClicks=1; pravilno geslo vrne 200 { targetUrl } in porabi klik');
  const passwordB = 'skrivno-geslo-B2';
  const createdB = await createLink(user.token, {
    targetUrl: 'https://example.com/geslo-b',
    password: passwordB,
    maxClicks: 1,
  });
  expectStatus(createdB, 201, 'ustvarjanje povezave B');
  const linkB = createdB.data;

  const visitB = await http(`/r/${encodeURIComponent(linkB.code)}`, {
    headers: { Accept: '*/*', 'User-Agent': DESKTOP_UA },
  });
  expectStatus(visitB, 302, 'obisk povezave B');
  assert.equal(new URL(visitB.headers.get('location') ?? '', 'http://placeholder.invalid').pathname, `/unlock/${linkB.code}`);
  assert.equal(visitB.headers.get('cache-control'), 'no-store');

  const unlocked = await http(`/r/${encodeURIComponent(linkB.code)}/unlock`, {
    method: 'POST',
    body: { password: passwordB },
  });
  expectStatus(unlocked, 200, 'pravilno geslo');
  assert.deepEqual(unlocked.data, { targetUrl: 'https://example.com/geslo-b' }, 'odgovor naj bo { targetUrl }');

  const afterUnlock = await http(`/links/${linkB.id}`, { token: user.token });
  expectStatus(afterUnlock, 200, 'branje povezave B');
  assert.equal(afterUnlock.data.clickCount, 1, 'uspešno odklepanje šteje natanko en klik');
  assert.equal(afterUnlock.data.status, 'EXHAUSTED', 'maxClicks=1 je izčrpan');

  step('Po uspešnem odklenku je povezava B izčrpana: ponoven unlock in GET /r/:codeB vrneta 410');
  const unlockAgain = await http(`/r/${encodeURIComponent(linkB.code)}/unlock`, {
    method: 'POST',
    body: { password: passwordB },
  });
  expectErrorBody(unlockAgain, 410, 'unlock izčrpane povezave B');
  const redirectAgain = await http(`/r/${encodeURIComponent(linkB.code)}`, {
    headers: { Accept: '*/*', 'User-Agent': DESKTOP_UA },
  });
  expectErrorBody(redirectAgain, 410, 'redirect izčrpane povezave B');

  step('Povezava brez gesla: POST /unlock vrne 400, GET /r/:code pa 302 na cilj');
  const createdC = await createLink(user.token, { targetUrl: 'https://example.com/brez-gesla' });
  expectStatus(createdC, 201, 'ustvarjanje povezave C');
  const linkC = createdC.data;
  assert.equal(linkC.hasPassword, false);
  const unlockWithoutPassword = await http(`/r/${encodeURIComponent(linkC.code)}/unlock`, {
    method: 'POST',
    body: { password: 'kdorkoli' },
  });
  expectErrorBody(unlockWithoutPassword, 400, 'unlock povezave brez gesla');
  const visitC = await http(`/r/${encodeURIComponent(linkC.code)}`, {
    headers: { Accept: '*/*', 'User-Agent': DESKTOP_UA },
  });
  expectStatus(visitC, 302, 'obisk povezave brez gesla');
  assert.equal(visitC.headers.get('location'), 'https://example.com/brez-gesla');
  assert.equal(visitC.headers.get('cache-control'), 'no-store');
});
