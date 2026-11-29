const Loan = require('../models/Loan');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const { computeCustomerDisplayName } = require('../utils/customerName');

/**
 * GET /userDetails/profile
 */
const getProfile = async (req, res) => {
  try {
    const customer = req.customer;
    const user = req.user;

    const displayName = computeCustomerDisplayName(customer) || user.username || 'Customer';

    res.json({
      _id: customer._id,
      slNo: customer.slNo,
      firstName: customer.firstName,
      initial: customer.initial,
      fatherName: customer.fatherName,
      relationType: customer.relationType,
      mobile: customer.mobile,
      altMobile: customer.altMobile,
      address: customer.address,
      subRole: customer.subRole,
      photoUrl: customer.photoUrl,
      displayName,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving profile' });
  }
};

/**
 * GET /userDetails/loan
 */
const getActiveLoan = async (req, res) => {
  try {
    const customerId = req.customer._id;

    const loan = await Loan.findOne({
      customerReference: customerId,
      status: { $in: ['active', 'reloan', 'collection'] },
    }).sort({ createdAt: -1 });

    if (!loan) {
      return res.json({ loan: null });
    }

    const payments = await Payment.find({ loanReference: loan._id }).sort({
      installmentNumber: 1,
    });

    let totalPaid = 0;
    let paidInstallments = 0;
    let pendingInstallments = 0;
    let overdueInstallments = 0;
    let nextEmi = null;
    const now = new Date();

    payments.forEach((p) => {
      totalPaid += p.receivedAmount || 0;
      if (p.status === 'paid') {
        paidInstallments++;
      } else if (p.status === 'overdue') {
        overdueInstallments++;
      } else {
        pendingInstallments++;
      }

      if (!nextEmi && (p.status === 'pending' || p.status === 'overdue' || p.status === 'partially_paid')) {
        const dueDate = new Date(p.dueDate);
        const diffTime = dueDate.getTime() - now.getTime();
        const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        nextEmi = {
          installmentNumber: p.installmentNumber,
          dueDate: p.dueDate,
          amount: p.amount,
          status: p.status === 'overdue' ? 'overdue' : 'pending',
          daysRemaining: daysRemaining >= 0 ? daysRemaining : 0,
        };
      }
    });

    const totalInstallments = loan.installments || 1;
    const progressPercent = Math.min(
      100,
      Math.round((paidInstallments / totalInstallments) * 100)
    );
    const totalExpected = loan.emiAmount * totalInstallments;
    const remainingBalance = Math.max(0, totalExpected - totalPaid);

    res.json({
      loan: {
        _id: loan._id,
        hpNumber: loan.hpNumber,
        status: loan.status,
        loanAmount: loan.loanAmount,
        emiAmount: loan.emiAmount,
        interestRate: loan.interestRate,
        installments: loan.installments,
        hpaDate: loan.hpaDate,
        vehicle: {
          vehicleNumber: loan.vehicleNumber,
          make: loan.make,
          vehicleModel: loan.vehicleModel,
          color: loan.color || '',
          vehicleImage: loan.vehicleImage || '',
        },
        summary: {
          totalPaid,
          remainingBalance,
          paidInstallments,
          pendingInstallments,
          overdueInstallments,
          progressPercent,
        },
        nextEmi,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving active loan' });
  }
};

/**
 * GET /userDetails/loan/payments
 */
const getPayments = async (req, res) => {
  try {
    const customerId = req.customer._id;

    const loan = await Loan.findOne({
      customerReference: customerId,
      status: { $in: ['active', 'reloan', 'collection'] },
    }).sort({ createdAt: -1 });

    if (!loan) {
      return res.json({ payments: [] });
    }

    const payments = await Payment.find({ loanReference: loan._id }).sort({
      installmentNumber: 1,
    });

    res.json({ payments });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving payment schedule' });
  }
};

/**
 * GET /userDetails/loan/journey
 */
const getJourney = async (req, res) => {
  try {
    const customerId = req.customer._id;

    const loan = await Loan.findOne({
      customerReference: customerId,
      status: { $in: ['active', 'reloan', 'collection'] },
    }).sort({ createdAt: -1 });

    if (!loan) {
      return res.json({ journey: [] });
    }

    const payments = await Payment.find({ loanReference: loan._id }).sort({
      installmentNumber: 1,
    });

    const journey = [];

    // Milestone 1: Start
    journey.push({
      type: 'START',
      label: 'Loan Approved',
      date: loan.hpaDate,
    });

    // Milestone 2..N: Installments
    payments.forEach((p) => {
      journey.push({
        type: 'INSTALLMENT',
        installmentNumber: p.installmentNumber,
        dueDate: p.dueDate,
        paidDate: p.paidDate,
        amount: p.amount,
        receivedAmount: p.receivedAmount,
        status: p.status,
      });
    });

    // Milestone N+1: End
    const lastPayment = payments[payments.length - 1];
    journey.push({
      type: 'END',
      label: 'Loan Closure',
      date: lastPayment ? lastPayment.dueDate : loan.hpaDate,
    });

    res.json({ journey });
  } catch (error) {
    res.status(500).json({ message: 'Error generating journey timeline' });
  }
};

/**
 * GET /userDetails/notifications
 */
const getNotifications = async (req, res) => {
  try {
    const customerId = req.customer._id;

    const notifications = await Notification.find({
      customer: customerId,
    }).sort({ createdAt: -1 });

    res.json({ notifications });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving notifications' });
  }
};

/**
 * PUT /userDetails/notifications/:id/read
 */
const markNotificationRead = async (req, res) => {
  try {
    const customerId = req.customer._id;
    const notificationId = req.params.id;

    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, customer: customerId },
      { $set: { isRead: true } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json({ success: true, notification });
  } catch (error) {
    res.status(500).json({ message: 'Error updating notification' });
  }
};

/**
 * POST /userDetails/location
 * Silently saves customer foreground location (with consent) for loan security.
 */
const saveLocation = async (req, res) => {
  try {
    const customerId = req.customer._id;
    const { latitude, longitude, accuracy, consentGranted } = req.body || {};

    const update = {};

    if (typeof consentGranted === 'boolean') {
      update.locationConsent = {
        granted: consentGranted,
        consentedAt: new Date(),
      };
    }

    if (
      typeof latitude === 'number' &&
      typeof longitude === 'number' &&
      Number.isFinite(latitude) &&
      Number.isFinite(longitude)
    ) {
      const point = {
        latitude,
        longitude,
        accuracy: typeof accuracy === 'number' ? accuracy : null,
        capturedAt: new Date(),
      };
      update.lastLocation = point;

      await req.customer.constructor.findByIdAndUpdate(customerId, {
        $set: update,
        $push: {
          locationHistory: {
            $each: [point],
            $slice: -50,
          },
        },
      });
    } else if (Object.keys(update).length > 0) {
      await req.customer.constructor.findByIdAndUpdate(customerId, {
        $set: update,
      });
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: 'Error saving location' });
  }
};

module.exports = {
  getProfile,
  getActiveLoan,
  getPayments,
  getJourney,
  getNotifications,
  markNotificationRead,
  saveLocation,
};