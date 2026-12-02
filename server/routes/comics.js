// Load routing, multipart upload handling, unique IDs, and local persistence helpers.
const express = require('express');
const multer = require('multer');
const { randomUUID } = require('crypto');
const { openLibrary } = require('../db');
// Open the SQLite library and migrate any existing JSON records once.
const library = openLibrary();
const storage = require('../storage');

// Group the library endpoints under the prefix provided by server/index.js.
const router = express.Router();
// Configure Multer to write incoming multipart PDF files to local storage.
const upload = multer({
  storage: multer.diskStorage({
    // Store uploads in the directory created by the storage module.
    destination: storage.uploadDir,
    // Use a generated ID to avoid collisions and avoid using client filenames as paths.
    filename: (req, file, cb) => cb(null, randomUUID() + '.pdf'),
  }),
  // Filter the declared MIME type; this does not yet validate the actual PDF bytes.
  fileFilter: (req, file, cb) => cb(null, file.mimetype === 'application/pdf'),
});

// GET /api/comics returns all saved comic metadata.
router.get('/', (req, res) => res.json(library.listComics()));

// POST /api/comics accepts one file in the multipart field named pdf.
router.post('/', upload.single('pdf'), (req, res) => {
  // Reject missing uploads and files rejected by the MIME filter.
  if (!req.file) return res.status(400).json({ error: 'Upload a PDF file' });
  // Validate browser-supplied metadata before writing it to SQLite.
  const pageCount = Number(req.body.pageCount);
  const title = req.body.title || req.file.originalname.replace(/\.pdf$/i, '');
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 120 ||
      !Number.isSafeInteger(pageCount) || pageCount < 1) {
    storage.remove(req.file.filename);
    return res.status(400).json({ error: 'Provide a title of 1–120 characters and a positive page count' });
  }
  // Build the library record from the stored file and optional title.
  const comic = {
    // Reuse the generated filename stem as the comic identifier.
    id: req.file.filename.replace('.pdf', ''),
    // Use the supplied title, falling back to the original filename without .pdf.
    title: title.trim(),
    // pdf.js counts pages in the browser; this is validated metadata, not server PDF verification.
    pageCount,
    // Multer measures the actual stored upload size in bytes.
    sizeBytes: req.file.size,
    // Store the local storage key rather than a full URL.
    file: req.file.filename,
    // Record the upload time as milliseconds since the Unix epoch.
    added: Date.now(),
  };
  try {
    // INSERT saves only this comic; SELECT sorts the library by upload time.
    library.createComic(comic);
  } catch (error) {
    // Avoid leaving an orphan PDF if the metadata insert fails.
    storage.remove(req.file.filename);
    throw error;
  }
  res.status(201).json(comic);
});

// DELETE /api/comics/:id removes one comic and its stored PDF.
router.delete('/:id', (req, res) => {
  // SELECT one comic using a bound ID parameter.
  const comic = library.findComic(req.params.id);
  // Return 404 when the requested comic no longer exists.
  if (!comic) return res.status(404).end();
  // Remove the PDF from local disk.
  storage.remove(comic.file);
  // DELETE only this row; WHERE in db.js prevents clearing the entire library.
  library.deleteComic(comic.id);
  // Finish the successful deletion response without a body.
  res.end();
});

// Make this router available to the main Express application.
module.exports = router;
