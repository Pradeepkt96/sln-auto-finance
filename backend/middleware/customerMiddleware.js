const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Customer = require('../models/Customer');

const protectCustomer = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const user = await User.findById(decoded.id).select('-password');
      if (!user) {
        return res.status(401).json({ message: 'User account not found' });
      }

      if (user.role !== 'customer') {
        return res.status(403).json({
          message: 'Access denied: Customer mobile application portal only',
        });
      }

      const customer = await Customer.findOne({ mobile: user.mobile });
      if (!customer) {
        return res.status(404).json({
          message: 'Customer finance record not found for this mobile number',
        });
      }

      req.user = user;
      req.customer = customer;
      next();
    } catch (error) {
      return res.status(401).json({ message: 'Not authorized, invalid token' });
    }
  } else {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }
};

module.exports = { protectCustomer };