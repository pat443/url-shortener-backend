# Nefunkcionalne zahteve (NFR) — Krajšalnik povezav

1. **NFR-01 Varnost vhodov in preprečevanje odprtega preusmerjanja / XSS (R2, K3, S-08, S-22):**
   - Strežnik sprejme le ciljne URL-je s shemo `http:` ali `https:` in prepove povezave na lastno domeno (preprečitev preusmeritvene zanke) ter sheme `javascript:`, `data:`, `vbscript:`, `file:`.
   - Vsak vhod gre skozi `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`) ter ujemajočo `zod` validacijo na odjemalcu.
   - HTTP glave varuje `helmet`, CORS dovoljuje izključno domeno čelnega dela (`FRONTEND_URL`).

2. **NFR-02 Odpornost na zlorabe in omejevanje hitrosti (R5, R7, P1, K1, K5):**
   - Preusmeritve `GET /r/:code`: največ **60 zahtev/minuto na IP** (`429` z glavo `Retry-After`).
   - Ustvarjanje povezav `POST /links`: največ **20 zahtev/uro na uporabnika** (`429` z glavo `Retry-After`).
   - Prijava `POST /auth/login`: največ **5 poskusov/minuto na IP** (`429`, S-22).
   - Odklepanje povezave `POST /r/:code/unlock`: največ **5 napačnih poskusov v 15 minutah na `(linkId, IP)`** (`429`, R7).
   - Pravilna konfiguracija `trust proxy` na gostitelju (Render), da se uporabi pravi naslov odjemalca in se `X-Forwarded-For` ne da ponarediti (P1).

3. **NFR-03 Atomičnost in konsistentnost podatkov pri sočasnosti (R4, K2):**
   - Preverjanje in povečevanje `clickCount` pri povezavah z omejitvijo `maxClicks` se izvede v enem samem atomičnem stavku PostgreSQL (`UPDATE links SET "clickCount" = "clickCount" + 1 WHERE id = $1 AND ("maxClicks" IS NULL OR "clickCount" < "maxClicks") RETURNING ...`).
   - Pri 20 hkratnih zahtevah na povezavo z `maxClicks = 1` natanko 1 zahteva vrne `302`, preostalih 19 pa `410` (K2).

4. **NFR-04 Zasebnost obiskovalcev (R6, S-23, S-25):**
   - Surovi naslovi IP obiskovalcev se nikoli ne zapišejo v tabelo `clicks` niti v dnevnike (loge).
   - Za štetje unikatnih obiskovalcev se izračuna `visitorHash = HMAC-SHA256(dailySalt, IP + "|" + userAgent)`, kjer se sol menja dnevno.
   - Vsi testni in produkcijski podatki v demonstraciji so izmišljeni; aplikacija jasno označuje, da gre za študentski projekt (S-25).

5. **NFR-05 Takojšnja uveljavitev sprememb in brez predpomnjenja preusmeritev (R3, P2, K4):**
   - Vsak odgovor `302` na `GET /r/:code` vsebuje glavo `Cache-Control: no-store`.
   - Ko admin onemogoči povezavo ali uporabnik spremeni/izbriše povezavo, naslednji obisk v istem brskalniku takoj prejme `410` (ali `404` ob izbrisu).

6. **NFR-06 Odzivnost, dostopnost in stanja uporabniškega vmesnika (S-14, S-15, S-16):**
   - Čelni del nima vodoravnega drsnika pri širinah `375 px` in `1280 px`.
   - Vse interaktivne tarče merijo vsaj `44 × 44 px`.
   - Vsa vnosna polja imajo `<label>`, vmesnik je v celoti upravljiv s tipkovnico, kontrast je najmanj `4,5 : 1`.
   - Vsak pogled s podatki podpira štiri stanja: nalaganje, napako s ponovitvijo, prazno stanje in podatke.

7. **NFR-07 Trajnost podatkov in ponovljive migracije (S-17, S-19, S-20):**
   - Baza PostgreSQL gostuje ločeno od aplikacijskega strežnika (Neon).
   - `synchronize` je vedno `false`; spremembe sheme potekajo izključno prek TypeORM migracij, zato podatki preživijo vsak deploy.
   - Čelni del ima konfiguriran SPA fallback, da osvežitev globoke povezave ne vrne `404`.

8. **NFR-08 Nadzorljivost in pregledna dokumentacija API (S-10, S-13, S-23):**
   - `GET /health` preverja tudi povezavo z bazo (`SELECT 1`).
   - Vse napake API vračajo enotno strukturo `{ statusCode, error, message: string[], path, timestamp }`.
   - Interaktivna OpenAPI dokumentacija je na voljo na `/docs` in je samodejno usklajena z DTO-ji in controllerji.
