const Joi = require('joi');

const quoteSchema = Joi.object({
  // UI may send id/template/total when re-using an existing payload; accept and strip
  id: Joi.number().integer().allow(null).optional().strip(),
  template_id: Joi.number().allow(null, '').optional().strip(),
  quote_total: Joi.number().allow(null, '').optional().strip(),
  title: Joi.string().required(),
  description: Joi.string().allow(null, '').optional(),
  customer_id: Joi.number().required(),
  project_id: Joi.number().allow(null, '').optional(),
  save_as_template: Joi.boolean().optional(),
  issue_date: Joi.date().required(),
  expiration_date: Joi.date().allow(null, '').optional(),
  deposit_required: Joi.boolean().optional(),
  deposit_type: Joi.string().valid('fixed', 'percentage').when('deposit_required', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow(null, '')
  }),
  deposit_value: Joi.number().min(0).max(99999999.99).when('deposit_required', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow(null, '')
  }),
  discount_type: Joi.string().valid('fixed', 'percentage').allow(null, '').optional(),
  discount_value: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  discount_amount: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  discount_name: Joi.string().allow(null, '').optional(),
  grant_type: Joi.string().valid('fixed', 'percentage').allow(null, '').optional(),
  grant_value: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  grant_amount: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  grant_name: Joi.string().allow(null, '').optional(),
  status: Joi.string().valid('draft', 'reviewed', 'sent', 'approved', 'rejected', 'locked', 'invoiced', 'archived').optional(),
  status_reason: Joi.string().allow(null, '').optional(),
  line_items: Joi.array().items(Joi.object({
    id: Joi.number().allow(null, '').optional(),
    item_name: Joi.string().required(),
    category: Joi.string().allow(null, '').optional(),
    quantity: Joi.number().integer().min(1).max(2147483647).default(1),
    unit_cost: Joi.number().min(0).max(99999999.99).default(0.00),
    vat_percentage: Joi.number().min(0).max(100).default(0.00),
    vat_amount: Joi.number().min(0).max(99999999.99).default(0.00),
    unique_vat: Joi.boolean().optional(),
    markup: Joi.number().min(0).max(99999999.99).default(0.00),
    markup_type: Joi.string().valid('fixed', 'percentage').optional(),
    markup_amount: Joi.number().min(0).max(99999999.99).default(0.00),
    unique_markup: Joi.boolean().optional(),
    subtotal: Joi.number().min(0).max(99999999.99).default(0.00),
    total: Joi.number().min(0).max(99999999.99).default(0.00),
    vat_type_id: Joi.number().allow(null, '').optional()
  })).min(1).required().messages({
    'array.min': 'At least one line item is required'
  })
}).unknown(false);

const quoteUpdateSchema = Joi.object({
  // UI may send id/template/save_as_template/total on update; accept and strip for backend
  id: Joi.number().integer().allow(null).optional().strip(),
  template_id: Joi.number().allow(null, '').optional().strip(),
  save_as_template: Joi.boolean().optional().strip(),
  quote_total: Joi.number().allow(null, '').optional().strip(),
  title: Joi.string().allow(null, '').optional(),
  description: Joi.string().allow(null, '').optional(),
  customer_id: Joi.number().allow(null, '').optional(),
  project_id: Joi.number().allow(null, '').optional(),
  issue_date: Joi.date().allow(null, '').optional(),
  expiration_date: Joi.date().allow(null, '').optional(),
  deposit_required: Joi.boolean().optional(),
  deposit_type: Joi.string().valid('fixed', 'percentage').allow(null, '').optional(),
  deposit_value: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  discount_type: Joi.string().valid('fixed', 'percentage').allow(null, '').optional(),
  discount_value: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  discount_amount: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  discount_name: Joi.string().allow(null, '').optional(),
  grant_type: Joi.string().valid('fixed', 'percentage').allow(null, '').optional(),
  grant_value: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  grant_amount: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  grant_name: Joi.string().allow(null, '').optional(),
  status: Joi.string().valid('draft', 'reviewed', 'sent', 'approved', 'rejected', 'locked', 'invoiced', 'archived').optional(),
  status_reason: Joi.string().allow(null, '').optional(),
  line_items: Joi.array().items(Joi.object({
    id: Joi.number().allow(null, '').optional(), // Allow ID for updates
    item_name: Joi.string().required(),
    category: Joi.string().allow(null, '').optional(),
    quantity: Joi.number().integer().min(1).max(2147483647).default(1),
    unit_cost: Joi.number().min(0).max(99999999.99).default(0.00),
    vat_percentage: Joi.number().min(0).max(100).default(0.00),
    vat_amount: Joi.number().min(0).max(99999999.99).default(0.00),
    unique_vat: Joi.boolean().optional(),
    markup: Joi.number().min(0).max(99999999.99).default(0.00),
    markup_type: Joi.string().valid('fixed', 'percentage').optional(),
    markup_amount: Joi.number().min(0).max(99999999.99).default(0.00),
    unique_markup: Joi.boolean().optional(),
    subtotal: Joi.number().min(0).max(99999999.99).default(0.00),
    total: Joi.number().min(0).max(99999999.99).default(0.00),
    vat_type_id: Joi.number().allow(null, '').optional()
  })).min(1).optional().messages({
    'array.min': 'At least one line item is required'
  })
}).unknown(false);

const quoteCommentSchema = Joi.object({
  comment: Joi.string().required()
}).unknown(false);

const quoteResponseSchema = Joi.object({
  response_type: Joi.string().valid('approved', 'rejected', 'query').required(),
  reason: Joi.string().allow(null, '').optional()
}).unknown(false);

const operativePermissionSchema = Joi.object({
  operative_id: Joi.number().required(),
  can_modify_quote: Joi.boolean().required()
}).unknown(false);

const reminderStageSchema = Joi.object({
  stage_name: Joi.string().valid('D-20', 'D-13', 'D-6', 'D-1', 'D+1').required(),
  days_before_expiry: Joi.number().integer().required(),
  is_active: Joi.boolean().optional(),
  email_template: Joi.string().allow(null, '').optional(),
  sms_template: Joi.string().allow(null, '').optional()
}).unknown(false);

const quoteLockSchema = Joi.object({
  action: Joi.string().valid('lock', 'unlock').required().messages({
    'any.only': 'Action must be either "lock" or "unlock"',
    'any.required': 'Action is required'
  }),
  reason: Joi.string().allow(null, '').optional().messages({
    'string.base': 'Reason must be a string'
  })
});

const acknowledgeResponseSchema = Joi.object({
  acknowledgement_comment: Joi.string().allow(null, '').optional().messages({
    'string.base': 'Acknowledgement comment must be a string'
  })
}).unknown(false);

const markReviewedSchema = Joi.object({
  action: Joi.string().valid('review', 'unreview').required().messages({
    'any.only': 'Action must be either "review" or "unreview"',
    'any.required': 'Action is required'
  }),
  notes: Joi.string().allow(null, '').optional().messages({
    'string.base': 'Notes must be a string'
  })
}).unknown(false);

const discountGrantSchema = Joi.object({
  type: Joi.string().valid('discount', 'grant').required().messages({
    'any.only': 'Type must be either "discount" or "grant"',
    'any.required': 'Type is required'
  }),
  action: Joi.string().valid('delete', 'restore').required().messages({
    'any.only': 'Action must be either "delete" or "restore"',
    'any.required': 'Action is required'
  })
}).unknown(false);

const quoteQuerySchema = Joi.object({
  search: Joi.string().allow(null, '').optional(),
  status: Joi.string().valid('draft', 'reviewed', 'sent', 'approved', 'rejected', 'locked', 'invoiced', 'archived').optional(),
  customer_id: Joi.number().integer().optional(),
  project_id: Joi.number().integer().optional(),
  issue_date: Joi.date().iso().optional().messages({
    'date.format': 'issue_date must be in ISO format (YYYY-MM-DD)'
  }),
  start_date: Joi.date().iso().optional().messages({
    'date.format': 'start_date must be in ISO format (YYYY-MM-DD)'
  }),
  end_date: Joi.date().iso().when('start_date', {
    is: Joi.exist(),
    then: Joi.date().iso().min(Joi.ref('start_date')).optional().messages({
      'date.min': 'end_date must be greater than or equal to start_date',
      'date.format': 'end_date must be in ISO format (YYYY-MM-DD)'
    }),
    otherwise: Joi.date().iso().optional().messages({
      'date.format': 'end_date must be in ISO format (YYYY-MM-DD)'
    })
  }),
  is_archived: Joi.string().valid('true', 'false', 'all').optional(),
  sortBy: Joi.string().optional(),
  sortOrder: Joi.string().valid('ASC', 'DESC', 'asc', 'desc').optional(),
  page: Joi.number().integer().min(1).optional(),
  pageSize: Joi.number().integer().min(1).max(100).optional(),
  action: Joi.string().valid('export').optional(),
  uploadToS3: Joi.string().valid('true', 'false').optional()
}).unknown(false);

module.exports = {
  quoteSchema,
  quoteUpdateSchema,
  quoteCommentSchema,
  quoteResponseSchema,
  operativePermissionSchema,
  reminderStageSchema,
  quoteLockSchema,
  acknowledgeResponseSchema,
  markReviewedSchema,
  discountGrantSchema,
  quoteQuerySchema
};
