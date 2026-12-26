# Žični modeli (Wireframes) — U1, U2, U3 (S-30)

Vsi pogledi so zasnovani za odzivno širino **375 px** (mobilni, tarče `>= 44 × 44 px`) in **1280 px** (namizni), z jasnimi oznakami polj (`label`), 4 stanji (nalaganje, napaka s ponovitvijo, prazno, podatki) in opombo o študentskem projektu v nogi.

---

## Wireframe 1: U1 — Moje povezave (`/links`)

```text
+------------------------------------------------------------------------+
| [Krajšalnik]       Moje povezave    Admin (če admin)    [Odjava]      |
+------------------------------------------------------------------------+
| + Ustvari novo povezavo                                                |
|   Ciljni URL*:  [ https://primer.si/dolg-naslov                      ] |
|   Lastna koda:  [ moja-koda        ] (neobvezno, 4-20 znakov)          |
|   Geslo:        [ ********         ] (neobvezno)                       |
|   Poteče ob:    [ YYYY-MM-DD HH:mm ]  Največ klikov: [ 100 ]           |
|                                            [ Ustvari kratko povezavo ] |
+------------------------------------------------------------------------+
| Moje povezave (skupaj: 12)                                             |
| +--------------------------------------------------------------------+ |
| | /r/moja-koda -> https://primer.si/dolg-naslov          [AKTIVNA]   | |
| | Kliki: 14 / 100 · Poteče: 31. 12. 2026 23:59 · Zaščiteno z geslom  | |
| | [ Kopiraj ]  [ QR koda ]  [ Statistika ]  [ Uredi ]  [ Izbriši ]   | |
| +--------------------------------------------------------------------+ |
| | /r/Ab3xYz9   -> https://primer.si/clanek               [POTEKLA]   | |
| | Kliki: 5 / ∞ · Poteklo: 10. 12. 2026 12:00                         | |
| | [ Kopiraj ]  [ QR koda ]  [ Statistika ]  [ Uredi ]  [ Izbriši ]   | |
| +--------------------------------------------------------------------+ |
|                      < Prejšnja   Stran 1 / 1   Naslednja >            |
+------------------------------------------------------------------------+
| Študentski projekt · Uporabljeni so samo izmišljeni podatki.           |
+------------------------------------------------------------------------+
```

*(Modal za QR kodo prikaže SVG QR kodo za `API_URL/r/:code`, gumb za prenos PNG/SVG in gumb Zapri min. 44 × 44 px.)*

---

## Wireframe 2: U2 — Statistika povezave (`/links/:id/stats`)

```text
+------------------------------------------------------------------------+
| <- Nazaj na Moje povezave     Statistika: /r/moja-koda                 |
+------------------------------------------------------------------------+
| Od: [ 2026-12-01 ]   Do: [ 2026-12-26 ]   [x] Vključi bote   [Osveži]  |
+------------------------------------------------------------------------+
|  +------------------+  +-------------------+  +---------------------+  |
|  | Skupaj klikov    |  | Različni obiskov. |  | Boti / predogledi   |  |
|  |       142        |  |        98         |  |         19          |  |
|  +------------------+  +-------------------+  +---------------------+  |
+------------------------------------------------------------------------+
| Kliki po dnevih (Europe/Ljubljana)                                     |
|  40 |         ██                                                       |
|  30 |    ██   ██   ██                                                  |
|  20 |    ██   ██   ██   ██                                             |
|  10 | ██ ██   ██   ██   ██                                             |
|   0 +-----------------------                                           |
|      22.12 23.12 24.12 25.12 26.12                                     |
+------------------------------------------------------------------------+
| Naprave                         | Viri (Referrer Host)                 |
| - DESKTOP :  89 (62,7 %)        | - (neposredni obisk) : 74            |
| - MOBILE  :  53 (37,3 %)        | - google.com         : 41            |
| - BOT     :  19 (izključeno)    | - github.com         : 27            |
+------------------------------------------------------------------------+
```

---

## Wireframe 3: U3 — Napaka (`404` / `410`), Odklepanje (`R7`) in Prijava zlorabe (`E5`)

```text
+------------------------------------------------------------------------+
| [Krajšalnik]                                                           |
+------------------------------------------------------------------------+
|                                                                        |
|   Stanje A (410 Gone / 404 Not Found):                                 |
|   +----------------------------------------------------------------+   |
|   |  ( ! ) Povezava ni več na voljo (410)                          |   |
|   |  Ta kratka povezava je potekla, dosegla največje število       |   |
|   |  klikov ali jo je skrbnik onemogočil.                          |   |
|   |                                                                |   |
|   |  [ Nazaj na začetno stran ]                                    |   |
|   +----------------------------------------------------------------+   |
|                                                                        |
|   Stanje B (Povezava z geslom: /unlock/:code):                         |
|   +----------------------------------------------------------------+   |
|   |  Ta povezava je zaščitena z geslom                             |   |
|   |  Geslo za povezavo*: [                        ]                |   |
|   |  [ Odpri ciljno povezavo ]                                     |   |
|   |  ------------------------------------------------------------  |   |
|   |  Sumite na zlorabo? [ Prijavi to povezavo ]                    |   |
|   +----------------------------------------------------------------+   |
|                                                                        |
+------------------------------------------------------------------------+
| Študentski projekt · Uporabljeni so samo izmišljeni podatki.           |
+------------------------------------------------------------------------+
```
