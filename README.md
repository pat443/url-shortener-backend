# Krajšalnik povezav — Zaledje (NestJS)

Zaledje študentskega projekta **Krajšalnik povezav** (NestJS, TypeORM, PostgreSQL).
REST API omogoča registracijo in prijavo uporabnikov, krajšanje povezav z izbirnimi omejitvami (geslo, potek, največje število klikov), javne preusmeritve `302` z `Cache-Control: no-store`, statistiko klikov, prijavo zlorab ter skrbniško obravnavo prijav.

- **Repozitorij čelnega dela:** https://github.com/pat443/url-shortener-frontend
- **Produkcijski naslov aplikacije:** *(bo dodan po prvem deployu na Vercel, S-17)*
- **Produkcijski naslov API-ja / Swagger:** *(bo dodan po prvem deployu na Render, `/docs`)*
- **Načrt in dokumentacija:** glej [`docs/README.md`](./docs/README.md)
- **AI dnevnik:** glej [`AI-DNEVNIK.md`](./AI-DNEVNIK.md)

## Tehnološki sklad (S-05)

- **Ogrodje:** NestJS 11 (TypeScript, `strict: true`, brez `any`)
- **Baza in ORM:** PostgreSQL + TypeORM (`synchronize: false`, samo migracije)
- **Avtentikacija:** JWT (`@nestjs/jwt`, brez passporta) + `bcryptjs` (12 rund)
- **Validacija:** `class-validator` + `class-transformer` (`whitelist`, `forbidNonWhitelisted`, `transform`)
- **Dokumentacija API:** Swagger / OpenAPI na `/docs`
- **Varnost:** `helmet`, CORS samo za domene iz `FRONTEND_URL`, `trust proxy`, omejitve zahtev v PostgreSQL (`rate_limits`)
- **Konfiguracija:** `.env` (lokalno) oziroma okoljske spremenljivke (produkcija)

## Lokalni zagon od nič

**Pogoji:** Node.js 22+ (CI uporablja Node 22), npm in dosegljiv PostgreSQL 16+ (lokalni strežnik ali Neon). Baza mora obstajati in uporabnik mora imeti pravico do ustvarjanja tabel.

1. Pripravi okoljske spremenljivke (`.env` ni v git repozitoriju):

   ```powershell
   Copy-Item .env.example .env
   ```

   Nato v `.env` nastavi vsaj `DATABASE_URL` in po potrebi gesla/skrivnosti (glej tabelo spodaj). Če uporabljaš gostovano bazo (Neon), nastavi še `DATABASE_SSL=true`.

2. Namesti pakete:

   ```bash
   npm install
   ```

3. Zaženi migracije (`synchronize` je vedno `false`, shema se ustvari izključno z migracijami):

   ```bash
   npm run migration:run
   ```

   Ustvari tabele `users`, `links`, `clicks`, `abuse_reports` in `rate_limits` (migraciji `1700000000000-InitUsers.ts` in `1700000000001-CoreDomain.ts`).

4. Zaženi seed skripto (ustvari oziroma posodobi skrbnika in po želji testnega uporabnika):

   ```bash
   npm run seed
   ```

5. Zaženi strežnik:

   ```bash
   npm run start:dev
   ```

   Za produkcijski zagon: `npm run build` in nato `npm run start:prod` (`node dist/main`).

6. Preveri delovanje:

   - Zdravje API in baze: `GET http://localhost:3000/health` → `{ "status": "ok", "database": "up", "timestamp": "..." }`
   - Swagger dokumentacija: `http://localhost:3000/docs`

### Okoljske spremenljivke

| Spremenljivka | Obvezna | Primer / opis |
|---|---|---|
| `PORT` | ne | `3000` — vrata strežnika. |
| `NODE_ENV` | ne | `development` / `production`. |
| `DATABASE_URL` | **da** | `postgresql://uporabnik:geslo@gost:5432/baza` (lokalno ali Neon). |
| `DATABASE_SSL` | ne | `true` za gostovano bazo (Neon), sicer `false`. |
| `FRONTEND_URL` | priporočeno | `http://localhost:5173`; dovoljene domene za CORS in osnova za preusmeritve na `/unlock/:code` in `/error`. Več domen lahko ločiš z vejico; **prva domena** je kanonični izvor za preusmeritve (ADR-009), zato naj bo prva statični čelni del, tuneli pa za njo. Privzeto `http://localhost:5173`. |
| `API_PUBLIC_URL` | priporočeno | Javni naslov API-ja (npr. `http://localhost:3000`); uporablja se za prepoznavo lastne domene pri preverjanju ciljnega URL-ja (R2). |
| `APP_PUBLIC_URL` | ne | Dodatna lastna domenska osnova (npr. produkcijska domena čelnega dela), če se razlikuje od `FRONTEND_URL`. |
| `TRUST_PROXY` | ne | Število posrednikov za Express `trust proxy` (privzeto `1`; na Renderju `1`). |
| `JWT_SECRET` | **da** | Dolga naključna skrivnost za podpisovanje JWT (veljavnost žetona 7 dni). |
| `HMAC_SECRET` | **da** | Skrivnost za dnevno soljenje `visitorHash` (R6); IP se nikoli ne shrani. |
| `JOB_SECRET` | **da** | Skrivnost v glavi `X-Job-Secret` za `POST /internal/jobs/*` (S-18). |
| `ADMIN_EMAIL` | **da** (seed) | E-pošta skrbnika, ki ga ustvari/posodobi `npm run seed`. |
| `ADMIN_PASSWORD` | **da** (seed) | Geslo skrbnika (8–72 znakov); v produkciji uporabi lastno močno geslo. |
| `TEST_USER_EMAIL` | ne | E-pošta testnega uporabnika z vlogo `USER` za seed (S-31). |
| `TEST_USER_PASSWORD` | ne | Geslo testnega uporabnika (8–72 znakov); če `TEST_USER_*` nista nastavljena, testni USER ni ustvarjen. |

> Skrivnosti (`JWT_SECRET`, `HMAC_SECRET`, `JOB_SECRET`, `DATABASE_URL`, gesla) se nikoli ne commitajo. V repozitoriju je le `.env.example` s placeholders vrednostmi.

## Testni uporabniki (S-31)

Seed skripta (`npm run seed`) je idempotentna (uporabnike ustvari ali posodobi po e-pošti):

- **Skrbnik (`ADMIN`):** e-pošta `ADMIN_EMAIL`, geslo `ADMIN_PASSWORD`. Ob kopiranju `.env.example` v `.env` sta to lokalno `admin@example.com` / `zamenjaj-geslo-admina`. Za produkcijo nastavi lastni skrivni gesli v okoljskih spremenljivkah; skrbniško geslo se predavatelju sporoči ločeno in ni v repozitoriju.
- **Navaden uporabnik (`USER`):** e-pošta `TEST_USER_EMAIL`, geslo `TEST_USER_PASSWORD`. Ob kopiranju `.env.example` v `.env` sta to lokalno `test@example.com` / `zamenjaj-geslo-testnega-uporabnika`. Uporabnik se ustvari le, če sta nastavljeni obe spremenljivki.

Dodatne navadne uporabnike lahko ustvariš tudi prek `POST /auth/register` (vloga je vedno najnižja `USER`). Vsi podatki so izmišljeni; aplikacija je študentski projekt.

## Migracije in shema

- `synchronize` je vedno `false` — spremembe sheme gredo izključno skozi migracije (`S-20`).
- Nove migracije ustvariš z:

  ```bash
  npm run typeorm -- migration:create src/database/migrations/ImeMigracije
  ```

- Razveljavitev zadnje migracije: `npm run migration:revert`.
- Entitete: `User`, `Link`, `Click`, `AbuseReport`, `RateLimit` (`src/database/data-source.ts`).
- ER diagram: [`docs/diagrams/er.md`](./docs/diagrams/er.md).

## Testi in preverjanja

```bash
npm run lint     # tsc --noEmit (strogi TypeScript, brez any)
npm test         # Jest enotski testi (6 zbirk, 32 testov)
npm run build    # nest build
```

Enotski testi pokrivajo pravila povezav (`link-rules.spec.ts`), validacijo DTO povezav in statistike (`dto/link-dto.spec.ts`), razvrščanje naprav in referrerjev (`user-agent.spec.ts`), dnevno soljenje in `visitorHash` (`visitor-hash.spec.ts`), storitev preusmeritve in odklepa (`redirect.service.spec.ts`) ter `/health` (`health.service.spec.ts`).

### Dokazne skripte K1–K5 (S-32)

Skripte v mapi [`scripts/`](./scripts) preverijo ključne kriterije sprejemanja proti delujočemu API-ju in bazi. Zahtevajo delujoč strežnik (`npm run start:dev` ali produkcijski zagon) z izvedenimi migracijami in seedom. Skripte preberejo `backend/.env` (če obstaja), sicer uporabijo okoljske spremenljivke; uporabljajo `API_URL` (privzeto `http://127.0.0.1:3000`), `FRONTEND_URL`, `ADMIN_EMAIL` in `ADMIN_PASSWORD` (za K4).

**En ukaz za vse skripte (K3 → K2 → K5 → K4 → 61 s premora → K1):**

```bash
npm run test:acceptance
```

`scripts/run-all.mjs` najprej preveri `GET /health` (API + baza), nato zažene vse skripte po vrstnem redu. Ker si preusmeritve delijo okno **60 zahtev/minuto na IP** (R5) in si prijava deli okno **5 poskusov/minuto na IP** (S-22), `run-all.mjs` po K2/K4 počaka 61 s, preden zažene K1 (K1 pričakuje natanko 60 × `302` in nato 140 × `429`). Celoten zagon traja približno 1,5 minute.

| Skripta | Kaj dokazuje |
|---|---|
| `scripts/k1-rate-limit.mjs` | R5/S-22: 200 zaporednih `GET /r/:code` z istega IP → prvih 60 × `302` (`Cache-Control: no-store`), nato 140 × `429` + `Retry-After`; 20 × `POST /links` → `201`, 21. → `429`; 5 napačnih prijav → `401`, 6. → `429`. |
| `scripts/k2-max-clicks.mjs` | R4 (atomičnost): povezava z `maxClicks=1` in 20 sočasnih zahtev `GET /r/:code` → natanko ena `302`, 19 × `410`, `clickCount = 1`, status `EXHAUSTED`; statistika šteje natanko 1 klik. |
| `scripts/k3-dangerous-target.mjs` | R1/R2: zavrnitev shem `javascript:`, `data:`, `vbscript:`, `file:`, `ftp:` ter lastne domene (frontend/API), rezervirane/neveljavne kode, `null` polj → `400` v enotni obliki napake; `limit=101` → `400`; neobstoječa koda → JSON `404`. |
| `scripts/k4-admin-disable.mjs` | E5/E6/V2 (ADR-007): navaden uporabnik dobi `403` na `/admin/*`; javna prijava zlorabe → `201`; skrbnik (`ADMIN`) vidi prijavo z `linkCode`, `linkTargetUrl`, `linkDisabledAt`; `POST /admin/links/:id/disable` → `200 { link, resolvedReports }`, povezava takoj vrača `410`, prijava je `RESOLVED`; ponovni klic je idempotenten. |
| `scripts/k5-password-unlock.mjs` | E7/R7/K5: povezava z geslom na `GET /r/:code` vrne `302` na `${FRONTEND_URL}/unlock/:code` brez štetja klika; 5 napačnih poskusov → `403` brez porabe `maxClicks`, 6. poskus → `429` + `Retry-After`; pravilno geslo → `200 { targetUrl }` in šele takrat klik; po izčrpanju `410`; povezava brez gesla na `POST /unlock` → `400`. |

Posamezno skripto lahko zaženeš tudi neposredno, npr. `node scripts/k2-max-clicks.mjs`. Ker so števci omejitev trajni (tabela `rate_limits`, ADR-004), po nedavnih poskusih z istega IP-ja počakaj vsaj 60 s ali uporabi `npm run test:acceptance`, ki poskrbi za vrstni red in premor. Skripte ustvarijo edinstvene testne uporabnike prek registracije (ne prek prijave), zato ne porabijo okna prijave; edino K4 se prijavi kot skrbnik, K1 pa preizkusi okno prijave.

Ročni preizkus opravila čiščenja:

```bash
curl -X POST http://localhost:3000/internal/jobs/cleanup -H "X-Job-Secret: <JOB_SECRET>"
# brez ali z napačno glavo -> 401; s pravilno -> 200 { deletedExpiredRateLimits, ranAt }
```

## Pregled API-ja

Interaktivna dokumentacija z vsemi shemami, primeri in statusi je na `/docs` (Swagger). Pregled poti:

| Metoda in pot | Dostop | Opis |
|---|---|---|
| `GET /health` | javno | Preveri strežnik in povezavo z bazo (`SELECT 1`). |
| `POST /auth/register` | javno | Registracija (`201` `{ accessToken, user }`; vloga vedno `USER`; zaseden e-naslov `409`). |
| `POST /auth/login` | javno | Prijava (`200` `{ accessToken, user }`; največ 5 poskusov/min/IP → `429` + `Retry-After`). |
| `GET /links?page=&limit=` | JWT | Seznam lastnih povezav (privzeto `page=1`, `limit=20`, največ `100`), glava `X-Total-Count`. |
| `POST /links` | JWT | Ustvari povezavo (naključna 7-znakovna base62 koda ali lastna koda 4–20 znakov `[A-Za-z0-9-]`; največ 20/h/uporabnik). |
| `GET /links/:id` | JWT (lastnik) | Podrobnosti lastne povezave; tuja/neobstoječa → `404`. |
| `PATCH /links/:id` | JWT (lastnik) | Uredi `targetUrl`, `password`, `expiresAt`, `maxClicks`; izpuščeno ostane nespremenjeno, `null` počisti omejitev; `code` ni spremenljiv. |
| `DELETE /links/:id` | JWT (lastnik) | Izbriše povezavo (`204`). |
| `GET /links/:id/stats?from=&to=&includeBots=` | JWT (lastnik) | Statistika: `totalClicks`, `uniqueVisitors`, `botClicks`, `byDay` (Europe/Ljubljana), `byDevice` (vedno `MOBILE`, `DESKTOP`, `BOT`), `byReferrer`; boti so privzeto izključeni iz povzetka (ADR-003). |
| `GET /r/:code` | javno | `302` na cilj z `Cache-Control: no-store` (nikoli `301`); povezava z geslom → `302` na `${FRONTEND_URL}/unlock/:code` brez štetja klika; neaktivna → `410`; neobstoječa → `404`; za brskalniški `Accept: text/html` se `404`/`410` preusmerita na `${FRONTEND_URL}/error` (ADR-008) — uporabi se prvi izvor iz `FRONTEND_URL` kot kanonični čelni del (ADR-009); omejitev 60/min/IP. |
| `POST /r/:code/unlock` | javno | `{ password }` → `200 { targetUrl }` in šele takrat klik; napačno geslo `403`, 6. poskus v 15 min `429` + `Retry-After`; povezava brez gesla `400`. |
| `POST /r/:code/report` | javno | Prijava zlorabe `{ reason }` (5–1000 znakov) → `201 { id, status: "OPEN", createdAt }`. |
| `GET /admin/reports?page=&limit=&status=` | JWT (`ADMIN`) | Seznam prijav zlorab z `linkCode`, `linkTargetUrl`, `linkDisabledAt`; glava `X-Total-Count`. |
| `POST /admin/reports/:id/resolve` | JWT (`ADMIN`) | Označi prijavo kot `RESOLVED` brez onemogočitve povezave (idempotentno; ADR-007). |
| `POST /admin/links/:id/disable` | JWT (`ADMIN`) | Onemogoči povezavo (idempotentno), samodejno reši njene odprte prijave; `200 { link, resolvedReports }`. |
| `POST /internal/jobs/cleanup` | `X-Job-Secret` | Idempotentno izbriše pretečene zapise iz `rate_limits`; `200 { deletedExpiredRateLimits, ranAt }`. |

Skupna oblika napak (S-10): `{ "statusCode": 400, "error": "Bad Request", "message": ["..."], "path": "/links", "timestamp": "2026-..." }`. Statusni kodi: `400`, `401`, `403`, `404`, `409`, `410` (ADR-001), `429` (+ `Retry-After`), `500` (vedno hrošč, brez razkritja notranjih podrobnosti). Časi so v bazi `TIMESTAMPTZ`, v API-ju ISO 8601 UTC, v čelnem delu prikazani v `Europe/Ljubljana`.

## Produkcija in deploy

- **Gostovanje:** čelni del na Vercelu, zaledje na Renderju (Web Service), baza na Neonu (ADR-006). Konfiguracija Render Blueprinta je v [`render.yaml`](./render.yaml):
  - `buildCommand`: `npm ci && npm run build`
  - `startCommand`: `npm run migration:run && npm run seed && npm run start:prod`
  - `healthCheckPath`: `/health`
  - okoljske spremenljivke: `DATABASE_URL`, `DATABASE_SSL=true`, `TRUST_PROXY=1`, `FRONTEND_URL`, `API_PUBLIC_URL`, `JWT_SECRET`, `HMAC_SECRET`, `JOB_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (in po želji `TEST_USER_EMAIL`/`TEST_USER_PASSWORD`) — skrivnosti se vnesejo v nadzorni plošči (niso v git repozitoriju).
- **CORS:** dovoljene so samo domene iz `FRONTEND_URL` (več domen ločenih z vejico); izpostavljeni glavi sta `X-Total-Count` in `Retry-After`.
- **Zdravje in nadzor:** zunanji nadzor (npr. UptimeRobot) kliče `GET /health` vsakih 5 minut; Render uporablja isti naslov za health check.
- **Časovna opravila:** [`.github/workflows/cleanup.yml`](./.github/workflows/cleanup.yml) vsako uro pokliče `POST /internal/jobs/cleanup` z glavo `X-Job-Secret`. V nastavitvah GitHub repozitorija nastavi spremenljivko `API_URL` (javni naslov zaledja) in skrivnost `JOB_SECRET`.
- **CI:** [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) ob pushu/PR na `main` izvede `npm ci`, `npm run lint`, `npm test` in `npm run build`.
- **Brezplačni nivoji in kvote:** glej ADR-006 v [`docs/adr.md`](./docs/adr.md).

## Dokumentacija

- [`docs/README.md`](./docs/README.md) — kazalo načrta (zgodbe, NFR, ADR-001…ADR-009, C4, ER, sekvenčni diagrami, wireframi)
- [`docs/adr.md`](./docs/adr.md) — arhitekturne odločitve (vključno z ADR-003 boti, ADR-004 omejitve v PostgreSQL, ADR-007 skrbniška pogodba, ADR-008 U3 za brskalnike, ADR-009 kanonični izvor čelnega dela pri preusmeritvah)
- [`AI-DNEVNIK.md`](./AI-DNEVNIK.md) — primeri, ko je AI predlagal napačno rešitev, in kako je bila popravljena
