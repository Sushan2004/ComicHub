// Use filesystem storage for metadata until the SQLite phase.
const fs = require('fs');
// Build the metadata path relative to the configured project root.
const path = require('path');
const { root } = require('./config');
// Keep the existing data.json location so previously uploaded comics remain listed.
const dataFile = path.join(root, 'data.json');

// Read and parse saved comics, or return an empty library on the first run.
const load = () => fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : [];
// Write the entire library as readable JSON after a change.
const save = (comics) => fs.writeFileSync(dataFile, JSON.stringify(comics, null, 2));

// Expose metadata operations to routes without exposing the file path.
module.exports = { load, save };
