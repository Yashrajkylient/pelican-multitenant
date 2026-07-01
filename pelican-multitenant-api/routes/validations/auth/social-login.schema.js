const Joi = require('joi');

const socialLoginSchema = Joi.object({
  // Identity token from Google or Apple — verified server-side.
  // Accept either identity_token or token_id (many clients send token_id/credential).
  identity_token: Joi.string()
    .optional()
    .messages({
      'string.base': 'identity_token must be a string'
    }),

  signin_via: Joi.string()
    .valid('google', 'apple_id')
    .required()
    .messages({
      'any.only': 'signin_via must be one of: google, apple_id',
      'any.required': 'signin_via is required for social login'
    }),

  // Optional; server uses sub from verified token. Allowed for client compatibility.
  social_login_id: Joi.string()
    .optional()
    .allow('')
    .messages({
      'string.base': 'social_login_id must be a string'
    }),

  token_id: Joi.string()
    .optional()
    .messages({
      'string.base': 'token_id must be a string'
    })
})
  .or('identity_token', 'token_id')
  .messages({
    'object.missing': 'Either identity_token or token_id (ID token from Google/Apple) is required'
  })
  .options({ stripUnknown: true }); // Strip extra fields (e.g. email from client); we use email from verified token only

module.exports = socialLoginSchema;
