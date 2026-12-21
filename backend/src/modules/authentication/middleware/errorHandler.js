// Handles requests to routes that don't exist (404)
const notFound = (req, res, next) => {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
};

// Global error handler (needs 4 params so Express recognizes it)
const errorHandler = (err, req, res, next) => {
  // Malformed JSON body from the client
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON.' });
  }

  const status = err.status || 500;
  if (status >= 500) {
    console.error('Unhandled request error:', { code: err.code });
    return res.status(status).json({ message: 'Server error.' });
  }
  res.status(status).json({ message: err.message || 'Invalid request.' });
};

module.exports = { notFound, errorHandler };
