const AppError = require('./AppError');

/**
 * Database Error
 * Used for database-related errors
 * Status: 500
 */
class DatabaseError extends AppError {
  constructor(message = 'Database operation failed', originalError = null) {
    super(message, 500, 'DATABASE_ERROR', false);
    this.originalError = originalError;
    this.name = 'DatabaseError';
  }
}

module.exports = DatabaseError;
