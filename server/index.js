// Load Express and the modules that configure and serve ComicHub.
const express = require('express');
const path = require('path');
const { root, port, host } = require('./config');
const storage = require('./storage');
const comics = require('./routes/comics');

// Create the HTTP application.
const app = express();
// Serve the HTML, CSS, and browser JavaScript from public/.
app.use(express.static(path.join(root, 'public')));
// Expose local PDFs for the prototype; session-protected delivery comes in the login phase.
app.use('/files', express.static(storage.uploadDir));
// Mount comic routes so their relative paths start with /api/comics.
app.use('/api/comics', comics);
// Express recognizes all four arguments as error middleware; keep details in server logs.
app.use((err, req, res, next) => {
  console.error(err);
  // Return a generic JSON error instead of exposing internal exception details.
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

// Listen only when run directly, allowing checks to import the app without starting it.
if (require.main === module) {
  app.listen(port, host, () => console.log(`ComicHub: http://${host}:${port}`));
}
// Export the app for reuse by startup or verification code.
module.exports = app;
