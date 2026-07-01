const Joi = require('joi');

const convertLeadSchema = Joi.object({
  customer_id: Joi.number().integer().positive().optional().allow(null, '')
    .description('Customer ID to associate with (optional, only when associating with existing customer)'),
  force_new_customer: Joi.boolean().optional()
    .description('Force creation of new customer when set to true (optional, only when user explicitly chooses to create new customer)')
});

module.exports = convertLeadSchema;
