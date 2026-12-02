// Use Node filesystem and path helpers for locally stored PDFs.
const fs = require('fs');
const path = require('path');
const { root } = require('./config');

// Keep uploaded files in the project’s uploads directory.
const uploadDir = path.join(root, 'uploads');
// Create the directory on startup; an existing directory is left intact.
fs.mkdirSync(uploadDir, { recursive: true });
// Delete a stored file; force allows a file that is already missing.
const remove = (key) => fs.rmSync(path.join(uploadDir, key), { force: true });

// Expose the upload destination and deletion operation to the server.
module.exports = { uploadDir, remove };
