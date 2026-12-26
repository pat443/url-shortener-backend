# ER diagram podatkovnega modela (S-02, S-30, T1–T3)

```mermaid
erDiagram
    USERS {
        uuid id PK
        varchar email UK
        varchar passwordHash
        varchar role "USER | ADMIN"
        timestamptz createdAt
        timestamptz updatedAt
    }

    LINKS {
        uuid id PK
        varchar code UK "4-20 znakov ali 7 base62"
        uuid ownerId FK
        text targetUrl "http/https, brez lastne domene"
        varchar passwordHash "NULL ce ni gesla"
        timestamptz expiresAt "NULL ce ne potece"
        int maxClicks "NULL ce ni omejitve"
        int clickCount "privzeto 0"
        timestamptz disabledAt "NULL ce aktivna"
        timestamptz createdAt
        timestamptz updatedAt
    }

    CLICKS {
        uuid id PK
        uuid linkId FK
        timestamptz clickedAt
        varchar referrerHost "NULL ce ni referrerja"
        varchar device "MOBILE | DESKTOP | BOT"
        varchar visitorHash "HMAC-SHA256 z dnevno soljo"
    }

    ABUSE_REPORTS {
        uuid id PK
        uuid linkId FK
        text reason
        varchar status "OPEN | RESOLVED"
        timestamptz createdAt
        timestamptz updatedAt
    }

    RATE_LIMITS {
        varchar key PK "npr. redirect:ip, create:userId, unlock:linkId:ip, login:ip"
        int count
        timestamptz resetAt
    }

    USERS ||--o{ LINKS : "ustvari (ownerId)"
    LINKS ||--o{ CLICKS : "belezi (linkId)"
    LINKS ||--o{ ABUSE_REPORTS : "prejme (linkId)"
```
