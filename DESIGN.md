# Comic Reader: Design

Companion to the README. This file covers the database schema, the exact API shapes, and the request flows.

## 1. Database schema

Written for SQLite. Postgres changes are listed under the SQL.

```sql
CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE comics (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT NOT NULL,
  file_key   TEXT NOT NULL UNIQUE,
  cover_key  TEXT,
  page_count INTEGER NOT NULL DEFAULT 0,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  added_by   INTEGER NOT NULL REFERENCES users(id),
  added_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_comics_title ON comics(title);

CREATE TABLE progress (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  comic_id   INTEGER NOT NULL REFERENCES comics(id) ON DELETE CASCADE,
  last_page  INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, comic_id)
);

CREATE TABLE genres (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE comic_genres (
  comic_id INTEGER NOT NULL REFERENCES comics(id) ON DELETE CASCADE,
  genre_id INTEGER NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
  PRIMARY KEY (comic_id, genre_id)
);
```

Moving to Postgres:

- `INTEGER PRIMARY KEY AUTOINCREMENT` becomes `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`.
- `TEXT` timestamps become `TIMESTAMPTZ`.
- Everything else stays the same.

Notes:

- `file_key` and `cover_key` are storage keys (like `comics/42.pdf`), not URLs. URLs are built at request time so the storage provider can change without touching the data.
- Progress is keyed by user and comic, so a second user can be added later with no schema change.
- Genres can wait until Phase 4. The tables are here so the design is complete.

Upsert for saving progress:

```sql
INSERT INTO progress (user_id, comic_id, last_page, updated_at)
VALUES (?, ?, ?, CURRENT_TIMESTAMP)
ON CONFLICT (user_id, comic_id)
DO UPDATE SET last_page = excluded.last_page, updated_at = CURRENT_TIMESTAMP;
```

## 2. API

All routes except login require a valid session cookie. Errors always look like:

```json
{ "error": "Short message the UI can show" }
```

| Status | Meaning |
|---|---|
| 400 | Bad input (missing title, not a PDF) |
| 401 | Not logged in |
| 404 | Comic not found |
| 413 | File too large |
| 429 | Too many login attempts |

### Auth

`POST /api/login`

```json
// request
{ "username": "sushan", "password": "..." }
// 200, sets httpOnly cookie
{ "id": 1, "username": "sushan" }
// 401
{ "error": "Wrong username or password" }
```

`POST /api/logout` returns `204`.

`GET /api/me` returns `{ "id": 1, "username": "sushan" }` or `401`. The front end calls this on load to decide between the login page and the library.

### Comics

`GET /api/comics?q=invincible&genre=3&sort=newest&page=1&limit=24`

```json
{
  "items": [
    {
      "id": 42,
      "title": "Invincible Vol 1",
      "pageCount": 144,
      "coverUrl": "https://.../comics/42-cover.webp?sig=...",
      "lastPage": 37,
      "addedAt": "2026-12-01T20:10:00Z"
    }
  ],
  "total": 1
}
```

`sort` is `newest` or `title`. `lastPage` comes from a join on `progress` for the current user, and is `1` if there is none.

`POST /api/comics` is `multipart/form-data`:

| Field | Type | Notes |
|---|---|---|
| title | text | required, 1 to 120 chars |
| pdf | file | required, `application/pdf`, max 200 MB |
| cover | file | optional webp or jpeg made by the browser from page 1 |
| pageCount | text | number, counted by pdf.js in the browser |

```json
// 201
{ "id": 42, "title": "Invincible Vol 1", "pageCount": 144 }
```

The browser makes the cover and counts pages because pdf.js already runs there. That means the server needs no PDF tools installed.

`GET /api/comics/:id`

```json
{
  "id": 42,
  "title": "Invincible Vol 1",
  "pageCount": 144,
  "fileUrl": "https://.../comics/42.pdf?sig=...&exp=...",
  "lastPage": 37
}
```

`fileUrl` is a signed R2 link that expires in 10 minutes. In local mode it is `/api/comics/42/file`, which checks the session and streams the file.

`DELETE /api/comics/:id` returns `204`. It removes the database row and both storage objects.

### Progress

`PUT /api/progress/:comicId`

```json
// request
{ "page": 38 }
// 204
```

The server clamps `page` to `1..pageCount`. The browser sends this at most once every 3 seconds, after scrolling stops, and again when the tab closes.

## 3. Request flows

### Upload

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Express
  participant F as File storage
  participant D as Database
  B->>B: pdf.js reads page count, draws page 1 as cover
  B->>S: POST /api/comics (title, pdf, cover, pageCount)
  S->>S: Check session, file type, size
  S->>F: Save pdf and cover
  F-->>S: Keys
  S->>D: INSERT comic row
  D-->>S: id
  S-->>B: 201 { id, title, pageCount }
  B->>B: Refresh library
```

If the database insert fails, the server deletes the files it just saved so nothing is left orphaned.

### Read

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Express
  participant D as Database
  participant F as File storage
  B->>S: GET /api/comics/42
  S->>S: Check session
  S->>D: Comic row and last_page
  D-->>S: Data
  S->>F: Sign URL (10 min)
  F-->>S: Signed URL
  S-->>B: { fileUrl, pageCount, lastPage }
  B->>F: GET fileUrl (PDF)
  F-->>B: PDF bytes
  B->>B: Jump to lastPage, render nearby pages
  loop While scrolling
    B->>S: PUT /api/progress/42 { page }
    S->>D: Upsert progress
  end
```

### Login

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Express
  participant D as Database
  B->>S: POST /api/login
  S->>D: Find user by username
  D-->>S: password_hash
  S->>S: bcrypt compare
  S-->>B: 200 and httpOnly cookie
  B->>S: GET /api/me on every page load
  S-->>B: user or 401
```

## 4. Module boundaries

Each file does one job so swapping a provider touches one file.

| File | Owns | Changes when |
|---|---|---|
| `db.js` | All SQL | Moving to Postgres |
| `storage.js` | `put`, `remove`, `getUrl` | Moving to R2 |
| `routes/*.js` | HTTP only, no SQL | Adding endpoints |
| `middleware/requireAuth.js` | Session check | Changing auth method |

`storage.js` exposes the same three functions in both modes:

```js
put(key, buffer, contentType)
remove(key)
getUrl(key, expiresInSeconds)
```

Route code calls these and never knows whether files are on disk or in R2.

## 5. Limits and defaults

- Max upload: 200 MB, set in one config value.
- Signed link lifetime: 10 minutes.
- Progress save: at most once per 3 seconds.
- Login rate limit: 5 attempts per 15 minutes per IP.
- Library page size: 24.
- Session cookie: `httpOnly`, `secure` in production, `sameSite=lax`.
