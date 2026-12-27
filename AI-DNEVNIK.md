# AI-DNEVNIK.md (S-29)

Dnevnik primerov, ko je AI predlagal napačno, nevarno ali nepopolno rešitev - kako je bila napaka odkrita, kako je bila popravljena in povezava na commit.

> [!NOTE]
> Pravilo S-29 zahteva **vsaj 5 dokumentiranih primerov** tekom razvoja aplikacije. Spodaj je dokumentiranih 9 primerov iz implementacije zaledja in čelnega dela. Vsi popravki so vključeni v navedene commite.

## Predloga vnosa
### Primer N: `<kratek naslov>`
- **Kontekst:** Katera zgodba / zahteva se je izvajala.
- **Kaj je AI predlagal napačno:** Opis napačnega predloga ali kode.
- **Kako sem napako odkril:** Pregled kode, test, curl/skripta, brskalnik, pregled specifikacije.
- **Kako sem popravil:** Konkretna sprememba ali dodan test.
- **Commit:** `<commit-hash-ali-povezava>`

---

## Zabeleženi primeri

### Primer 1: `JwtAuthGuard` ni mogel razrešiti `UsersRepository` v drugih modulih
- **Kontekst:** S-06/S-07–S-09 — avtentikacija z JWT in zaščita poti `/links` in `/admin` z guardoma `JwtAuthGuard` in `RolesGuard`.
- **Kaj je AI predlagal napačno:** Guarda sta bila v `AuthModule` izvožena, `AuthModule` pa ni izvažal `UsersModule`. Ker NestJS guard iz `@UseGuards(JwtAuthGuard)` v `LinksController` ustvari v kontekstu `LinksModule`, je ob zagonu strežnika javil `Nest can't resolve dependencies of the JwtAuthGuard (JwtService, ?)` (manjkal je `UsersRepository`). Izvoz samega guarda ni dovolj, če njegove odvisnosti niso na voljo modulu, ki ga uporablja.
- **Kako sem napako odkril:** Prvi zagon zgrajenega strežnika (`node dist/main`) po popravku drugih napak — NestJS je ob inicializaciji modulov vrgel napako o nerazrešeni odvisnosti.
- **Kako sem popravil:** `AuthModule` uvozi `UsersModule` in ga doda v `exports` poleg `JwtModule`, `JwtAuthGuard` in `RolesGuard`; `@Global()` nato poskrbi, da so izvozi (vključno z repozitorijem uporabnikov) na voljo vsem modulom. Preverjeno z zagonom strežnika in klici zaščitenih poti (brez/neveljaven JWT → `401`, veljaven → `200`).
- **Commit:** [e55cc4e](https://github.com/pat443/url-shortener-backend/commit/e55cc4ef2efe78b51fe135aecab10b57fd1eec6e) (`src/auth/auth.module.ts`)

### Primer 2: Samostojni skripti (`migration:run`, `seed`) niso prebrali `.env`
- **Kontekst:** S-17/S-20/S-31 — migracije, seed skrbnika in testnega uporabnika ter zagon iz `npm` skript.
- **Kaj je AI predlagal napačno:** Konfiguracija je bila zasnovana na `ConfigModule` znotraj NestJS aplikacije, `src/database/data-source.ts` (ki ga TypeORM CLI in seed skripta uvozita kot samostojen `ts-node` program) pa ni nalagal `.env`. Posledično je bila `DATABASE_URL` prazna (uporabljena privzeta lokalna povezava), `npm run seed` pa je javil `Manjka okoljska spremenljivka ADMIN_EMAIL`, čeprav je bila ta v `.env`.
- **Kako sem napako odkril:** Zagon `npm run migration:run` in `npm run seed` iz ukazne vrstice proti lokalni bazi — povezava ni uporabila naslova iz `.env`, seed pa ni našel spremenljivk.
- **Kako sem popravil:** Dodana odvisnost `dotenv` in `import 'dotenv/config'` na vrh `src/database/data-source.ts` (pred ostalimi uvozi). Migraciji in seed zdaj delujejo iz `.env`, v produkciji pa vrednosti pridejo iz okoljskih spremenljivk gostitelja.
- **Commit:** [e55cc4e](https://github.com/pat443/url-shortener-backend/commit/e55cc4ef2efe78b51fe135aecab10b57fd1eec6e) (`src/database/data-source.ts`, `package.json`)

### Primer 3: `@Type(() => Boolean)` bi tiho sprejel `includeBots=false` kot `true`
- **Kontekst:** O1/S-10 — strog query parameter `includeBots` pri `GET /links/:id/stats` (privzeto `false`, dovoljena le `true`/`false`).
- **Kaj je AI predlagal napačno:** Za pretvorbo query niza v boolean je bil predlagan `@Type(() => Boolean)` oziroma `Boolean(value)`. V JavaScriptu sta `Boolean('false')` in `Boolean('0')` enaka `true`, zato bi API ob `?includeBots=false` tiho vključil bote v statistiko (napačen povzetek), `@IsBoolean()` pa bi takšno pretvorjeno vrednost sprejel; neveljavni vnosi ne bi vrnili `400`.
- **Kako sem napako odkril:** Pregled kode DTO proti S-10 (neveljavni parametri morajo vrniti `400`) in preizkus pretvorbe; nato dodan enotski test.
- **Kako sem popravil:** Uvedena je eksplicitna funkcija `toBooleanFlag`, ki sprejme le `true`/`'true'`/`'1'` in `false`/`'false'`/`'0'`, vse drugo pusti nespremenjeno, da `@IsBoolean()` zavrne s `400`. Dodan je test `src/links/dto/link-dto.spec.ts` (sprejem `true/false/1/0`, zavrnitev `'morda'`), integrirano pa je bilo preverjeno tudi v dodatnih preizkusih (`?includeBots=morda` → `400`).
- **Commit:** [e55cc4e](https://github.com/pat443/url-shortener-backend/commit/e55cc4ef2efe78b51fe135aecab10b57fd1eec6e) (`src/links/dto/stats-query.dto.ts`, `src/links/dto/link-dto.spec.ts`)

### Primer 4: Polje `error` v enotni obliki napake je vsebovalo interno ime enuma (`BAD_REQUEST`)
- **Kontekst:** S-09/S-10 — enotna oblika napake `{ statusCode, error, message: [], path, timestamp }` s standardnimi poimenovanji statusov (`Bad Request`, `Too Many Requests`, ...).
- **Kaj je AI predlagal napačno:** V prvotnem filtru `AllExceptionsFilter` je bilo polje `error` izračunano kot `HttpStatus[statusCode] ?? 'Error'`. Numerični enum `HttpStatus` ima obratno preslikavo, zato ta izraz vrne interno ime ključa (`HttpStatus[400]` → `BAD_REQUEST`, `HttpStatus[429]` → `TOO_MANY_REQUESTS`) in ne berljive fraze; za neznano kodo pa bi vrnil `'Error'`.
- **Kako sem napako odkril:** Pregled odgovora filtra proti zahtevi S-09 in hiter preizkus v Node (`HttpStatus[400]`, `HttpStatus[429]`).
- **Kako sem popravil:** Dodana je metoda `getErrorLabel`, ki ime pretvori v berljivo frazo (`BAD_REQUEST` → `Bad Request`, `TOO_MANY_REQUESTS` → `Too Many Requests`), neznane kode pa označi z `Error`. Če ima odgovor `HttpException` že svoje polje `error`, se ohrani.
- **Commit:** [e55cc4e](https://github.com/pat443/url-shortener-backend/commit/e55cc4ef2efe78b51fe135aecab10b57fd1eec6e) (`src/common/filters/http-exception.filter.ts`)

### Primer 5: `UPDATE ... RETURNING` prek TypeORM ne vrne samo vrstic, ampak `[rows, count]`
- **Kontekst:** R4/K2 — atomično štetje klika s pogojnim `UPDATE ... RETURNING "targetUrl"` v transakciji (`ClicksRepository.consumeClick`), da se ob `maxClicks` ne more zgoditi dvojno štetje.
- **Kaj je AI predlagal napačno:** Klic `manager.query(...)` je bil obravnavan kot pri `SELECT` (rezultat naj bi bilo polje vrstic). TypeORM `PostgresQueryRunner` pa za `UPDATE`/`DELETE` nastavi `result.raw = [raw.rows, raw.rowCount]`. Ob napačnem tipu bi bil `updatedRows` v resnici število vrstic, dostop do `updatedRows[0].targetUrl` pa bi odpovedal.
- **Kako sem napako odkril:** Pregled `node_modules/typeorm/driver/postgres/PostgresQueryRunner.js` med preverjanjem tipov in zagon skripte K2 (20 sočasnih zahtev na povezavo z `maxClicks=1`).
- **Kako sem popravil:** Uveden je tip `UpdateReturningResult = [UpdatedLinkRow[], number]` in destrukturiranje `const [updatedRows] = ...`; `K2` je potrdil natanko en `302`, 19 × `410`, `clickCount = 1` in en zabeležen klik (tudi ponovljeno v dodatnih preizkusih).
- **Commit:** [e55cc4e](https://github.com/pat443/url-shortener-backend/commit/e55cc4ef2efe78b51fe135aecab10b57fd1eec6e) (`src/clicks/clicks.repository.ts`)

### Primer 6: Po zaprtju modala QR koda fokus ni bil vrnjen na gumb, ki ga je odprl
- **Kontekst:** S-16/U1 — dostopnost modala QR kode v čelnem delu (past na fokusu, zapiranje z `Esc`, vračanje fokusa).
- **Kaj je AI predlagal napačno:** `QrModal` je ob odprtju premaknil fokus na gumb »Zapri« in poslušal `Escape`, po zaprtju pa fokusa ni vrnil na sprožilni gumb »QR koda«; fokus je padel na `body`, kar oteži nadaljnjo navigacijo s tipkovnico.
- **Kako sem napako odkril:** Ročni preizkus v brskalniku (orodje `browser`): na `/links` sem odprl QR kodo, pritisnil `Esc` in preveril `document.querySelector('[role=dialog]')` (modal je izginil) ter `document.activeElement` (ni bil več na gumbu »QR koda«).
- **Kako sem popravil:** V `useEffect` ob montaži se shrani prej fokusiran element (`document.activeElement`), ob odstranitvi komponente pa se nanj vrne fokus (`previouslyFocused?.focus()`), medtem ko cleanup odstrani tudi poslušalca dogodka.
- **Commit:** [d38baab](https://github.com/pat443/url-shortener-frontend/commit/d38baab4336ee96908e9415d8a8ed6d4648ce0db) (`frontend/src/components/QrModal.tsx`)

### Primer 7: Manjkajoča pogodba za reševanje neutemeljene prijave in JSON namesto strani U3 v brskalniku
- **Kontekst:** E1/E6/U3/V2 in S-04 — javni obiskovalec mora ob neobstoječi/potekli povezavi videti stran U3, skrbnik pa mora prijavo zlorabe lahko zaključiti tudi brez onemogočitve povezave.
- **Kaj je AI predlagal napačno:** Prvotna dobesedna implementacija E6 je predvidela samo `GET /admin/reports` in `POST /admin/links/:id/disable` (brez odgovora o rešenih prijavah in brez načina za rešitev neutemeljene prijave), pri `GET /r/:code` pa je ob `404`/`410` vedno vrnila JSON napako. Brskalniški obiskovalec tako ni videl prijazne strani U3, skrbnik pa ni mogel zapreti neutemeljene prijave brez onemogočitve povezave.
- **Kako sem napako odkril:** Pregled zahtev E1/E6/U3/V2 pri povezovanju čelnega dela z zaledjem in preizkus odziva `GET /r/:code` z glavo `Accept: text/html` ter pogleda skrbniškega zaslona.
- **Kako sem popravil:** Sprejete so bile arhitekturne odločitve, zapisane v ADR (S-04): **ADR-007** določa idempotentni `POST /admin/links/:id/disable` z odgovorom `{ link, resolvedReports }` (samodejno reši odprte prijave povezave) in nov `POST /admin/reports/:id/resolve` za posamezno prijavo ter razširjena polja seznama prijav; **ADR-008** določa, da brskalniški `Accept: text/html` ob `404`/`410` dobi `302` na `${FRONTEND_URL}/error?status=...&code=...`, API odjemalci pa še naprej JSON `404`/`410`. Implementirano je bilo v zaledju in čelnem delu, pogodba pa je usklajena v Swaggerju (`/docs`), zgodbah in sekvenčnem diagramu.
- **Commit:** [e55cc4e](https://github.com/pat443/url-shortener-backend/commit/e55cc4ef2efe78b51fe135aecab10b57fd1eec6e) (zaledje), [6a1cf82](https://github.com/pat443/url-shortener-backend/commit/6a1cf821f8c87695f7174c1d8d9221e598dd5553) (ADR-007/008 in dokumentacija), [d38baab](https://github.com/pat443/url-shortener-frontend/commit/d38baab4336ee96908e9415d8a8ed6d4648ce0db) (zaslona `/admin` in `/error`)

### Primer 8: Vzporedni zagon dokaznih skript K1–K5 je povzročil lažne `429`
- **Kontekst:** S-32/R5/ADR-004 — dokazne skripte K1–K5 preverjajo tudi omejitve zahtev (60/min/IP za preusmeritve, 5/min/IP za prijavo), ki so trajno shranjene v tabeli `rate_limits`.
- **Kaj je AI predlagal napačno:** Skripte naj bi se zaradi hitrosti izvajale čim bolj vzporedno oziroma brez premora ena za drugo. Ker si K1 deli okno 60 zahtev/minuto na IP s K3/K2/K5/K4, okno prijave 5/minuto pa s K4, so prejšnje skripte porabile števce in K1 je prejel `429` že pred 60. zahtevo, čeprav aplikacija ni bila napačna.
- **Kako sem napako odkril:** Neuspešen zagon `run-all.mjs` ob sočasnem izvajanju (in ponovitev ob dveh hkratnih primerkih); posamezni zagoni in zaporedni zagon z ustreznim premorom so bili uspešni.
- **Kako sem popravil:** `scripts/run-all.mjs` skripte zdaj izvaja strogo zaporedno (K3 → K2 → K5 → K4), nato počaka 61 s (da poteče okno 60 s) in zažene še K1. K1 tako preveri natanko 60 × `302` + 140 × `429`, 20 × `201` + 21. `429` in 5 × `401` + 6. `429`. V README je opozorilo, da se med izvajanjem ne zaganja drugih preizkusov proti istemu strežniku.
- **Commit:** [e55cc4e](https://github.com/pat443/url-shortener-backend/commit/e55cc4ef2efe78b51fe135aecab10b57fd1eec6e) (`scripts/run-all.mjs`, `README.md`)

### Primer 9: Preusmeritve na `/unlock/:code` in `/error` so pri več izvorih v `FRONTEND_URL` kazale na napačen (blokiran) tunel
- **Kontekst:** ADR-002/ADR-008, R7, E1, S-04 — v spletni izvedbi je `FRONTEND_URL` seznam več izvorov (GitHub Pages, prosta domena in trije brezplačni tuneli), zaledje pa je pri preusmeritvah uporabljalo prvi izvor s seznama (`getFrontendUrl()`).
- **Kaj je AI predlagal napačno:** Pomožni `start-online.mjs` je v `FRONTEND_URL` zapisal najprej glavni tunel (`[tunel1, tunel2, tunel3, https://pat443.github.io, ...]`), zato so preusmeritve `GET /r/:code` na `/unlock/:code` in `/error` vedno kazale na glavni tunel. Ko je bil ta v brskalniku blokiran, sta stran za geslo in stran U3 ostali nedosegljivi, čeprav je bil statični čelni del na GitHub Pages dosegljiv; preizkus v Firefoxu je to razkril pri odprtju povezave prek rezervnega tunela. Prvi poskus popravka (izbira izvora po glavi `Host`/`X-Forwarded-Host`) je preusmeril na rezervni tunel, a je ta na brezplačnem nivoju pasovno omejen in nalaganje velikega JS svežnja prek njega ni bilo zanesljivo.
- **Kako sem napako odkril:** Preizkus `verify-firefox.mjs` v Firefoxu 162 (Playwright Gecko): odprtje zaščitene povezave in neobstoječe kode prek rezervnega tunela ob blokiranem glavnem tunelu je obstalo na »Nalaganje aplikacije ...« na naslovu rezervnega tunela.
- **Kako sem popravil:** Sprejet je **ADR-009**: prvi vnos v `FRONTEND_URL` je kanonični izvor čelnega dela za preusmeritve `/unlock/:code` in `/error`; `start-online.mjs` zato zapiše `FRONTEND_URL` v vrstnem redu `[https://pat443.github.io, https://krajsalnik.is-a.dev, ...tuneli]`, vsi izvori pa ostanejo dovoljeni za CORS in preverjanje lastnih domen (R2). Backend koda in pogodba E1 ostaneta nespremenjeni. Po ponovnem zagonu je `verify-firefox.mjs` potrdil 9/9 preizkusov (tudi odklep z geslom in stran 404 prek rezervnega tunela ob blokiranem glavnem), Chrome in Edge pa prav tako.
- **Commit:** [32512c6](https://github.com/pat443/url-shortener-backend/commit/32512c69aafae5dbe9440882b19b425840766e1b) (`docs/adr.md`, `README.md`, `docs/README.md`); nastavitve zagona so v pomožni mapi izven repozitorija (`start-online.mjs`)
