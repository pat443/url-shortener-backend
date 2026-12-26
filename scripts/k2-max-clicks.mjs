import assert from 'node:assert/strict';
import { createLink, DESKTOP_UA, expectErrorBody, expectStatus, http, registerUser, runScript, step } from './lib.mjs';

/**
 * K2 — atomičnost maxClicks pod sočasnostjo (R4, NFR-03):
 * 20 hkratnih zahtev na povezavo z maxClicks=1 => natanko ena 302 in 19 × 410.
 */
await runScript('K2 atomičnost maxClicks', async () => {
  const user = await registerUser('k2');

  step('Ustvari povezavo z maxClicks=1');
  const created = await createLink(user.token, {
    targetUrl: 'https://example.com/atomicni-cilj',
    maxClicks: 1,
  });
  expectStatus(created, 201, 'ustvarjanje povezave');
  const link = created.data;
  assert.equal(link.maxClicks, 1);
  assert.equal(link.clickCount, 0);
  assert.equal(link.status, 'ACTIVE');

  step('Sproži 20 vzporednih zahtev GET /r/:code (isti IP, 20 < 60/min)');
  const requests = Array.from({ length: 20 }, () =>
    http(`/r/${encodeURIComponent(link.code)}`, {
      headers: { Accept: '*/*', 'User-Agent': DESKTOP_UA, Referer: 'https://vir.example.com/clanek' },
    }),
  );
  const responses = await Promise.all(requests);

  const redirects = responses.filter((res) => res.status === 302);
  const gone = responses.filter((res) => res.status === 410);
  const other = responses.filter((res) => res.status !== 302 && res.status !== 410);

  assert.equal(
    other.length,
    0,
    `nepričakovani statusi: ${other.map((res) => `${res.status} ${String(res.text).slice(0, 120)}`).join(' | ')}`,
  );
  assert.equal(redirects.length, 1, `pričakovana natanko ena 302, dobljenih ${redirects.length}`);
  assert.equal(gone.length, 19, `pričakovanih 19 × 410, dobljenih ${gone.length}`);

  const winner = redirects[0];
  assert.equal(winner.headers.get('location'), link.targetUrl, '302 Location naj bo ciljni URL');
  assert.equal(winner.headers.get('cache-control'), 'no-store', '302 mora imeti Cache-Control: no-store');
  for (const res of gone) {
    expectErrorBody(res, 410, 'izčrpana povezava');
  }

  step('Shranjena vrednost clickCount je natanko 1, status pa EXHAUSTED');
  const after = await http(`/links/${link.id}`, { token: user.token });
  expectStatus(after, 200, 'branje povezave');
  assert.equal(after.data.clickCount, 1, 'clickCount naj bo 1');
  assert.equal(after.data.status, 'EXHAUSTED', 'status naj bo EXHAUSTED');

  step('Statistika šteje natanko en klik (DESKTOP, vir vir.example.com)');
  const stats = await http(`/links/${link.id}/stats`, { token: user.token });
  expectStatus(stats, 200, 'statistika');
  assert.equal(stats.data.totalClicks, 1, 'totalClicks');
  assert.equal(stats.data.uniqueVisitors, 1, 'uniqueVisitors');
  assert.equal(stats.data.botClicks, 0, 'botClicks');
  const deviceMap = Object.fromEntries(stats.data.byDevice.map((item) => [item.device, item.clicks]));
  assert.deepEqual(deviceMap, { MOBILE: 0, DESKTOP: 1, BOT: 0 }, 'byDevice naj vsebuje vse tri naprave');
  assert.equal(stats.data.byDay.length, 1, 'byDay naj ima en dan');
  assert.match(stats.data.byDay[0].date, /^\d{4}-\d{2}-\d{2}$/, 'byDay.date naj bo YYYY-MM-DD');
  assert.equal(stats.data.byDay[0].clicks, 1);
  assert.deepEqual(stats.data.byReferrer, [{ host: 'vir.example.com', clicks: 1 }], 'byReferrer');

  step('Dodatna zahteva po izčrpanju vrne 410 brez povečanja clickCount');
  const extra = await http(`/r/${encodeURIComponent(link.code)}`, {
    headers: { Accept: '*/*', 'User-Agent': DESKTOP_UA },
  });
  expectErrorBody(extra, 410, 'dodatni klik po izčrpanju');
  const still = await http(`/links/${link.id}`, { token: user.token });
  expectStatus(still, 200, 'branje povezave po dodatni zahtevi');
  assert.equal(still.data.clickCount, 1, 'clickCount se ne sme povečati');
});
