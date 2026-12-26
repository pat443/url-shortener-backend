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
  - Boti pri `GET /r/:code` z omejitvijo `maxClicks`: predogledi v klepetih (npr. znan seznam `Slackbot`, `Discordbot`, `WhatsApp`, `TelegramBot`, `facebookexternalhit`, `Twitterbot`, `LinkedInBot`) na `HEAD` ali kot boti ne smejo po nepotrebnem porabiti omejitve `maxClicks` človeških uporabnikov? Ne — specifikacija pravi, da je preusmeritev preusmeritev (`GET /r/:code` poveča `clickCount` po R4), za statistiko (O1) pa **v `GET /links/:id/stats` privzeto prikažemo človeške klike (`MOBILE + DESKTOP`) ter ločeno številko/stolpec za `BOT` in stikalo »Vključi bote«** na zaslonu U2 (ali query parameter `?includeBots=true|false`, privzeto `false` za povzetek in časovno vrsto ter vedno prikazano razčlenitev po napravah v `byDevice`).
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
