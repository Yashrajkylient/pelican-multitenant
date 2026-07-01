const AppError = require('./AppError');

/**
 * Validation Error
 * Used for input validation failures
 * Status: 400
 */
class ValidationError extends AppError {
  constructor(message = 'Validation failed', details = []) {
    super(message, 400, 'VALIDATION_ERROR', true);
    this.details = details;
    this.name = 'ValidationError';
  }
}

module.exports = ValidationError;
