# Uporabniške zgodbe (MoSCoW) — Krajšalnik povezav

Skupaj **12 uporabniških zgodb** za vloge **V1 (Uporabnik)**, **V2 (Admin)** in **V3 (Javnost)** ter sistemsko vzdrževanje.

| ID | Vloga | Zgodba | MoSCoW | Kriterij / Pravilo |
|---|---|---|---|---|
| US-01 | V3 / V1 | Kot nov uporabnik se lahko registriram in prijavim z e-pošto ter geslom, da upravljam svoje kratke povezave. | **Must** | S-07, S-22 (najnižja vloga `USER`, prijava max 5/min/IP) |
| US-02 | V1 | Kot prijavljen uporabnik lahko ustvarim kratko povezavo z naključno 7-znakovo base62 kodo ali lastno kodo (4–20 znakov `[A-Za-z0-9-]`), pri čemer zasedena ali rezervirana koda vrne napako. | **Must** | E2, R1 (`409` zasedena, `400` neveljavna/rezervirana, `429` nad 20/h) |
| US-03 | V1 | Kot prijavljen uporabnik lahko pri ustvarjanju ali urejanju povezave nastavim izbirne omejitve: datum poteka (`expiresAt`), največje število klikov (`maxClicks`) in geslo za dostop (`password`). | **Must** | T1, E2, E3, R7 |
| US-04 | V1 | Kot prijavljen uporabnik lahko vidim seznam svojih povezav (stranjenje `?page=&limit=`, `X-Total-Count`), kopiram kratki naslov in prikažem QR kodo. | **Must** | E2, U1, S-11 |
| US-05 | V1 | Kot prijavljen uporabnik lahko uredim ali izbrišem izključno svojo povezavo, poskus posega v tujo povezavo pa je zavrnjen. | **Must** | E3, S-09 (`404` če ni lastnik / ne obstaja) |
| US-06 | V3 | Kot javni obiskovalec lahko odprem `GET /r/:code` in sem takoj preusmerjen (`302`, `Cache-Control: no-store`) na ciljni URL, če povezava obstaja in je aktivna. | **Must** | E1, R3, P2, K1 |
| US-07 | V3 | Kot javni obiskovalec pri povezavi z omejitvijo `maxClicks`, poteklim `expiresAt` ali onemogočeno povezavo dobim status `410` in prijazno stran z napako (tudi za `404`). | **Must** | E1, R4, U3, K2, K4 |
| US-08 | V3 | Kot javni obiskovalec sem pri povezavi z geslom na `GET /r/:code` usmerjen na stran za vnos gesla; šele po pravilnem geslu na `POST /r/:code/unlock` se šteje klik (in zmanjša `maxClicks`) ter vrne cilj, po 5 napačnih poskusih v 15 min pa dobim `429`. | **Must** | E7, R7, K5 |
| US-09 | V1 | Kot prijavljen uporabnik si lahko za svojo povezavo ogledam statistiko klikov po dnevih, napravah (`MOBILE`, `DESKTOP`, `BOT`) in virih (`referrerHost`) ter število različnih obiskovalcev v izbranem obdobju `?from=&to=`. | **Must** | E4, T2, R6, U2, O1 |
| US-10 | V3 | Kot javni obiskovalec lahko prijavim zlorabo povezave prek `POST /r/:code/report` z navedbo razloga. | **Should** | E5, T3 |
| US-11 | V2 | Kot admin lahko pregledam seznam prijav zlorab (`GET /admin/reports`), onemogočim zlonamerno povezavo (`POST /admin/links/:id/disable`), kar takoj povzroči `410` ob naslednjem kliku in samodejno reši njene odprte prijave, ali pa posamezno prijavo zaključim kot neutemeljeno (`POST /admin/reports/:id/resolve`; ADR-007). | **Must** | V2, E6, K4, ADR-007 |
| US-12 | Sistem | Kot sistemski razporejevalnik lahko prek `POST /internal/jobs/cleanup` (z glavo `X-Job-Secret`) redno počistim pretekle zapise omejevalnika zahtev in sprožim vzdrževanje brez vpliva na aktivne povezave. | **Could** | S-18, O2 |
