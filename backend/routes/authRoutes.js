const express = require('express');
const {
  requestRegisterOTP,
  getRegistrationOtpRequests,
  composeRegistrationOtpSms,
  verifyRegisterOTP,
  loginUser,
  refreshAuthToken,
  logoutUser,
  getMe,
  changePassword,
  updateProfile,
  getUsers,
  createUser,
  updateUser,
  deleteUser,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

router.post('/register', requestRegisterOTP);
router.get('/registration-otp-requests', protect, authorizeRoles('admin'), getRegistrationOtpRequests);
router.post('/registration-otp-requests/:id/compose', protect, authorizeRoles('admin'), composeRegistrationOtpSms);
router.post('/verify-register', verifyRegisterOTP);
router.post('/login', loginUser);
router.post('/refresh', refreshAuthToken);
router.post('/logout', logoutUser);
router.get('/me', protect, getMe);
router.get('/users', protect, authorizeRoles('admin', 'staff'), getUsers);
router.post('/users', protect, authorizeRoles('admin', 'staff'), createUser);
router.put('/users/:id', protect, authorizeRoles('admin', 'staff'), updateUser);
router.delete('/users/:id', protect, authorizeRoles('admin', 'staff'), deleteUser);
router.put('/change-password', protect, authorizeRoles('admin', 'staff', 'viewer', 'customer'), changePassword);
router.put('/profile', protect, authorizeRoles('admin', 'staff', 'viewer', 'customer'), updateProfile);

module.exports = router;
