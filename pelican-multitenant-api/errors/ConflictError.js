const AppError = require('./AppError');

/**
 * Conflict Error
 * Used when a request conflicts with the current state (e.g., duplicate email)
 * Status: 409
 */
class ConflictError extends AppError {
  constructor(message = 'Resource conflict', field = null) {
    super(message, 409, 'CONFLICT', true);
    this.field = field;
    this.name = 'ConflictError';
  }
}

module.exports = ConflictError;
