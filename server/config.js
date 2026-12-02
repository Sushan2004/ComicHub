// Use Node’s path utility to resolve project files across operating systems.
const path = require('path');
// Load local settings from .env; existing environment variables take precedence.
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

// Resolve the project directory independently of where the start command runs.
const root = path.join(__dirname, '..');
// Convert the configured port to a number, defaulting to 3000.
const port = Number(process.env.PORT || 3000);
// Reject invalid ports immediately so startup errors are easy to understand.
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}
// Share settings; localhost is the default while authentication is not implemented.
module.exports = { root, port, host: process.env.HOST || '127.0.0.1' };
