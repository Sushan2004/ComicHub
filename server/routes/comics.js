// Load routing, multipart upload handling, unique IDs, and local persistence helpers.
const express = require('express');
const multer = require('multer');
const { randomUUID } = require('crypto');
const { load, save } = require('../db');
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
router.get('/', (req, res) => res.json(load()));

// POST /api/comics accepts one file in the multipart field named pdf.
router.post('/', upload.single('pdf'), (req, res) => {
  // Reject missing uploads and files rejected by the MIME filter.
  if (!req.file) return res.status(400).json({ error: 'Upload a PDF file' });
  // Load the current metadata before modifying the library.
  const comics = load();
  // Build the library record from the stored file and optional title.
  const comic = {
    // Reuse the generated filename stem as the comic identifier.
    id: req.file.filename.replace('.pdf', ''),
    // Use the supplied title, falling back to the original filename without .pdf.
    title: (req.body.title || req.file.originalname.replace(/\.pdf$/i, '')).trim(),
    // Store the local storage key rather than a full URL.
    file: req.file.filename,
    // Record the upload time as milliseconds since the Unix epoch.
    added: Date.now(),
  };
  // Place the newest upload first in the library.
  comics.unshift(comic);
  // Persist the updated list before responding to the browser.
  save(comics);
  // Return the newly created comic record.
  res.json(comic);
});

// DELETE /api/comics/:id removes one comic and its stored PDF.
router.delete('/:id', (req, res) => {
  // Load the current metadata before modifying the library.
  const comics = load();
  // Match the URL identifier to an existing comic.
  const comic = comics.find((c) => c.id === req.params.id);
  // Return 404 when the requested comic no longer exists.
  if (!comic) return res.status(404).end();
  // Remove the PDF from local disk.
  storage.remove(comic.file);
  // Persist the remaining library records after deletion.
  save(comics.filter((c) => c.id !== comic.id));
  // Finish the successful deletion response without a body.
  res.end();
});

// Make this router available to the main Express application.
module.exports = router;
