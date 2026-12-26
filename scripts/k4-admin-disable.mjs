import assert from 'node:assert/strict';
import { createLink, DESKTOP_UA, expectErrorBody, expectStatus, http, registerUser, runScript, step } from './lib.mjs';

/**
 * K4 — prijava zlorabe in onemogočitev povezave s strani skrbnika (E5, E6, V2, ADR-007):
 * - navaden uporabnik ne more brati prijav niti onemogočiti povezave (403);
 * - prijava zlorabe ustvari OPEN prijavo, vidno v GET /admin/reports;
 * - POST /admin/links/:id/disable takoj povzroči 410, je idempotenten in samodejno reši odprte prijave.
 */
await runScript('K4 skrbnik onemogoči povezavo', async () => {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new Error(
      'Manjkata ADMIN_EMAIL in ADMIN_PASSWORD. Nastavite ju v backend/.env (isti vrednosti kot ob zagonu seed skripte).',
    );
  }

  const user = await registerUser('k4');

  step('Uporabnik ustvari povezavo; začetni obisk vrne 302 na cilj');
  const created = await createLink(user.token, { targetUrl: 'https://example.com/zloraba' });
  expectStatus(created, 201, 'ustvarjanje povezave');
  const link = created.data;

  step('Navaden uporabnik: GET /admin/reports in POST /admin/links/:id/disable vrneta 403');
  const forbiddenList = await http('/admin/reports', { token: user.token });
  expectErrorBody(forbiddenList, 403, 'neadmin bere prijave');
  const forbiddenDisable = await http(`/admin/links/${link.id}/disable`, {
    method: 'POST',
    token: user.token,
    body: {},
  });
  expectErrorBody(forbiddenDisable, 403, 'neadmin onemogoči povezavo');

  const activeVisit = await http(`/r/${encodeURIComponent(link.code)}`, {
    headers: { Accept: '*/*', 'User-Agent': DESKTOP_UA },
  });
  expectStatus(activeVisit, 302, 'obisk pred onemogočitvijo');
  assert.equal(activeVisit.headers.get('location'), 'https://example.com/zloraba');
  assert.equal(activeVisit.headers.get('cache-control'), 'no-store');

  step('Javna prijava zlorabe POST /r/:code/report vrne 201 { id, status: OPEN, createdAt }');
  const reportReason = 'Povezava vodi na lažno prijavno stran.';
  const reported = await http(`/r/${encodeURIComponent(link.code)}/report`, {
    method: 'POST',
    body: { reason: reportReason },
  });
  expectStatus(reported, 201, 'prijava zlorabe');
  assert.equal(typeof reported.data.id, 'string');
  assert.equal(reported.data.status, 'OPEN');
  assert.ok(!Number.isNaN(Date.parse(reported.data.createdAt)));
  const reportId = reported.data.id;

  const tooShort = await http(`/r/${encodeURIComponent(link.code)}/report`, {
    method: 'POST',
    body: { reason: 'abc' },
  });
  expectErrorBody(tooShort, 400, 'prekratek razlog prijave');

  step('Skrbnik se prijavi (ADMIN_EMAIL/ADMIN_PASSWORD) in prejme JWT z vlogo ADMIN');
  const login = await http('/auth/login', {
    method: 'POST',
    body: { email: adminEmail, password: adminPassword },
  });
  expectStatus(login, 200, 'prijava skrbnika');
  assert.equal(login.data.user.role, 'ADMIN');
  const adminToken = login.data.accessToken;

  step('GET /admin/reports prikaže odprto prijavo skupaj s kodo, ciljem in stanjem povezave');
  const list = await http('/admin/reports?page=1&limit=20&status=OPEN', { token: adminToken });
  expectStatus(list, 200, 'seznam prijav');
  const total = Number(list.headers.get('x-total-count'));
  assert.ok(Number.isInteger(total) && total >= 1, 'X-Total-Count naj bo >= 1');
  const listed = list.data.find((item) => item.id === reportId);
  assert.ok(listed, 'prijava naj bo na seznamu');
  assert.equal(listed.linkId, link.id);
  assert.equal(listed.linkCode, link.code);
  assert.equal(listed.linkTargetUrl, 'https://example.com/zloraba');
  assert.equal(listed.linkDisabledAt, null);
  assert.equal(listed.reason, reportReason);
  assert.equal(listed.status, 'OPEN');

  step('POST /admin/links/:id/disable vrne 200, nastavi disabledAt in samodejno reši 1 odprto prijavo');
  const disabled = await http(`/admin/links/${link.id}/disable`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  expectStatus(disabled, 200, 'onemogočitev povezave');
  assert.equal(disabled.data.link.id, link.id);
  assert.equal(disabled.data.link.status, 'DISABLED');
  assert.equal(typeof disabled.data.link.disabledAt, 'string');
  assert.ok(!Number.isNaN(Date.parse(disabled.data.link.disabledAt)));
  assert.equal(disabled.data.resolvedReports, 1, 'rešena naj bo natanko ena odprta prijava');
  const firstDisabledAt = disabled.data.link.disabledAt;

  step('Naslednji obisk povezave takoj vrne 410 Gone (brez predpomnjenja)');
  const gone = await http(`/r/${encodeURIComponent(link.code)}`, {
    headers: { Accept: '*/*', 'User-Agent': DESKTOP_UA },
  });
  expectErrorBody(gone, 410, 'obisk onemogočene povezave');

  step('Prijava je zdaj RESOLVED in ima linkDisabledAt; med OPEN je ni več');
  const resolvedList = await http('/admin/reports?page=1&limit=100&status=RESOLVED', { token: adminToken });
  expectStatus(resolvedList, 200, 'seznam rešenih prijav');
  const resolved = resolvedList.data.find((item) => item.id === reportId);
  assert.ok(resolved, 'prijava naj bo med rešenimi');
  assert.equal(resolved.status, 'RESOLVED');
  assert.equal(typeof resolved.linkDisabledAt, 'string');
  const openList = await http('/admin/reports?page=1&limit=100&status=OPEN', { token: adminToken });
  expectStatus(openList, 200, 'seznam odprtih prijav');
  assert.equal(openList.data.some((item) => item.id === reportId), false, 'prijave ne sme biti več med odprtimi');

  step('Onemogočitev je idempotentna: ponovni klic ohrani disabledAt in ne reši dodatnih prijav');
  const disableAgain = await http(`/admin/links/${link.id}/disable`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  expectStatus(disableAgain, 200, 'ponovna onemogočitev');
  assert.equal(disableAgain.data.link.disabledAt, firstDisabledAt, 'disabledAt naj ostane nespremenjen');
  assert.equal(disableAgain.data.resolvedReports, 0, 'druga onemogočitev ne reši novih prijav');

  step('Lastnik še vedno vidi povezavo s statusom DISABLED (zapis ni izbrisan)');
  const ownerView = await http(`/links/${link.id}`, { token: user.token });
  expectStatus(ownerView, 200, 'lastnikov pogled');
  assert.equal(ownerView.data.status, 'DISABLED');
  assert.equal(ownerView.data.disabledAt, firstDisabledAt);

  step('Neobstoječa povezava/prijava pri skrbniških dejanjih vrne 404');
  const missingLink = await http('/admin/links/11111111-1111-4111-8111-111111111111/disable', {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  expectErrorBody(missingLink, 404, 'onemogočitev neobstoječe povezave');
  const missingReport = await http('/admin/reports/11111111-1111-4111-8111-111111111111/resolve', {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  expectErrorBody(missingReport, 404, 'reševanje neobstoječe prijave');
});
