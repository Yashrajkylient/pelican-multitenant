const Joi = require('joi');

const userCustomPermissionsSchema = Joi.object({
  permissions: Joi.array().items(
    Joi.object({
      permission_id: Joi.number().integer().positive().required(),
      is_allowed: Joi.boolean().required()
    })
  ).min(1).required()
}).unknown(false);

const userCreateSchema = Joi.object({
  name: Joi.string().max(255).required(),
  email: Joi.string().email().required(),
  phone: Joi.string().max(50).allow(null, '').optional(),
  role_id: Joi.number().integer().positive().required(),
  first_name: Joi.string().max(255).allow(null, '').optional(),
  surname: Joi.string().max(255).allow(null, '').optional(),
  is_active: Joi.boolean().optional(),
  profile_picture_url: Joi.string().uri().allow(null, '').optional(),
  // Optional initial password for created user; strength is enforced in controller
  password: Joi.string().min(8).optional()
}).unknown(false);

const userUpdateSchema = Joi.object({
  name: Joi.string().max(255).optional(),
  email: Joi.string().email().optional(),
  phone: Joi.string().max(50).allow(null, '').optional(),
  role_id: Joi.number().integer().positive().optional(),
  first_name: Joi.string().max(255).allow(null, '').optional(),
  surname: Joi.string().max(255).allow(null, '').optional(),
  is_active: Joi.boolean().optional(),
  profile_picture_url: Joi.string().uri().allow(null, '').optional()
}).unknown(false).min(1);

module.exports = {
  userCustomPermissionsSchema,
  userCreateSchema,
  userUpdateSchema
};
