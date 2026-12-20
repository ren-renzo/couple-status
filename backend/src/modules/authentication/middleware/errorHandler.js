// Handles requests to routes that don't exist (404)
const notFound = (req, res, next) => {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
};

// Global error handler (needs 4 params so Express recognizes it)
const errorHandler = (err, req, res, next) => {
  console.error('Unhandled error:', err);

  // Malformed JSON body from the client
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON.' });
  }

  res.status(err.status || 500).json({ message: err.message || 'Server error.' });
};

module.exports = { notFound, errorHandler };