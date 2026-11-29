const express = require('express');
const router = express.Router();
const { protectCustomer } = require('../middleware/customerMiddleware');
const {
  getProfile,
  getActiveLoan,
  getPayments,
  getJourney,
  getNotifications,
  markNotificationRead,
  saveLocation,
} = require('../controllers/customerPortalController');

// All customer portal routes require valid JWT with role: 'customer'
router.use(protectCustomer);

router.get('/profile', getProfile);
router.get('/loan', getActiveLoan);
router.get('/loan/payments', getPayments);
router.get('/loan/journey', getJourney);
router.get('/notifications', getNotifications);
router.put('/notifications/:id/read', markNotificationRead);
router.post('/location', saveLocation);

module.exports = router;