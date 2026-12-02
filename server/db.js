const fs = require('fs');
const path = require('path');
const { root } = require('./config');
const dataFile = path.join(root, 'data.json');

const load = () => fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : [];
const save = (comics) => fs.writeFileSync(dataFile, JSON.stringify(comics, null, 2));

module.exports = { load, save };
