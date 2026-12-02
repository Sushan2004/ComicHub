// Use temporary files to verify persistence and migration without changing the real library.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openLibrary } = require('../server/db');

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comichub-db-'));
  const database = path.join(dir, 'test.sqlite');
  const legacy = path.join(dir, 'data.json');
  const connections = [];
  t.after(() => {
    for (const db of connections) db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return { legacy, open() {
    const db = openLibrary(database, legacy);
    connections.push(db);
    return db;
  } };
}

// A separate connection sees committed rows, including titles containing SQL-like text.
test('create, reopen, find, sort, and delete persisted comics', (t) => {
  const f = fixture(t);
  const db = f.open();
  const comic = { id: 'existing-link', title: "Reader's comic'); DROP TABLE comics; --",
    file: 'one.pdf', pageCount: 12, sizeBytes: 500, added: 100 };
  db.createComic(comic);
  db.createComic({ ...comic, id: 'newer', file: 'two.pdf', added: 200 });
  db.close();
  const reopened = f.open();
  assert.deepEqual(reopened.findComic(comic.id), comic);
  assert.deepEqual(reopened.listComics().map(c => c.id), ['newer', comic.id]);
  assert.throws(() => reopened.createComic({ ...comic, id: 'duplicate-file' }));
  assert.throws(() => reopened.createComic({ ...comic, id: 'bad-count', file: 'bad.pdf', pageCount: -1 }));
  reopened.deleteComic(comic.id);
  assert.equal(reopened.findComic(comic.id), undefined);
  assert.equal(reopened.listComics().length, 1);
});

// Migration preserves original links and never resurrects a deleted record on restart.
test('imports JSON once and retains the original backup', (t) => {
  const f = fixture(t);
  const old = { id: 'legacy', title: 'Old comic', file: 'legacy.pdf', added: 123 };
  const backup = JSON.stringify([old]);
  fs.writeFileSync(f.legacy, backup);
  const db = f.open();
  assert.deepEqual(db.findComic(old.id), { ...old, pageCount: 0, sizeBytes: 0 });
  db.deleteComic(old.id);
  db.close();
  assert.deepEqual(f.open().listComics(), []);
  assert.equal(fs.readFileSync(f.legacy, 'utf8'), backup);
});

// A failed import must roll back all rows and its marker, allowing a corrected retry.
test('rolls back a partially invalid import and allows retry', (t) => {
  const f = fixture(t);
  const good = { id: 'good', title: 'Good', file: 'good.pdf', added: 1 };
  fs.writeFileSync(f.legacy, JSON.stringify([good, { id: 'broken' }]));
  assert.throws(() => f.open());
  fs.writeFileSync(f.legacy, JSON.stringify([good]));
  assert.equal(f.open().listComics().length, 1);
});
