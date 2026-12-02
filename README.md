# ComicHub

A personal website where I upload my own comic PDFs and read them in the browser, with a library page, a scroll reader, and later accounts, search, and reading progress.

Rule for this project: only upload comics I own for my own use. The site stays private (login required) unless the content is mine or public domain.

## Run locally

Requires Node.js 20 or newer. Run `npm install`, copy `.env.example` to `.env` if needed, then run `npm start`. Open http://127.0.0.1:3000. Use `npm run dev` for automatic server restarts.

Step 1 organizes the prototype into server modules and browser JavaScript/CSS files. Phase 2 stores metadata in `comichub.sqlite`; login is a later phase. The server defaults to localhost because PDFs are not yet protected by login. Change `PORT` in `.env` to use another port.

## SQLite (Phase 2)

On startup, `server/db.js` creates `comichub.sqlite` and imports any existing `data.json` records in one transaction. The JSON file remains as a backup; a migration marker prevents repeat imports. Existing comic IDs and PDF files stay unchanged. Stop the old server and restart with `npm start` to switch to SQLite.

New uploads include a page count from the browser’s pdf.js parser and a byte size measured by the server. Imported records use zero for unknown page counts and sizes. Client page counts are validated as positive integers, not independently verified against the PDF on the server. The API keeps the existing `id`, `title`, `file`, and `added` fields and adds `pageCount` and `sizeBytes`.

Run `npm test` to check database persistence, migration, and parameterized queries using temporary files. To check manually, upload a PDF, restart the server, and confirm it remains in the library and opens. SQLite files and their journal files are ignored by Git.

## Goals

- Upload a PDF and see it in a library with a cover.
- Read it in a smooth vertical scroll reader on phone and desktop.
- Remember where I stopped reading.
- Deploy it online so I can read from any device.

## Tech stack

| Part | Choice | Why |
|---|---|---|
| Front end | HTML/CSS/JS now, React + Vite later | Start simple, upgrade when features grow |
| PDF rendering | pdf.js | Draws PDF pages in the browser |
| Back end | Node.js + Express | Small and easy to deploy |
| Uploads | multer | Handles PDF uploads |
| Database | SQLite first, Postgres in production | Easy locally, solid when hosted |
| File storage | Local folder first, Cloudflare R2 (or S3) later | Hosting disks get wiped, object storage does not |
| Auth | Session cookie or JWT, one admin user | Keeps the site private |
| Hosting | Render or Railway for the server, R2 for files | Cheap, simple deploys from GitHub |

## Folder structure (target)

```
comic-reader/
  server/
    index.js            app setup, middleware, start
    routes/
      comics.js         list, upload, delete
      auth.js           login, logout
      progress.js       save and load reading progress
    db.js               database connection and queries
    storage.js          local disk or R2, one interface
    middleware/
      requireAuth.js
  public/               (or client/ if moved to React)
    index.html
    css/
    js/
      library.js
      reader.js
      api.js
  uploads/              local only, ignored by git
  .env                  secrets, ignored by git
  .env.example
  .gitignore
  package.json
  README.md
```

## Data model

```
users       id, username, password_hash, created_at
comics      id, title, file_key, cover_key, page_count, added_at
progress    user_id, comic_id, last_page, updated_at
genres      id, name                         (phase 4)
comic_genres comic_id, genre_id              (phase 4)
```

## API

| Method | Route | What it does |
|---|---|---|
| POST | /api/login | Log in |
| POST | /api/logout | Log out |
| GET | /api/comics | List comics (supports ?q= search) |
| POST | /api/comics | Upload PDF with title |
| DELETE | /api/comics/:id | Delete comic and its file |
| GET | /api/comics/:id/file | Get the PDF (or a signed URL) |
| GET | /api/progress/:comicId | Get last page |
| PUT | /api/progress/:comicId | Save last page |

## Step by step plan

### Phase 0: Local prototype (done)
- Express server, PDF upload, library grid, pdf.js scroll reader.
- Done when: I can upload Invincible and read it on localhost.

### Phase 1: Clean up and put it on GitHub
1. Split `server.js` into the folder structure above.
2. Add `.env` for the port and secrets, plus `.env.example`.
3. Add `.gitignore` for `node_modules`, `uploads`, `.env`, `data.json`.
4. `git init`, commit, push to a private GitHub repo.
- Done when: the app still runs after the split and the repo is on GitHub.

### Phase 2: Real database
1. Replace `data.json` with SQLite (better-sqlite3).
2. Create the `comics` table and move the queries into `db.js`.
3. Store page count when a comic is uploaded.
- Done when: restarting the server keeps all comics.

### Phase 3: Login
1. Add a `users` table and hash passwords with bcrypt.
2. Create one admin user with a script.
3. Add login page, session cookie, and `requireAuth` on every API route and on the PDF files.
4. Stop serving `/files` as a public folder. Serve files only through the authenticated route.
- Done when: logged out requests get a 401 and nothing is readable.

### Phase 4: Library features
1. Search box (title filter).
2. Genres or tags, and a filter on the library page.
3. Save the cover as an image at upload time instead of re-rendering page 1 every visit.
4. Sort by newest or title.
- Done when: I can find a comic in under 3 seconds with 50+ uploaded.

### Phase 5: Better reader
1. Reading progress: save `last_page` as I scroll, resume on open.
2. Series with multiple volumes or issues and next/previous buttons.
3. Keyboard shortcuts, fit width, dark or light toggle.
4. Page number jump box.
- Done when: closing the tab and reopening takes me back to the same page.

### Phase 6: Move files to object storage
1. Create a Cloudflare R2 bucket (or S3).
2. Write `storage.js` with two modes: local disk and R2.
3. Upload to R2 and serve through short lived signed URLs.
4. Add an upload size limit and check the file is really a PDF.
- Done when: deleting the local `uploads` folder does not break anything.

### Phase 7: Deploy
1. Move SQLite to Postgres (or use a host that keeps a persistent disk).
2. Create a Render or Railway web service from the GitHub repo.
3. Add environment variables: `SESSION_SECRET`, `DATABASE_URL`, R2 keys, `NODE_ENV=production`.
4. Set build command `npm install` and start command `npm start`.
5. Test upload, login, and reading on the live URL.
6. Optional: buy a domain, point it at the service, and use the free HTTPS certificate.
- Done when: I can read a comic from my phone on the live URL.

### Phase 8: Hardening
1. Rate limit the login route.
2. Add `helmet` for security headers.
3. Set `secure` and `httpOnly` on the cookie.
4. Back up the database on a schedule.
5. Add basic error pages and an upload progress bar.
- Done when: the checklist below is fully ticked.

## Deployment notes

- Free hosting disks are temporary. Anything saved to the server folder can disappear on redeploy, which is why files go to R2 and data goes to Postgres.
- Never commit `.env`. Put secrets in the host dashboard.
- Large PDFs can be slow to upload on free tiers, so set a size limit (for example 200 MB).

## Security checklist

- [ ] Password hashed with bcrypt
- [ ] Every route and file behind login
- [ ] HTTPS only in production
- [ ] Upload limited to PDF and a max size
- [ ] Secrets only in environment variables
- [ ] Rate limit on login
- [ ] No public file listing

## Prompt to give an AI coding assistant

Paste this into Claude Code or a chat when starting a phase:

> I am building a private comic reader website for my own PDFs. Stack: Node.js, Express, multer, pdf.js on the front end, SQLite now and Postgres later, files in local folder now and Cloudflare R2 later. Follow the folder structure, data model, and API in the README. Work on Phase N only. Keep code short with minimal comments, no extra documentation blocks, and do not rewrite files that do not need to change. Tell me which files you changed and how to test the phase.

## Later ideas

- React + Vite front end
- PWA so it installs on a phone and works offline for downloaded comics
- Auto split a big PDF into chapters
- Thumbnail strip while reading
