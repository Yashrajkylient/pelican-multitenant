const loginSchema = require('./login.schema');
const socialLoginSchema = require('./social-login.schema');
const appleLoginDetailsSchema = require('./apple-login-details.schema');

const validateLogin = (req, res, next) => {
  const { error, value } = loginSchema.validate(req.body);
  
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message
    });
  }
  
  // Replace req.body with validated data
  req.body = value;
  next();
};

const validateSocialLogin = (req, res, next) => {
  const { error, value } = socialLoginSchema.validate(req.body);
  
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message
    });
  }
  
  // Replace req.body with validated data
  req.body = value;
  next();
};

const validateAppleLoginDetails = (req, res, next) => {
  const { error, value } = appleLoginDetailsSchema.validate(req.body);
  
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message
    });
  }
  
  // Replace req.body with validated data
  req.body = value;
  next();
};

module.exports = {
  validateLogin,
  validateSocialLogin,
  validateAppleLoginDetails
}; 