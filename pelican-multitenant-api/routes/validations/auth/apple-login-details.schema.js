const Joi = require('joi');

const appleLoginDetailsSchema = Joi.object({
  user: Joi.string()
    .required()
    .messages({
      'any.required': 'user is required'
    }),
  
  email: Joi.string()
    .pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)
    .allow(null, '')
    .messages({
      'string.pattern.base': 'Please provide a valid email address'
    }),
  
  fullName: Joi.object({
    namePrefix: Joi.string().allow(null),
    givenName: Joi.string().allow(null),
    familyName: Joi.string().allow(null),
    middleName: Joi.string().allow(null),
    nickname: Joi.string().allow(null),
    nameSuffix: Joi.string().allow(null)
  }).allow(null),
  
  identityToken: Joi.string()
    .allow(null, ''),
  
  authorizationCode: Joi.string()
    .allow(null, ''),
  
  authorizedScopes: Joi.array()
    .items(Joi.string())
    .allow(null),
  
  realUserStatus: Joi.number()
    .integer()
    .allow(null),
  
  nonce: Joi.string()
    .allow(null, ''),
  
  state: Joi.string()
    .allow(null, '')
});

module.exports = appleLoginDetailsSchema;

