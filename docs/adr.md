# Arhitekturne odločitve (ADR) — Krajšalnik povezav

---

## ADR-001: Uporaba HTTP statusa `410 Gone` za potekle, izčrpane in onemogočene povezave (S-04, E1)
- **Status:** Sprejeto
- **Kontekst:** Splošno pravilo S-09 našteva statuse `400, 401, 403, 404, 409, 429`. Specifikacija naloge v E1, U3, K2 in K4 pa izrecno zahteva `410` za povezave, ki so potekle (`expiresAt`), dosegle `maxClicks` ali jih je admin onemogočil (`disabledAt`).
- **Odločitev:** Javna pot `GET /r/:code` (in `POST /r/:code/unlock` ter `POST /r/:code/report`) za neaktivne, a obstoječe povezave vrača status `410 Gone` z enotnim formatom napake (S-10). Status `404` ostane rezerviran za neobstoječe kode (ali dostop do tujih virov po S-09).
- **Posledice:** Čelni del (zaslon U3) jasno loči med »povezava ne obstaja« (`404`) in »povezava ni več aktivna« (`410`). Kriterija K2 in K4 sta neposredno izpolnjena.

---

## ADR-002: Ravnanje `GET /r/:code` pri povezavi z geslom (S-03, R7, E7, K5)
- **Status:** Sprejeto
- **Kontekst:** Pravilo R7 pravi: *»Povezava z geslom na GET /r/:code vodi na stran za vnos gesla.«* Kriterij K5 pa pravi: *»Brez gesla ni preusmeritve. 6. napačen poskus: 429. maxClicks se ne porabi z napačnimi gesli.«* Ker sta zaledje (NestJS) in čelni del (React SPA) ločena repozitorija na različnih domenah, je potrebno uskladiti brskalniški obisk `GET /r/:code`.
- **Odločitev:**
  - Ko obiskovalec obišče `GET /r/:code` za povezavo, ki ima nastavljen `passwordHash` (in ni potekla, izčrpana ali onemogočena — sicer najprej vrne `410`), zaledje vrne `302` z `Cache-Control: no-store` na **`${FRONTEND_URL}/unlock/${code}`** (stran za vnos gesla na čelnem delu), **nikoli** na `targetUrl`.
  - Klik se ob tem **ne** zabeleži in `clickCount` se **ne** poveča.
  - Obrazec na strani `/unlock/:code` pošlje `POST /r/:code/unlock` s telesom `{ password }`. Ob pravilnem geslu strežnik atomično poveča `clickCount` (R4), zabeleži klik (R6) in vrne `{ targetUrl }`, na katerega brskalnik nato preusmeri uporabnika. Ob napačnem geslu vrne `403`, ob več kot 5 napačnih poskusih v 15 min na `(linkId, IP)` pa `429` z `Retry-After`.
- **Posledice:** Deluje brezhibno tako za končnega uporabnika v brskalniku (R7) kot za samodejne teste (K5: brez gesla ni preusmeritve na ciljni URL in `maxClicks` se ne porabi).

---

## ADR-003: Obravnava botov in predogledov povezav v statistiki (O1)
- **Status:** Sprejeto
- **Kontekst:** Odločitev O1 zahteva opredelitev, ali se kliki botov in predogledov povezav v klepetih (npr. Slackbot, Discordbot, WhatsApp, TelegramBot, Twitterbot, curl/headless crawlerji) štejejo v statistiko. Podatkovni model T2 že ima vrednost `device = BOT`.
- **Odločitev:**
  - Pri `GET /r/:code` (ko povezava ni zaščitena z geslom) se naprava razvrsti v `BOT`, `MOBILE` ali `DESKTOP` na podlagi `User-Agent`.
  - Za bote in predoglede klepetov se zapis v `clicks` **shrani z `device = BOT`**, da lastnik vidi dejanski promet po napravah (T2, E4).
  - Boti in predogledi (`BOT`) se pri `GET /r/:code` glede pravil R4 obravnavajo enako kot drugi obiski: preusmeritev poveča `clickCount` in se zabeleži v `clicks` (tudi zato, da lastnik vidi dejanski promet). Za statistiko (O1) pa **`GET /links/:id/stats` privzeto prikaže človeške klike (`MOBILE + DESKTOP`)**, ločeno številko `botClicks` in stikalo »Vključi bote« na zaslonu U2 (query parameter `?includeBots=true|false`, privzeto `false` za povzetek, `byDay` in `byReferrer`); razčlenitev po napravah `byDevice` je vedno prikazana za vse tri naprave in vse klike.
- **Posledice:** Lastnik dobi čisto statistiko resničnih obiskov brez popačenja zaradi predogledov v klepetih, hkrati pa ima poln vpogled v promet botov prek T2.

---

## ADR-004: Hramba števcev za omejevanje zahtev v PostgreSQL (O2, S-18)
- **Status:** Sprejeto
- **Kontekst:** Odločitev O2 sprašuje, ali hraniti števce omejitev zahtev (R5: 60/min/IP za preusmeritve, 20/h/uporabnik za ustvarjanje, R7: 5/15 min za napačna gesla, S-22: 5/min/IP za prijavo) v pomnilniku ali v bazi ter kaj se zgodi ob ponovnem zagonu. Na brezplačnem nivoju Renderja ni vključenega brezplačnega trajnega Redisa, poleg tega se instanca lahko ponovno zažene ali uspava.
- **Odločitev:** Števci omejitev zahtev se hranijo v namenski tabeli `rate_limits` v **PostgreSQL** z atomičnim `INSERT ... ON CONFLICT (key) DO UPDATE ...` za fiksno/drseče časovno okno.
- **Zakaj ne v pomnilniku:** Ob ponovnem zagonu ali menjavi vsebnika na Renderju bi se števci v pomnilniku ponastavili, napadalec pa bi z več instancami ali po ponovnem zagonu obšel omejitve (O2).
- **Čiščenje starih zapisov (S-18):** Pretekle zapise v `rate_limits` čisti idempotentno opravilo `POST /internal/jobs/cleanup` (z glavo `X-Job-Secret`), ki ga lahko sproži GitHub Actions schedule.
- **Posledice:** Omejitve preživijo vsak ponovni zagon in deploy (S-20), brez dodatne infrastrukture ali stroška Redisa.

---

## ADR-005: Dnevna rotacija soli za `visitorHash` (R6)
- **Status:** Sprejeto
- **Kontekst:** Pravilo R6 določa: *»IP se ne shrani. `visitorHash = HMAC(IP + user agent)` s soljo, ki se menja dnevno.«*
- **Odločitev:** Dnevna sol se izračuna deterministično iz glavne skrivnosti okolja `HMAC_SECRET` in trenutnega UTC datuma (`YYYY-MM-DD`): `dailySalt = HMAC-SHA256(HMAC_SECRET, "salt:" + YYYY-MM-DD)`, nato pa `visitorHash = HMAC-SHA256(dailySalt, ip + "|" + userAgent)`.
- **Posledice:** Ni potrebe po dodatni tabeli ali zunanji sinhronizaciji rotacije soli ob polnoči, noben IP se nikoli ne shrani v bazo ali loge, hkrati pa se unikatni obiskovalci zanesljivo štejejo znotraj istega dneva in se jih ne da korelirati med dnevi.

---

## ADR-006: Produkcijsko okolje — Neon + Render + Vercel (S-17, S-19, S-20, S-35)
- **Status:** Sprejeto
- **Kontekst:** Potrebujemo zanesljivo, cenovno brezplačno (študentsko) produkcijsko okolje z zunanjim PostgreSQL, samodejnim deployem ob `push` na `main`, HTTPS in podporo za SPA globoke povezave.
- **Odločitev:**
  - **Podatkovna baza:** **Neon** (brezplačni PostgreSQL zunaj aplikacijskega strežnika, TLS povezava).
  - **Zaledje (NestJS):** **Render** (Web Service, brezplačni nivo, samodejni deploy ob `push` na `main`, zaledje za reverznim proxyjem -> `trust proxy = 1`).
  - **Čelni del (React + Vite):** **Vercel** (brezplačni nivo, samodejni deploy ob `push` na `main`, `vercel.json` rewrite za SPA poti, da osvežitev ne vrne `404`).
  - **Nadzor in časovna opravila:** UptimeRobot za `GET /health` (S-23) in GitHub Actions cron za `POST /internal/jobs/cleanup` (S-18).
- **Kaj se zgodi ob poteku brezplačne kvote (S-35):**
  - Render Free Web Service se po 15 minutah neaktivnosti uspava (prvi hladni zagon traja ~30–50 s); ob preseženih 750 urah/mesec se ustavi do novega meseca.
  - Neon Free ima omejeno shrambo (0,5 GB) in računske ure; ob presežku se poizvedbe začasno zavrnejo, dokler se kvota ne obnovi ali ne nadgradi paket, podatki pa ostanejo shranjeni.
  - Vercel Hobby ima omejitev pasovne širine/zgradb na mesec; ob presežku je možna začasna zaustavitev streženja ali nadgradnja na Pro.

---

## ADR-007: Skrbniška pogodba za prijave zlorab — odgovor onemogočitve in `POST /admin/reports/:id/resolve` (E6, V2, S-04)
- **Status:** Sprejeto
- **Kontekst:** E6 določa `GET /admin/reports` in `POST /admin/links/:id/disable`, ne določa pa natančne oblike odgovora onemogočitve niti kako skrbnik zaključi prijavo, ki se izkaže za neutemeljeno (brez onemogočitve povezave). Zaslon V2 (`/admin`) potrebuje oboje, S-04 pa dovoljuje spremembe pogodb le z zapisom ADR.
- **Odločitev:**
  - `POST /admin/links/:id/disable` (samo `ADMIN`) je **idempotenten**: prvi klic nastavi `disabledAt`, ponovni klici pa ohranijo prvotni `disabledAt`. Odgovor je `200` z `{ link: LinkResponseDto, resolvedReports: number }`; vse odprte prijave (`OPEN`) te povezave se ob onemogočitvi samodejno označijo kot `RESOLVED`, `resolvedReports` pa pove, koliko jih je bilo rešenih. Če povezava ne obstaja, vrne `404`.
  - Dodan je `POST /admin/reports/:id/resolve` (samo `ADMIN`, `200` z `{ id, status: "RESOLVED", updatedAt }`), ki označi posamezno prijavo kot rešeno brez onemogočitve povezave. Klic je idempotenten, neobstoječa prijava pa vrne `404`.
  - `GET /admin/reports` vrne stran seznama (`?page=&limit=&status=OPEN|RESOLVED`, glava `X-Total-Count`); vsak element poleg polj T3 (`id`, `linkId`, `reason`, `status`, `createdAt`, `updatedAt`) vsebuje še `linkCode`, `linkTargetUrl` in `linkDisabledAt` (join na `links`), da lahko skrbnik presodi brez dodatnega klica.
  - `POST /r/:code/report` ostane nespremenjen: `201` z `{ id, status: "OPEN", createdAt }`; neobstoječa koda vrne `404`, prekratek/predolg razlog `400`.
- **Posledice:** Skrbnik lahko reši tako neutemeljene kot utemeljene prijave; onemogočitev takoj povzroči `410` (K4), pogodba pa je v celoti dokumentirana v Swaggerju (`/docs`) in usklajena s čelnim delom.

---

## ADR-008: Prijazen zaslon U3 ob `404`/`410` za brskalniško navigacijo (`Accept: text/html`) (E1, U3, S-04)
- **Status:** Sprejeto
- **Kontekst:** E1 zahteva `404` za neobstoječo in `410` za neaktivno povezavo, U3 pa za javne obiskovalce zahteva prijazno stran z napako. Čelni del (React SPA) teče na ločeni domeni (`FRONTEND_URL`) in zaledje ne streže React strani. Če bi zaledje ob brskalniškem obisku `GET /r/:code` vrnilo golo JSON napako, obiskovalec prijazne strani U3 ne bi videl.
- **Odločitev:**
  - Ob `GET /r/:code`, kjer glava `Accept` vsebuje `text/html` (brskalniška navigacija), zaledje ob neobstoječi kodi odgovori `302` na `${FRONTEND_URL}/error?status=404&code=...`, ob neaktivni povezavi (potekla, izčrpana, onemogočena) pa `302` na `${FRONTEND_URL}/error?status=410&code=...`. Oba odgovora imata `Cache-Control: no-store` in se nikoli ne predpomnita.
  - API odjemalci (skripte, `fetch`/`curl` z `Accept: */*`) prejmejo nespremenjeni `404`/`410` v enotni JSON obliki napake (S-10), zato pogodba E1 ter kriteriji K1–K5 ostanejo nespremenjeni.
  - Čelna stran `/error` glede na `status` prikaže naslov in opis (404: povezava ne obstaja; 410: povezava je potekla, izčrpana ali onemogočena), kodo povezave ter povezavi na začetno stran in na prijavo zlorabe.
  - Povezave z geslom se ob `GET /r/:code` vedno (ne glede na `Accept`) preusmerijo na `${FRONTEND_URL}/unlock/:code` po ADR-002; šele uspešen `POST /r/:code/unlock` šteje klik.
- **Posledice:** Brskalniški obiskovalci vedno vidijo stran U3, avtomatizirani odjemalci in dokazne skripte pa dobijo statusni kodi `404`/`410` in JSON telo. Preusmeritev na U3 je vedno `302` (nikoli `301`), da se sprememba stanja povezave odraža takoj.

---

## ADR-009: Kanonični izvor čelnega dela pri preusmeritvah, ko je v `FRONTEND_URL` več izvorov (ADR-002, ADR-008, E1, R7)
- **Status:** Sprejeto
- **Kontekst:** `FRONTEND_URL` je seznam dovoljenih izvorov čelnega dela (statični čelni del na GitHub Pages oziroma prosti domeni in javni tuneli do istega čelnega dela). ADR-002 in ADR-008 določata preusmeritev `GET /r/:code` na `${FRONTEND_URL}/unlock/:code` oziroma `${FRONTEND_URL}/error?...`, pri čemer zaledje uporabi prvi izvor s seznama (`getFrontendUrl()`). Če je prvi izvor tunel, ki je v brskalniku blokiran ali počasen (brezplačni tuneli znajo omejevati pasovno širino), uporabnik ne vidi ne strani za geslo ne strani U3, čeprav je statični čelni del dosegljiv.
- **Odločitev:**
  - Kanonični izvor čelnega dela je **prvi vnos v `FRONTEND_URL`**; zaledje zanj uporablja obstoječo `getFrontendUrl()` (brez spremembe pogodbe). V produkcijski sestavi je to statični gostitelj čelnega dela (`https://pat443.github.io`, po aktivaciji proste domene morebiti `https://krajsalnik.is-a.dev`), tuneli pa so navedeni za njim.
  - Vsi preostali izvori v `FRONTEND_URL` ostanejo dovoljeni za CORS in so še vedno preverjeni kot lastne domene (R2). Preusmeritve `/unlock/:code` in `/error` tako vedno peljejo na statični čelni del (hiter CDN, neodvisen od tunelov), čelni del pa si nato sam izbere delujoč API prek `api-config.json` in preizkusa `/health`.
  - Preusmeritve ostanejo `302` s `Cache-Control: no-store`; API odjemalci še vedno dobijo `404`/`410` JSON (E1).
- **Posledice:** Odklepanje povezave z geslom in stran U3 delujeta, tudi če je glavni tunel blokiran ali počasen, v Chrome, Edge in Firefox; statični čelni del se naloži s strani GitHub Pages, API klici (npr. `POST /r/:code/unlock`) pa gredo na tisti tunel, ki ga čelni del izbere kot zdravega.
