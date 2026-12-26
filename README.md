# Krajšalnik povezav — Zaledje (NestJS)

Zaledje študentskega projekta **Krajšalnik povezav** (NestJS, TypeORM, PostgreSQL).

- **Produkcijski naslov aplikacije:** *(bo dodan po prvem deployu na Vercel, S-17)*
- **Produkcijski naslov API-ja / Swagger:** *(bo dodan po prvem deployu na Render, `/docs`)*
- **Načrt in dokumentacija:** glej [`docs/README.md`](./docs/README.md)
- **AI dnevnik:** glej [`AI-DNEVNIK.md`](./AI-DNEVNIK.md)

## Lokalni zagon od nič

1. Kopiraj `.env.example` v `.env` in nastavi `DATABASE_URL` (lokalni PostgreSQL ali Neon):
   ```bash
   cp .env.example .env
   ```
2. Namesti pakete:
   ```bash
   npm install
   ```
3. Zaženi TypeORM migracije (`synchronize` je vedno `false`):
   ```bash
   npm run migration:run
   ```
4. Zaženi razvojni strežnik:
   ```bash
   npm run start:dev
   ```
5. Preveri delovanje:
   - Zdravje API in baze: `GET http://localhost:3000/health`
   - Swagger dokumentacija: `http://localhost:3000/docs`

## Testi in preverjanja

```bash
npm run lint
npm test
npm run build
```

## Testni uporabniki (S-31)

*(Testni uporabniki za nekritične vloge bodo dodani po implementaciji avtentikacije in seed skripte; admin dostop se predavatelju pošlje ločeno.)*
