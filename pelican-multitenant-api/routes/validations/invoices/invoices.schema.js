const Joi = require('joi');

const positiveInt = () =>
  Joi.number().integer().positive().options({ convert: true });

/** Validates req.params for invoice line item routes (id = invoice id, lineItemId = line item id) */
const invoiceLineItemParamsSchema = Joi.object({
  id: positiveInt().required().messages({
    'number.base': 'Invoice ID must be a number',
    'number.integer': 'Invoice ID must be an integer',
    'number.positive': 'Invoice ID must be positive',
    'any.required': 'Invoice ID is required'
  }),
  lineItemId: positiveInt().required().messages({
    'number.base': 'Line item ID must be a number',
    'number.integer': 'Line item ID must be an integer',
    'number.positive': 'Line item ID must be positive',
    'any.required': 'Line item ID is required'
  })
}).required();

const lineItemSchema = Joi.object({
  id: Joi.number().allow(null).optional(), // for updates
  item_name: Joi.string().required(),
  category: Joi.string().allow(null, '').optional(),
  quantity: Joi.number().min(0.01).default(1.0),
  unit_cost: Joi.number().min(0).default(0.0),
  vat_percentage: Joi.number().min(0).max(100).default(0.0),
  vat_amount: Joi.number().min(0).default(0.0),
  vat_type_id: Joi.number().allow(null).optional(),
  unique_vat: Joi.boolean().optional(),
  markup: Joi.number().min(0).default(0.0),
  markup_type: Joi.string().valid('fixed', 'percentage').optional(),
  markup_amount: Joi.number().min(0).default(0.0),
  unique_markup: Joi.boolean().optional(),
  subtotal: Joi.number().min(0).default(0.0),
  total: Joi.number().min(0).default(0.0)
}).unknown(false);

const depositSchema = Joi.object({
  deposit_type: Joi.string().valid('fixed', 'percentage').required(),
  deposit_value: Joi.number().min(0).required()
});

const createInvoiceSchema = Joi.object({
  // Allow id in payload for UI re-use but ignore it in backend logic
  id: Joi.number().integer().allow(null).optional().strip(),
  // Some UIs send a pre-generated invoice_number; creation logic will assign its own
  invoice_number: Joi.string().allow(null, '').optional().strip(),
  title: Joi.string().required(),
  description: Joi.string().allow(null, '').optional(),
  // Support both quote_id and linkedQuote from the UI; service will prefer quote_id
  quote_id: Joi.number().allow(null, '').optional(),
  linkedQuote: Joi.number().allow(null, '').optional(),
  payment_link: Joi.string()
  .uri()
  .allow(null, '')
  .optional()
  .messages({
    'string.uri': 'Payment link must be a valid URL', // custom message
  }),
  customer_id: Joi.number().required(),
  project_id: Joi.number().allow(null, '').optional(),
  issue_date: Joi.date().required(),
  due_date: Joi.date().allow(null, '').optional(),
  deposit_required: Joi.boolean().optional(),
  deposit_type: Joi.string().valid('fixed', 'percentage')
    .when('deposit_required', { is: true, then: Joi.required(), otherwise: Joi.allow(null, '') }),
  deposit_value: Joi.number()
    .when('deposit_required', { is: true, then: Joi.required(), otherwise: Joi.allow(null, '') }),
  // Discount fields
  discount_type: Joi.string().valid('fixed', 'percentage').allow(null, '').optional(),
  discount_value: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  discount_amount: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  discount_name: Joi.string().allow(null, '').optional(),
  // Grant fields
  grant_type: Joi.string().valid('fixed', 'percentage').allow(null, '').optional(),
  grant_value: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  grant_amount: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  grant_name: Joi.string().allow(null, '').optional(),
  line_items: Joi.array().items(lineItemSchema).min(1).required(),
  deposits: Joi.array().items(depositSchema).optional()
}).unknown(false);

const updateInvoiceSchema = Joi.object({
  // UI may send id / invoice_number on update; accept and strip them
  id: Joi.number().integer().allow(null).optional().strip(),
  invoice_number: Joi.string().allow(null, '').optional().strip(),
  // Support both quote_id and linkedQuote on update; service will normalize
  quote_id: Joi.number().allow(null, '').optional(),
  linkedQuote: Joi.number().allow(null, '').optional(),
  title: Joi.string().allow(null, '').optional(),
  description: Joi.string().allow(null, '').optional(),
  payment_link: Joi.string().uri().allow(null, '').optional(),
  customer_id: Joi.number().allow(null, '').optional(),
  project_id: Joi.number().allow(null, '').optional(),
  issue_date: Joi.date().allow(null, '').optional(),
  due_date: Joi.date().allow(null, '').optional(),
  deposit_required: Joi.boolean().optional(),
  deposit_type: Joi.string().valid('fixed', 'percentage').allow(null, '').optional(),
  deposit_value: Joi.number().allow(null, '').optional(),
  // Discount fields
  discount_type: Joi.string().valid('fixed', 'percentage').allow(null, '').optional(),
  discount_value: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  discount_amount: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  discount_name: Joi.string().allow(null, '').optional(),
  // Grant fields
  grant_type: Joi.string().valid('fixed', 'percentage').allow(null, '').optional(),
  grant_value: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  grant_amount: Joi.number().min(0).max(99999999.99).allow(null, '').optional(),
  grant_name: Joi.string().allow(null, '').optional(),
  status: Joi.string().valid('draft', 'reviewed', 'sent', 'paid', 'overdue', 'cancelled','locked').optional(),
  payment_status: Joi.string().valid('unpaid', 'overdue', 'paid').optional(),
  line_items: Joi.array().items(lineItemSchema).optional(),
  deposits: Joi.array().items(depositSchema).optional()
}).unknown(false);

const updateStatusSchema = Joi.object({
  status: Joi.string().valid('draft', 'reviewed', 'sent', 'paid', 'overdue', 'cancelled', 'locked').optional(),
  lock: Joi.boolean().optional()
});

const invoiceLockSchema = Joi.object({
  action: Joi.string().valid('lock', 'unlock').required(),
  reason: Joi.string().allow(null, '').optional()
});

// Discount/Grant delete/restore schema
const discountGrantSchema = Joi.object({
  type: Joi.string().valid('discount', 'grant').required(),
  action: Joi.string().valid('delete', 'restore').required(),
  notes: Joi.string().allow(null, '').optional()
});

const markReviewedSchema = Joi.object({
  action: Joi.string().valid('review', 'unreview').required(),
  notes: Joi.string().allow(null, '').optional()
});

module.exports = {
  createInvoiceSchema,
  updateInvoiceSchema,
  updateStatusSchema,
  invoiceLockSchema,
  discountGrantSchema,
  markReviewedSchema,
  invoiceLineItemParamsSchema
};
