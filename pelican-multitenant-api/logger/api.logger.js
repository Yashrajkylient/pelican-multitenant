const pine = require('pine');

const logger = pine();

function redact(value) {
    const SENSITIVE_KEYS = new Set([
        'password',
        'pass',
        'token',
        'refreshToken',
        'refresh_token',
        'accessToken',
        'access_token',
        'jwt',
        'otp',
        'secret',
        'apiKey',
        'api_key',
        'authorization',
    ]);

    try {
        return JSON.parse(
            JSON.stringify(value, (k, v) => {
                if (k && SENSITIVE_KEYS.has(String(k))) return '[REDACTED]';
                return v;
            })
        );
    } catch {
        return '[Unserializable]';
    }
}

function format(message, data) {
    if (data === undefined) return String(message);
    return `${message} ${JSON.stringify(redact(data))}`;
}

class APILogger {

    info(message, data) {
        logger.info(format(message, data));
    }

    error(message, data) {
        logger.error(format(message, data));
    }

    warn(message, data) {
        const msg = format(message, data);
        if (logger.warn) return logger.warn(msg);
        return logger.info(`[WARN] ${msg}`);
    }
}

module.exports = new APILogger();