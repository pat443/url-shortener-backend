# CLAUDE.md — Zaledje (Krajšalnik povezav)

Ta datoteka določa pravila, sklad, arhitekturo in omejitve za delo z AI v repozitoriju zaledja (NestJS).

## 1. Tehnološki sklad (S-05)
- **Ogrodje:** NestJS (TypeScript, `strict: true`)
- **ORM in baza:** TypeORM (`synchronize: false`, samo migracije) + PostgreSQL (Neon v produkciji)
- **Avtentikacija:** JWT (`@nestjs/jwt` + `bcryptjs`, 12 rund; brez passporta) + `bcrypt`
- **Validacija:** `class-validator` + `class-transformer` (`ValidationPipe` z `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`)
- **Dokumentacija API:** Swagger / OpenAPI na `/docs`
- **Varnost:** `helmet`, strogi CORS (`FRONTEND_URL`, `exposedHeaders: ['X-Total-Count', 'Retry-After']`), `trust proxy` nastavljen natančno za gostitelja (P1)

## 2. Arhitektura in plastenje (S-06)
- **Controller:** Brez poslovne logike. Samo sprejem HTTP zahtev, DTO validacija, klic servisa, vračanje odgovora in ustreznih HTTP statusov.
- **Service:** Vsa poslovna logika, pravila R1–R7, atomični izračuni, generiranje napak.
- **Repository:** Ves dostop do podatkovne baze prek TypeORM repositoryjev ali namenskih repository metod. Brez surovih SQL poizvedb v controllerjih.
- **Strogi TypeScript:** Prepovedana uporaba `any` (tudi v testih, kjer je mogoče uporabiti `unknown` ali konkretne tipe).

## 3. Pogodbe, statusi in oblike odgovorov
- **Statusi (S-09, E1):**
  - `400` neveljaven vhod / prepovedana ciljna shema ali lastna domena (R2, K3)
  - `401` ni prijavljen ali manjka/napačen `X-Job-Secret` (S-18)
  - `403` prijavljen, a brez dovoljenja, ali napačno geslo povezave (E7)
  - `404` vir ne obstaja ali uporabnik do njega nima dostopa (S-09)
  - `409` spor s stanjem (npr. zasedena lastna koda, E2)
  - `410` povezava je potekla, izčrpala `maxClicks` ali je onemogočena (E1, K2, K4)
  - `429` presežena omejitev zahtev z glavo `Retry-After` (R5, R7, K1, K5)
  - `500` je vedno hrošč — ulovi nepričakovane napake brez razkrivanja notranjih podrobnosti
- **Oblika napak (S-10):**
  ```json
  {
    "statusCode": 400,
    "error": "Bad Request",
    "message": ["Sporočilo napake"],
    "path": "/links",
    "timestamp": "2026-01-01T00:00:00.000Z"
  }
  ```
- **Seznami (S-11):** `?page=1&limit=20` (privzeto 20, največ 100), glava odgovora `X-Total-Count`.
- **Čas (S-12):** V bazi `TIMESTAMPTZ`, v API ISO 8601 UTC.
- **Preusmeritve (R3, P2):** Vedno `302` z glavo `Cache-Control: no-store`. Nikoli `301`.

## 4. Struktura map
```text
backend/
  docs/             # Načrt pred kodo (S-30): zgodbe, NFR, ADR, diagrami, wireframi
  scripts/          # Dokazne skripte za K1–K5 (S-32)
  src/
    common/         # Filtri napak, stražarji, dekoratorji, konfiguracija, čas
    database/       # TypeORM DataSource, migracije, seed skripte
    health/         # GET /health (preveri tudi PostgreSQL)
    auth/           # Registracija, prijava, JWT strategija, omejitev 5/min/IP
    users/          # Entiteta User, vloge (USER, ADMIN)
    links/          # Entiteta Link, CRUD, statistika, R1–R4, R7
    clicks/         # Entiteta Click, beleženje klikov, HMAC visitorHash (R6)
    reports/        # Entiteta AbuseReport, javna prijava, admin obravnava
    rate-limit/     # PostgreSQL števci omejitev (O2)
    jobs/           # POST /internal/jobs/* z glavo X-Job-Secret (S-18)
```

## 5. Česa AI NE SME delati
1. **Ne spreminjaj pogodb brez ADR:** Poti, HTTP statusov, oblike napak in pravil R1–R7 ne spreminjaj brez zapisa ADR in utemeljitve (S-04).
2. **Ne uporabljaj `synchronize: true`:** Vse spremembe sheme gredo izključno skozi TypeORM migracije (S-20).
3. **Ne uporabljaj `any`:** Vedno uporabi točne tipe, vmesnike ali `unknown` (S-06).
4. **Ne shranjuj skrivnosti v kodo ali git:** Gesla, JWT skrivnosti, HMAC soli in `DATABASE_URL` gredo samo v okoljske spremenljivke; v repozitoriju je le `.env.example` (S-21).
5. **Ne shranjuj surovih IP-jev:** IP se uporabi le za omejitev zahtev v oknu in za dnevno soljen `HMAC` (`visitorHash`), nikoli v tabeli `clicks` ali logih (R6, S-23).
6. **Ne logiraj gesel, žetonov ali skrivnosti:** Nobenih `Authorization`, `password`, `passwordHash` ali `X-Job-Secret` v logih (S-23).
7. **Ne vračaj `301` za preusmeritve:** Vedno `302` + `Cache-Control: no-store` (R3, P2).
8. **Ne izvajaj poslovne logike v controllerju:** Controller le delegira servisu (S-06).
9. **Ne obidi atomičnosti `maxClicks`:** Vedno uporabi en sam pogojni `UPDATE ... WHERE "clickCount" < "maxClicks"` (R4, K2).
10. **Ne piši kode pred posodobitvijo dokumentacije/ADR pri večjih odločitvah** (S-03, S-30).
