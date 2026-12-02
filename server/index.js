const express = require('express');
const path = require('path');
const { root, port, host } = require('./config');
const storage = require('./storage');
const comics = require('./routes/comics');

const app = express();
app.use(express.static(path.join(root, 'public')));
app.use('/files', express.static(storage.uploadDir));
app.use('/api/comics', comics);
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

if (require.main === module) {
  app.listen(port, host, () => console.log(`ComicHub: http://${host}:${port}`));
}
module.exports = app;
