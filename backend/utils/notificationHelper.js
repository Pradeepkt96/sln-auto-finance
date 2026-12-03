const Loan = require('../models/Loan');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');

/**
 * Auto-generate missing notifications for a loan's payments.
 * - overdue_reminder  for past-due unpaid installments
 * - emi_due_reminder  for installments due within the next 3 days
 * - payment_confirmation for recently paid installments (within 7 days)
 */
async function generateLoanNotifications(customerId, userId, loanId) {
  const loan = await Loan.findById(loanId);
  if (!loan) return;

  const payments = await Payment.find({ loanReference: loanId }).sort({
    installmentNumber: 1,
  });

  const now = new Date();
  const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  for (const p of payments) {
    const dueDate = new Date(p.dueDate);
    const dueDateStr = dueDate.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    // 1. Overdue reminder
    if (
      (p.status === 'pending' || p.status === 'partially_paid') &&
      dueDate < now
    ) {
      const exists = await Notification.findOne({
        customer: customerId,
        relatedPayment: p._id,
        type: 'overdue_reminder',
      });
      if (!exists) {
        await Notification.create({
          customer: customerId,
          user: userId,
          title: 'EMI Overdue',
          message: `Installment #${p.installmentNumber} of ₹${p.amount} due on ${dueDateStr} is overdue. Please pay immediately.`,
          type: 'overdue_reminder',
          relatedLoan: loanId,
          relatedPayment: p._id,
        });
      }
    }

    // 2. EMI due soon (within next 3 days)
    if (
      p.status !== 'paid' &&
      dueDate >= now &&
      dueDate <= threeDaysLater
    ) {
      const exists = await Notification.findOne({
        customer: customerId,
        relatedPayment: p._id,
        type: 'emi_due_reminder',
      });
      if (!exists) {
        await Notification.create({
          customer: customerId,
          user: userId,
          title: 'EMI Due Soon',
          message: `Installment #${p.installmentNumber} of ₹${p.amount} is due on ${dueDateStr}.`,
          type: 'emi_due_reminder',
          relatedLoan: loanId,
          relatedPayment: p._id,
        });
      }
    }

    // 3. Payment confirmation (paid within last 7 days)
    if (p.status === 'paid' && p.paidDate && new Date(p.paidDate) >= sevenDaysAgo) {
      const exists = await Notification.findOne({
        customer: customerId,
        relatedPayment: p._id,
        type: 'payment_confirmation',
      });
      if (!exists) {
        await Notification.create({
          customer: customerId,
          user: userId,
          title: 'Payment Received',
          message: `₹${p.receivedAmount || p.amount} received for Installment #${p.installmentNumber}. Thank you!`,
          type: 'payment_confirmation',
          relatedLoan: loanId,
          relatedPayment: p._id,
        });
      }
    }
  }
}

module.exports = { generateLoanNotifications };
