// SQLite stores comic metadata; PDFs continue to live in uploads/.
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const { root } = require('./config');

// Optional paths let tests use disposable databases without touching your library.
function openLibrary(databasePath = path.join(root, 'comichub.sqlite'), legacyPath = path.join(root, 'data.json')) {
  const db = new Database(databasePath);
  try {
    // WAL lets readers continue while a write is committed; foreign keys support later phases.
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    // Keep existing text IDs and timestamps so old reader links still work.
    // CHECK constraints reject impossible counts, and UNIQUE prevents duplicate file records.
    db.exec(`
      CREATE TABLE IF NOT EXISTS comics (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        file_key TEXT NOT NULL UNIQUE,
        page_count INTEGER NOT NULL DEFAULT 0 CHECK (page_count >= 0),
        size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
        added_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_comics_title ON comics(title);
      CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY NOT NULL);
    `);

    // Named parameters bind values as data, never as executable SQL.
    const insert = db.prepare(`
      INSERT INTO comics (id, title, file_key, page_count, size_bytes, added_at)
      VALUES (@id, @title, @file, @pageCount, @sizeBytes, @added)
    `);
    // Aliases preserve the field names expected by the existing browser code.
    const columns = 'id, title, file_key AS file, page_count AS pageCount, size_bytes AS sizeBytes, added_at AS added';
    const list = db.prepare(`SELECT ${columns} FROM comics ORDER BY added_at DESC, id ASC`);
    const find = db.prepare(`SELECT ${columns} FROM comics WHERE id = ?`);
    const remove = db.prepare('DELETE FROM comics WHERE id = ?');

    // Import once in a transaction: all records and the marker commit together or roll back.
    // Retain data.json as a backup; the marker prevents deleted comics from returning later.
    db.transaction(() => {
      if (db.prepare('SELECT name FROM migrations WHERE name = ?').get('json-to-sqlite')) return;
      const comics = fs.existsSync(legacyPath) ? JSON.parse(fs.readFileSync(legacyPath, 'utf8')) : [];
      if (!Array.isArray(comics)) throw new Error('data.json must contain a comic array');
      for (const comic of comics) {
        // Older records have no page count or size; zero means unknown for imported comics.
        insert.run({ id: comic.id, title: comic.title, file: comic.file,
          pageCount: comic.pageCount ?? 0, sizeBytes: comic.sizeBytes ?? 0, added: comic.added });
      }
      db.prepare('INSERT INTO migrations (name) VALUES (?)').run('json-to-sqlite');
    })();

    // .all returns an array, .get returns one row, and .run performs a write.
    return {
      listComics: () => list.all(),
      findComic: (id) => find.get(id),
      createComic: (comic) => insert.run(comic),
      deleteComic: (id) => remove.run(id),
      close: () => db.close(),
    };
  } catch (error) {
    // Release the connection if schema creation or migration fails.
    db.close();
    throw error;
  }
}

module.exports = { openLibrary };
