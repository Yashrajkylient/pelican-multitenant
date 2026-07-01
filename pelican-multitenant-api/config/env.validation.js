/**
 * Startup validation for required environment variables.
 * Fail fast with a clear message if critical env vars are missing.
 * Used after dotenv.config() in server.js.
 */
const logger = require('../logger/api.logger');

function validateEnv() {
  const required = [
    'DB_HOST',
    'DB_USER',
    'DB_PASSWORD',
    'DB_NAME',
    'JWT_ACCESS_SECRET',
    'JWT_REFRESH_SECRET',
    'TOKEN_DIGEST_SECRET',
    'DUMMY_PASSWORD_HASH',
    'S3_BUCKET_NAME',
    'S3_REGION',
  ];

  const missing = required.filter((key) => {
    const value = process.env[key];
    return value === undefined || value === '';
  });

  if (missing.length > 0) {
    const list = missing.join(', ');
    logger.error(
      `[env] Missing required environment variables: ${list}. ` +
      'Set them in .env or the environment. See .env.example for reference.'
    );
    process.exit(1);
  }

  // Validate bcrypt cost factor (salt rounds). Default is 12.
  // Enforce a minimum to avoid insecure hashing, and a maximum to avoid DoS via extreme cost.
  const bcryptRaw = process.env.BCRYPT_ROUNDS;
  const bcryptRounds = parseInt(bcryptRaw || '12', 10);
  const BCRYPT_MIN = 10;
  const BCRYPT_MAX = 15;
  if (!Number.isFinite(bcryptRounds) || bcryptRounds <= 0) {
    logger.error('[env] BCRYPT_ROUNDS must be a positive integer.');
    process.exit(1);
  }
  if (bcryptRounds < BCRYPT_MIN) {
    logger.error(`[env] BCRYPT_ROUNDS too low (${bcryptRounds}). Minimum is ${BCRYPT_MIN}.`);
    process.exit(1);
  }
  if (bcryptRounds > BCRYPT_MAX) {
    logger.error(`[env] BCRYPT_ROUNDS too high (${bcryptRounds}). Maximum is ${BCRYPT_MAX}.`);
    process.exit(1);
  }
  // Normalize so all code reads the same validated value.
  process.env.BCRYPT_ROUNDS = String(bcryptRounds);

  // Validate dummy password hash used for timing-safe auth (prevents user enumeration).
  // Must be a bcrypt hash string.
  const dummyHash = process.env.DUMMY_PASSWORD_HASH;
  const bcryptHashRegex = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;
  if (typeof dummyHash !== 'string' || !bcryptHashRegex.test(dummyHash)) {
    logger.error('[env] DUMMY_PASSWORD_HASH must be a valid bcrypt hash (e.g. $2a$10$...).');
    process.exit(1);
  }

  const nodeEnv = process.env.NODE_ENV;

  if (process.env.JWT_REFRESH_SECRET && process.env.JWT_REFRESH_SECRET === process.env.JWT_ACCESS_SECRET) {
    logger.warn(
      '[env] JWT_REFRESH_SECRET matches JWT_ACCESS_SECRET. ' +
      'Use separate secrets for stronger token isolation.'
    );
  }

  if (nodeEnv === 'production') {
    const dbSsl = process.env.DB_SSL_ENABLED === 'true';
    const rejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true';
    if (dbSsl && !rejectUnauthorized) {
      logger.warn(
        '[env] Production: DB_SSL_REJECT_UNAUTHORIZED should be true when DB_SSL_ENABLED is true.'
      );
    }
  }
}

module.exports = { validateEnv };
