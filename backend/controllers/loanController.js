const Loan = require('../models/Loan');
const Payment = require('../models/Payment');
const Customer = require('../models/Customer');
const mongoose = require('mongoose');
const {
  getLoanFinancialValidationError,
  normalizeHpNumber,
  getPaymentFinancialValidationError,
  derivePaymentStatus,
} = require('../utils/loanValidation');
const { LOCATION_FIELDS } = require('../utils/customerLocation');

const validateGuarantor = async (guarantorReference, customerReference) => {
  if (!guarantorReference) return;

  if (customerReference?.toString() === guarantorReference.toString()) {
    const error = new Error('Vehicle owner and guarantor must be different customers');
    error.statusCode = 400;
    throw error;
  }

  const guarantor = await Customer.findById(guarantorReference);
  if (!guarantor) {
    const error = new Error('Selected guarantor must be an existing customer');
    error.statusCode = 400;
    throw error;
  }
};

// @desc    Get all loans (with optional search/filter)
// @route   GET /loans
// @access  Private
const getLoans = async (req, res) => {
  try {
    const { hpNumber, hpaDate, customer, vehicleNumber, status, sortBy, sortOrder, page, pageSize } = req.query;
    const query = {};
    const parsedPage = parseInt(page, 10);
    const parsedPageSize = parseInt(pageSize, 10);
    const effectivePage = !isNaN(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const effectivePageSize = Number.isInteger(parsedPageSize) && parsedPageSize > 0 ? parsedPageSize : 10;
    const skip = (effectivePage - 1) * effectivePageSize;
    const shouldPaginate = !isNaN(parsedPage) || !isNaN(parsedPageSize);

    if (status && ['active', 'closed', 'reloan', 'collection'].includes(status)) {
      query.status = status;
    }

    if (hpNumber && hpNumber.trim()) {
      const escapedHpNumber = hpNumber.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$expr = {
        $regexMatch: {
          input: { $ifNull: [{ $toString: '$hpNumber' }, ''] },
          regex: escapedHpNumber,
        },
      };
    }

    if (vehicleNumber && vehicleNumber.trim()) {
      const term = vehicleNumber.trim();
      query.$or = [
        { vehicleNumber: { $regex: term, $options: 'i' } },
        { make: { $regex: term, $options: 'i' } },
        { vehicleModel: { $regex: term, $options: 'i' } },
      ];
    }

    const customerMatch = customer && customer.trim()
      ? {
          $or: [
            { 'customerReference.name': { $regex: customer.trim(), $options: 'i' } },
            { 'customerReference.firstName': { $regex: customer.trim(), $options: 'i' } },
            { 'customerReference.initial': { $regex: customer.trim(), $options: 'i' } },
            { 'customerReference.fatherName': { $regex: customer.trim(), $options: 'i' } },
            { 'customerReference.mobile': { $regex: customer.trim(), $options: 'i' } },
            { 'customerReference.address': { $regex: customer.trim(), $options: 'i' } },
            ...LOCATION_FIELDS.map((field) => ({
              [`customerReference.location.${field}`]: { $regex: customer.trim(), $options: 'i' },
            })),
          ],
        }
      : null;

    const hpaDateMatch = hpaDate && hpaDate.trim()
      ? {
          hpaDateDisplay: { $regex: hpaDate.trim() },
        }
      : null;

    const sortDirection = sortOrder === 'asc' ? 1 : -1;
    const allowedSortFields = ['loanAmount', 'emiAmount', 'installments', 'createdAt', 'hpNumber', 'hpaDate', 'status'];
    const sortField = sortBy === 'customerReference'
      ? 'customerReference.firstName'
      : (allowedSortFields.includes(sortBy) ? sortBy : 'hpNumber');

    const lookupStages = [
      {
        $lookup: {
          from: 'customers',
          localField: 'customerReference',
          foreignField: '_id',
          as: 'customerReference',
          pipeline: [
            {
              $project: {
                name: 1,
                firstName: 1,
                initial: 1,
                fatherName: 1,
                mobile: 1,
                address: 1,
                location: 1,
                photoUrl: 1,
              },
            },
          ],
        },
      },
      {
        $lookup: {
          from: 'customers',
          localField: 'guarantorReference',
          foreignField: '_id',
          as: 'guarantorReference',
          pipeline: [
            {
              $project: {
                name: 1,
                firstName: 1,
                initial: 1,
                fatherName: 1,
                mobile: 1,
                subRole: 1,
                photoUrl: 1,
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: '$customerReference',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $unwind: {
          path: '$guarantorReference',
          preserveNullAndEmptyArrays: true,
        },
      },
    ];

    const requiresJoinedFields = Boolean(customerMatch || hpaDateMatch || sortField === 'customerReference.firstName');
    let totalRecords;
    if (customerMatch || hpaDateMatch) {
      const countPipeline = [
        { $match: query },
        ...lookupStages,
        {
          $addFields: {
            hpaDateDisplay: {
              $cond: [
                { $ifNull: ['$hpaDate', false] },
                { $dateToString: { format: '%d/%m/%Y', date: '$hpaDate' } },
                '',
              ],
            },
          },
        },
        ...(customerMatch ? [{ $match: customerMatch }] : []),
        ...(hpaDateMatch ? [{ $match: hpaDateMatch }] : []),
        { $count: 'total' },
      ];
      const totalCountResult = await Loan.aggregate(countPipeline).collation({ locale: 'en_US', numericOrdering: true });
      totalRecords = totalCountResult.length > 0 ? totalCountResult[0].total : 0;
    } else {
      totalRecords = await Loan.countDocuments(query);
    }

    const pipeline = [{ $match: query }];
    const pipelineSortField = sortField === 'hpNumber' ? 'hpNumberSort' : sortField;
    if (sortField === 'hpNumber') {
      pipeline.push({
        $addFields: {
          hpNumberSort: {
            $convert: { input: '$hpNumber', to: 'long', onError: null, onNull: null },
          },
        },
      });
    }
    if (!requiresJoinedFields) {
      pipeline.push({ $sort: { [pipelineSortField]: sortDirection, _id: 1 } });
      if (shouldPaginate) {
        pipeline.push({ $skip: skip }, { $limit: effectivePageSize });
      }
    }
    pipeline.push(...lookupStages);
    pipeline.push({
      $addFields: {
        hpaDateDisplay: {
          $cond: [
            { $ifNull: ['$hpaDate', false] },
            { $dateToString: { format: '%d/%m/%Y', date: '$hpaDate' } },
            '',
          ],
        },
      },
    });

    if (customerMatch) pipeline.push({ $match: customerMatch });
    if (hpaDateMatch) pipeline.push({ $match: hpaDateMatch });

    if (requiresJoinedFields) {
      pipeline.push({ $sort: { [pipelineSortField]: sortDirection, _id: 1 } });
    }
    if (shouldPaginate && requiresJoinedFields) {
      pipeline.push(
        { $skip: skip },
        { $limit: effectivePageSize }
      );
    }

    pipeline.push(
      {
        $lookup: {
          from: 'loans',
          let: { sourceLoanId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$reloanFrom', '$$sourceLoanId'] },
                    { $eq: ['$status', 'active'] },
                  ],
                },
              },
            },
            { $limit: 1 },
            { $project: { _id: 1 } },
          ],
          as: 'activeReloanChildren',
        },
      },
      {
        $addFields: {
          hasActiveReloan: { $gt: [{ $size: '$activeReloanChildren' }, 0] },
        },
      },
      { $project: { hpaDateDisplay: 0, activeReloanChildren: 0, hpNumberSort: 0 } }
    );

    const loans = await Loan.aggregate(pipeline).collation({ locale: 'en_US', numericOrdering: true });
    if (!shouldPaginate) {
      return res.json(loans);
    }

    res.json({
      items: loans,
      meta: {
        page: effectivePage,
        pageSize: effectivePageSize,
        totalPages: Math.ceil(totalRecords / effectivePageSize),
        totalRecords,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getVehicleMakes = async (req, res) => {
  try {
    const makes = await Loan.distinct('make');
    res.json(makes.filter((make) => typeof make === 'string' && make.trim()));
  } catch (error) {
    console.error('Failed to fetch vehicle makes:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Create a new loan
// @route   POST /loans
// @access  Private
const createLoan = async (req, res) => {
  const {
    hpNumber, customerReference, guarantorReference,
    vehicleNumber, make, vehicleModel, color,
    loanAmount, interestRate, installments, emiAmount, hpaDate, reloanFrom,
  } = req.body;

  const normalizedHpNumber = normalizeHpNumber(hpNumber);
  if (normalizedHpNumber === null) {
    return res.status(400).json({ message: 'HP number must be a positive whole number' });
  }

  if (!hpaDate) {
    return res.status(400).json({ message: 'HPA Date is required' });
  }

  const financialError = getLoanFinancialValidationError({
    loanAmount,
    interestRate,
    installments,
    emiAmount,
  });
  if (financialError) {
    return res.status(400).json({ message: financialError });
  }

  // Validate vehicle number format
  const vehicleRegex = /^[A-Z]{2}[0-9]{2}[A-Z]{1,3}[0-9]{4}$/;
  if (!vehicleNumber || !vehicleRegex.test(vehicleNumber.toUpperCase())) {
    return res.status(400).json({ message: 'Invalid vehicle number. Use format like TN24BB3313.' });
  }

  try {
    await validateGuarantor(guarantorReference, customerReference);
    if (reloanFrom) {
      if (!mongoose.Types.ObjectId.isValid(reloanFrom)) {
        return res.status(400).json({ message: 'Invalid source loan for reloan' });
      }

      const sourceLoan = await Loan.findById(reloanFrom).select('_id reloanFrom status');
      if (!sourceLoan) {
        return res.status(404).json({ message: 'Source loan not found' });
      }
      if (sourceLoan.status === 'reloan') {
        return res.status(409).json({ message: 'This loan has already been reloaned' });
      }

      const activeReloan = await Loan.findOne({ reloanFrom, status: 'active' }).select('_id');
      if (activeReloan) {
        return res.status(409).json({ message: 'An active reloan already exists for this loan' });
      }
    }

    const loan = await Loan.create({
      hpNumber: normalizedHpNumber,
      customerReference,
      guarantorReference,
      reloanFrom: reloanFrom || undefined,
      vehicleNumber: vehicleNumber.toUpperCase(),
      make,
      vehicleModel,
      color: color || '',
      loanAmount,
      interestRate,
      installments,
      emiAmount,
      status: 'active',
      hpaDate: hpaDate ? new Date(hpaDate) : undefined,
    });

    console.log('Loan created successfully:', loan._id);

    // Auto-generate pending payments for each installment
    const paymentDocs = [];
    let currentDate = new Date(hpaDate);
    for (let i = 1; i <= installments; i++) {
      let dueDate = new Date(currentDate);
      dueDate.setMonth(dueDate.getMonth() + i);

      paymentDocs.push({
        loanReference: loan._id,
        installmentNumber: i,
        dueDate: dueDate,
        amount: emiAmount,
        status: 'pending',
      });
    }

    await Payment.insertMany(paymentDocs);
    console.log('Payments generated:', paymentDocs.length);

    if (reloanFrom) {
      const sourceUpdate = await Loan.updateOne(
        { _id: reloanFrom, status: { $ne: 'reloan' } },
        { $set: { status: 'reloan' } }
      );
      if (sourceUpdate.matchedCount !== 1) {
        await Payment.deleteMany({ loanReference: loan._id });
        await Loan.findByIdAndDelete(loan._id);
        return res.status(409).json({ message: 'This loan has already been reloaned' });
      }
    }

    res.status(201).json(loan);
  } catch (error) {
    console.error('Loan Creation Error:', error);
    if (error.code === 11000) {
      return res.status(409).json({ message: 'HP number already exists' });
    }
    res.status(error.statusCode || 500).json({ message: error.message || 'Server error creating loan' });
  }
};

// @desc    Update loan status (admin only)
// @route   PUT /loans/:id/status
// @access  Private
const updateLoanStatus = async (req, res) => {
  const { status } = req.body;
  const allowedStatuses = ['active', 'closed', 'reloan', 'collection'];

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid status value' });
  }

  try {
    const currentLoan = await Loan.findById(req.params.id).select('status');
    if (!currentLoan) {
      return res.status(404).json({ message: 'Loan not found' });
    }
    if (currentLoan.status === 'reloan' && status !== 'reloan') {
      return res.status(409).json({ message: 'A reloaned loan status cannot be changed' });
    }

    const loan = await Loan.findByIdAndUpdate(
      req.params.id,
      { status },
      { returnDocument: 'after', runValidators: true }
    ).populate('customerReference', 'name firstName initial fatherName mobile photoUrl');

    if (!loan) {
      return res.status(404).json({ message: 'Loan not found' });
    }

    res.json(loan);
  } catch (error) {
    console.error('Update Loan Status Error:', error);
    res.status(500).json({ message: error.message || 'Server error updating loan status' });
  }
};

// @desc    Update loan details
// @route   PUT /loans/:id
// @access  Private
const updateLoan = async (req, res) => {
  try {
    const { id } = req.params;
    const loan = await Loan.findById(id);
    if (!loan) {
      return res.status(404).json({ message: 'Loan not found' });
    }
    if (loan.status === 'reloan' && req.body.status !== undefined && req.body.status !== 'reloan') {
      return res.status(409).json({ message: 'A reloaned loan status cannot be changed' });
    }

    const normalizedHpNumber = req.body.hpNumber === undefined
      ? undefined
      : normalizeHpNumber(req.body.hpNumber);
    if (req.body.hpNumber !== undefined && normalizedHpNumber === null) {
      return res.status(400).json({ message: 'HP number must be a positive whole number' });
    }

    const oldHpaTime    = loan.hpaDate     ? new Date(loan.hpaDate).getTime() : 0;
    const oldInstallments = loan.installments;
    const oldEmiAmount  = loan.emiAmount;

    const financialError = getLoanFinancialValidationError({
      loanAmount: req.body.loanAmount === undefined ? loan.loanAmount : req.body.loanAmount,
      interestRate: req.body.interestRate === undefined ? loan.interestRate : req.body.interestRate,
      installments: req.body.installments === undefined ? loan.installments : req.body.installments,
      emiAmount: req.body.emiAmount === undefined ? loan.emiAmount : req.body.emiAmount,
    });
    if (financialError) {
      return res.status(400).json({ message: financialError });
    }

    const validStatuses = ['active', 'closed', 'reloan', 'collection'];
    if (req.body.status !== undefined && !validStatuses.includes(req.body.status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    await validateGuarantor(
      req.body.guarantorReference,
      req.body.customerReference || loan.customerReference
    );

    // Update fields from req.body
    const fieldsToUpdate = [
      'hpNumber', 'customerReference', 'guarantorReference', 'vehicleNumber', 'make',
      'vehicleModel', 'color', 'loanAmount', 'interestRate',
      'installments', 'emiAmount', 'status', 'hpaDate',
    ];

    fieldsToUpdate.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'hpaDate') {
          if (req.body[field]) loan[field] = new Date(req.body[field]);
        } else if (field === 'hpNumber') {
          loan[field] = normalizedHpNumber;
        } else if (field === 'vehicleNumber') {
          loan[field] = req.body[field].toUpperCase();
        } else {
          loan[field] = req.body[field];
        }
      }
    });

    await loan.save();
    console.info('Loan updated', {
      actorId: req.user._id,
      loanId: loan._id,
      changedFields: Object.keys(req.body),
    });

    const newHpaTime         = loan.hpaDate ? new Date(loan.hpaDate).getTime() : 0;
    const installmentsChanged = Number(loan.installments) !== Number(oldInstallments);
    const hpaChanged          = newHpaTime !== oldHpaTime && !!loan.hpaDate;
    const emiChanged          = Number(loan.emiAmount) !== Number(oldEmiAmount);

    if (installmentsChanged && loan.hpaDate) {
      // Installments count changed — delete unpaid payment rows and regenerate
      await Payment.deleteMany({
        loanReference: loan._id,
        status: { $in: ['pending', 'overdue'] },
      });

      const paidPayments = await Payment.find({
        loanReference: loan._id,
        status: { $in: ['paid', 'partially_paid'] },
      });
      const paidNumbers = new Set(paidPayments.map(p => p.installmentNumber));

      const newPaymentDocs = [];
      const baseDate = new Date(loan.hpaDate);
      for (let i = 1; i <= loan.installments; i++) {
        if (paidNumbers.has(i)) continue;
        const dueDate = new Date(baseDate);
        dueDate.setMonth(dueDate.getMonth() + i);
        newPaymentDocs.push({
          loanReference: loan._id,
          installmentNumber: i,
          dueDate,
          amount: loan.emiAmount,
          status: 'pending',
        });
      }
      if (newPaymentDocs.length > 0) await Payment.insertMany(newPaymentDocs);

    } else if (hpaChanged || emiChanged) {
      // Update due dates and/or emi amount on all unpaid (pending + overdue) payments
      const unpaidPayments = await Payment.find({
        loanReference: loan._id,
        status: { $in: ['pending', 'overdue'] },
      });

      const updatePromises = unpaidPayments.map(p => {
        const updateFields = {};
        if (hpaChanged) {
          const resetDate = new Date(loan.hpaDate);
          resetDate.setMonth(resetDate.getMonth() + p.installmentNumber);
          updateFields.dueDate = resetDate;
        }
        if (emiChanged) updateFields.amount = loan.emiAmount;
        return Payment.findByIdAndUpdate(p._id, updateFields);
      });

      await Promise.all(updatePromises);
    }

    const updatedLoan = await Loan.findById(loan._id).populate('customerReference', 'name firstName initial fatherName mobile photoUrl');
    res.json(updatedLoan);
  } catch (error) {
    console.error('Loan Update Error:', error);
    if (error.code === 11000) {
      return res.status(409).json({ message: 'HP number already exists' });
    }
    res.status(error.statusCode || 500).json({ message: error.message || 'Server error updating loan' });
  }
};

// @desc    Delete loan (Admin restricted)
// @route   DELETE /loans/:id
// @access  Private
const deleteLoan = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admin can delete loans' });
    }

    const loan = await Loan.findByIdAndDelete(req.params.id);

    if (!loan) {
      return res.status(404).json({ message: 'Loan not found' });
    }

    // Delete associated payments
    await Payment.deleteMany({ loanReference: req.params.id });

    res.json({ message: 'Loan and associated payments deleted successfully' });
  } catch (error) {
    console.error('Loan Delete Error:', error);
    res.status(500).json({ message: error.message || 'Server error deleting loan' });
  }
};

// @desc    Get loan payments (installments)
// @route   GET /loans/:id/payments
// @access  Private
const getLoanPayments = async (req, res) => {
  try {
    const payments = await Payment.find({ loanReference: req.params.id }).sort('installmentNumber');
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching payments' });
  }
};

// @desc    Update payment (record receipt)
// @route   PUT /loans/payments/:id
// @access  Private
const updatePayment = async (req, res) => {
  const { receivedAmount, receiptNo, paymentMode, penalty, collectionCharges, collectionChargesEnabled, paidDate } = req.body;

  try {
    const currentPayment = await Payment.findById(req.params.id);
    if (!currentPayment) {
      return res.status(404).json({ message: 'Payment record not found' });
    }
    const financialError = getPaymentFinancialValidationError({
      receivedAmount,
      penalty,
      collectionCharges,
    });
    if (financialError) {
      return res.status(400).json({ message: financialError });
    }

    const paymentReceived = receivedAmount === undefined ? currentPayment.receivedAmount : receivedAmount;
    const derivedStatus = derivePaymentStatus(paymentReceived, currentPayment.amount, currentPayment.status);
    currentPayment.receivedAmount = paymentReceived;
    if (receiptNo !== undefined) currentPayment.receiptNo = receiptNo;
    if (paymentMode !== undefined) currentPayment.paymentMode = paymentMode;
    if (penalty !== undefined) currentPayment.penalty = penalty;
    if (collectionCharges !== undefined) currentPayment.collectionCharges = collectionCharges;
    if (collectionChargesEnabled !== undefined) currentPayment.collectionChargesEnabled = collectionChargesEnabled;
    currentPayment.status = derivedStatus;
    if (paidDate !== undefined) {
      const parsedPaidDate = new Date(paidDate);
      if (Number.isNaN(parsedPaidDate.getTime())) {
        return res.status(400).json({ message: 'Invalid paid date' });
      }
      currentPayment.paidDate = parsedPaidDate;
    } else if (paymentReceived > 0) {
      currentPayment.paidDate = new Date();
    } else {
      currentPayment.paidDate = undefined;
    }
    const payment = await currentPayment.save();

    console.info('Payment updated', {
      actorId: req.user._id,
      paymentId: payment._id,
      changedFields: Object.keys(req.body).filter((field) => field !== 'status'),
      status: payment.status,
    });
    res.json(payment);
  } catch (error) {
    console.error('Payment Update Error:', error);
    res.status(500).json({ message: 'Server error updating payment' });
  }
};

// @desc    Recalculate all unpaid payment due dates from a given first due date
// @route   PUT /loans/:id/recalculate-dues
// @access  Private
const recalculateDueDates = async (req, res) => {
  try {
    const { firstDueDate } = req.body;
    if (!firstDueDate) return res.status(400).json({ message: 'firstDueDate is required' });

    const baseDate = new Date(firstDueDate);
    if (isNaN(baseDate.getTime())) return res.status(400).json({ message: 'Invalid firstDueDate' });

    // All unpaid payments sorted by installment number
    const unpaidPayments = await Payment.find({
      loanReference: req.params.id,
      status: { $in: ['pending', 'overdue'] },
    }).sort({ installmentNumber: 1 });

    if (unpaidPayments.length === 0) {
      const allPayments = await Payment.find({ loanReference: req.params.id }).sort({ installmentNumber: 1 });
      return res.json(allPayments);
    }

    const updatePromises = unpaidPayments.map((p, idx) => {
      const dueDate = new Date(baseDate);
      dueDate.setMonth(baseDate.getMonth() + idx); // 0-based offset per slot
      return Payment.findByIdAndUpdate(p._id, { dueDate }, { returnDocument: 'after' });
    });

    await Promise.all(updatePromises);

    const allPayments = await Payment.find({ loanReference: req.params.id }).sort({ installmentNumber: 1 });
    res.json(allPayments);
  } catch (error) {
    console.error('Recalculate Due Dates Error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

module.exports = {
  getLoans,
  getVehicleMakes,
  createLoan,
  updateLoanStatus,
  updateLoan,
  deleteLoan,
  getLoanPayments,
  updatePayment,
  recalculateDueDates,
};
