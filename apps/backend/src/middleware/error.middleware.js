const { ZodError } = require('zod');

class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  }

  if (err.code === 'P2002') {
    return res.status(409).json({
      success: false,
      message: `Duplicate record: ${err.meta?.target || 'unique constraint'}`,
    });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({
    success: false,
    message: err.message || 'Internal server error',
  });
}

module.exports = {
  AppError,
  errorHandler,
};
