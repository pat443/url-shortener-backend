# Sekvenčni diagrami (S-30)

## 1. Javna preusmeritev `GET /r/:code` (R3, R4, R5, R6, K1, K2, K4, K5)

```mermaid
sequenceDiagram
    actor Visitor as Javni obiskovalec
    participant API as NestJS RedirectController / Service
    participant RL as PostgreSQL (rate_limits)
    participant DB as PostgreSQL (links, clicks)
    participant UI as React SPA (/unlock/:code ali /error)

    Visitor->>API: GET /r/:code (IP iz trust proxy, User-Agent, Referer)
    API->>RL: Atomično preveri in povečaj redirect števec za IP (max 60/min)
    alt Preseženo (> 60/min)
        RL-->>API: count > 60
        API-->>Visitor: 429 Too Many Requests + Retry-After
    else V okviru omejitve
        API->>DB: Poišči link po code
        alt Ne obstaja
            API-->>Visitor: 404 Not Found
        else Poteklo (expiresAt <= now) ali onemogočeno (disabledAt != null) ali clickCount >= maxClicks
            API-->>Visitor: 410 Gone
        else Zaščiteno z geslom (passwordHash != null)
            API-->>Visitor: 302 Location: FRONTEND_URL/unlock/:code (Cache-Control: no-store)
            Note over Visitor,UI: Klik se NE šteje; obiskovalec vnese geslo v UI
        else Aktivna povezava brez gesla
            API->>DB: UPDATE links SET clickCount = clickCount + 1 WHERE id = :id AND (maxClicks IS NULL OR clickCount < maxClicks)
            alt 0 posodobljenih vrstic (sočasni izčrpani klik - K2)
                API-->>Visitor: 410 Gone
            else 1 posodobljena vrstica
                API->>DB: INSERT INTO clicks (linkId, clickedAt, referrerHost, device, visitorHash)
                API-->>Visitor: 302 Location: targetUrl (Cache-Control: no-store)
            end
        end
    end
```

## 2. Odklepanje povezave z geslom `POST /r/:code/unlock` (E7, R7, K5)

```mermaid
sequenceDiagram
    actor Visitor as Javni obiskovalec
    participant UI as React SPA (/unlock/:code)
    participant API as NestJS LinksService
    participant RL as PostgreSQL (rate_limits)
    participant DB as PostgreSQL (links, clicks)

    Visitor->>UI: Vnese geslo in potrdi
    UI->>API: POST /r/:code/unlock { password }
    API->>RL: Preveri števec napačnih poskusov za (linkId, IP) (max 5 / 15 min)
    alt >= 5 napačnih poskusov
        API-->>UI: 429 Too Many Requests + Retry-After
    else Dovoljeno poskusiti
        API->>DB: Preveri status povezave (404 / 410) in bcrypt.compare(password, passwordHash)
        alt Napačno geslo
            API->>RL: Povečaj števec napačnih poskusov za (linkId, IP)
            API-->>UI: 403 Forbidden (maxClicks se NE spremeni)
        else Pravilno geslo
            API->>RL: Počisti števec napačnih poskusov za (linkId, IP)
            API->>DB: Atomični UPDATE clickCount + 1 (preveri maxClicks) + INSERT click
            alt Izčrpano vmes
                API-->>UI: 410 Gone
            else Uspeh
                API-->>UI: 200 OK { targetUrl }
                UI->>Visitor: Preusmeri na targetUrl
            end
        end
    end
```
