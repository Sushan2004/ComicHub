const express = require('express');
const multer = require('multer');
const { randomUUID } = require('crypto');
const { load, save } = require('../db');
const storage = require('../storage');

const router = express.Router();
const upload = multer({
  storage: multer.diskStorage({
    destination: storage.uploadDir,
    filename: (req, file, cb) => cb(null, randomUUID() + '.pdf'),
  }),
  fileFilter: (req, file, cb) => cb(null, file.mimetype === 'application/pdf'),
});

router.get('/', (req, res) => res.json(load()));

router.post('/', upload.single('pdf'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Upload a PDF file' });
  const comics = load();
  const comic = {
    id: req.file.filename.replace('.pdf', ''),
    title: (req.body.title || req.file.originalname.replace(/\.pdf$/i, '')).trim(),
    file: req.file.filename,
    added: Date.now(),
  };
  comics.unshift(comic);
  save(comics);
  res.json(comic);
});

router.delete('/:id', (req, res) => {
  const comics = load();
  const comic = comics.find((c) => c.id === req.params.id);
  if (!comic) return res.status(404).end();
  storage.remove(comic.file);
  save(comics.filter((c) => c.id !== comic.id));
  res.end();
});

module.exports = router;
