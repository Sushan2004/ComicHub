const fs = require('fs');
const path = require('path');
const { root } = require('./config');

const uploadDir = path.join(root, 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const remove = (key) => fs.rmSync(path.join(uploadDir, key), { force: true });

module.exports = { uploadDir, remove };
