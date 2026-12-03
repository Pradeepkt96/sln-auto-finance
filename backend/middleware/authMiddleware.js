const jwt = require('jsonwebtoken');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (
        !Number.isInteger(decoded.iat) ||
        !Number.isInteger(decoded.exp) ||
        decoded.exp - decoded.iat > generateToken.ACCESS_TOKEN_TTL_SECONDS
      ) {
        return res.status(401).json({ message: 'Not authorized, token failed' });
      }
      req.user = await User.findById(decoded.id).select('-password');
      if (!req.user) {
        return res.status(401).json({ message: 'User not found' });
      }
      if (req.user.role === 'customers') {
        req.user.role = 'customer';
        await User.updateOne({ _id: req.user._id }, { $set: { role: 'customer' } });
      }
      next();
    } catch (error) {
      console.error(error);
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  } else {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }
};

module.exports = { protect };
