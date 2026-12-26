import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const envFile = resolve(here, '..', '.env');

// Dokazne skripte uporabljajo iste okoljske spremenljivke kot strežnik (.env ali procesno okolje).
if (existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envFile);
  } catch {
    // Neveljaven .env ni usoden; uporabimo spremenljivke, ki so že v okolju.
  }
}

export const API_URL = (process.env.API_URL ?? 'http://127.0.0.1:3000').replace(/\/+$/, '');
export const DEFAULT_USER_PASSWORD = 'testno-geslo-123';
export const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

/** Skupni HTTP pomočnik z eksplicitnim ročnim sledenjem preusmeritev (302 ne sledimo). */
export async function http(path, options = {}) {
  const { method = 'GET', token, body, headers = {}, redirect = 'manual' } = options;
  const finalHeaders = { ...headers };
  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect,
    });
  } catch (error) {
    throw new Error(
      `API ni dosegljiv na ${API_URL}${path}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const text = await response.text();
  let data = null;
  if (text.length > 0) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { status: response.status, headers: response.headers, data, text };
}

let stepCounter = 0;

export function step(message) {
  stepCounter += 1;
  console.log(`  ${String(stepCounter).padStart(2, '0')}. ${message}`);
}

export function expectStatus(res, expected, label) {
  assert.equal(
    res.status,
    expected,
    `${label}: pričakovan HTTP ${expected}, dobil ${res.status} (${String(res.text).slice(0, 300)})`,
  );
}

export function expectErrorBody(res, statusCode, label) {
  assert.equal(
    res.status,
    statusCode,
    `${label}: pričakovan HTTP ${statusCode}, dobil ${res.status} (${String(res.text).slice(0, 300)})`,
  );
  assert.ok(res.data !== null && typeof res.data === 'object', `${label}: telo napake mora biti JSON objekt`);
  assert.equal(res.data.statusCode, statusCode, `${label}: statusCode v telesu napake`);
  assert.equal(typeof res.data.error, 'string', `${label}: error v telesu napake`);
  assert.ok(
    Array.isArray(res.data.message) && res.data.message.length > 0,
    `${label}: message mora biti neprazen seznam`,
  );
  assert.equal(typeof res.data.path, 'string', `${label}: path v telesu napake`);
  assert.ok(!Number.isNaN(Date.parse(res.data.timestamp)), `${label}: timestamp mora biti ISO 8601`);
}

export function uniqueSuffix() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export async function registerUser(prefix) {
  const email = `${prefix}-${uniqueSuffix()}@example.com`;
  const res = await http('/auth/register', {
    method: 'POST',
    body: { email, password: DEFAULT_USER_PASSWORD },
  });
  expectStatus(res, 201, `registracija ${email}`);
  assert.equal(typeof res.data.accessToken, 'string', 'registracija: accessToken');
  assert.ok(res.data.accessToken.length > 0, 'registracija: accessToken ni prazen');
  assert.equal(res.data.user.email, email, 'registracija: email');
  assert.equal(res.data.user.role, 'USER', 'registracija: najnižja vloga USER');
  return { email, password: DEFAULT_USER_PASSWORD, token: res.data.accessToken, user: res.data.user };
}

export async function createLink(token, payload) {
  return http('/links', { method: 'POST', token, body: payload });
}

export async function runScript(name, main) {
  console.log(`\n[${name}] zagon proti ${API_URL}`);
  try {
    await main();
    console.log(`[${name}] USPEŠNO — vsi koraki so prestali preverjanje.`);
  } catch (error) {
    console.error(`[${name}] NEUSPEŠNO — ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
