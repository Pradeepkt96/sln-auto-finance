const mongoose = require('mongoose');

const loanSchema = new mongoose.Schema(
  {
    hpNumber: {
      type: Number,
      required: true,
      unique: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'HP number must be a positive whole number',
      },
    },
    customerReference: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    guarantorReference: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
    },
    reloanFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Loan',
    },
    // Vehicle details
    vehicleNumber: {
      type: String,
      required: true,
    },
    make: {
      type: String,
      required: true, // e.g. Honda, TVS, Bajaj
    },
    vehicleModel: {
      type: String,
      required: true, // e.g. 01/2026
    },
    color: {
      type: String,
      default: '',
    },
    vehicleImage: {
      type: String,
      default: '',
    },
    // Loan details
    loanAmount: {
      type: Number,
      required: true,
    },
    interestRate: {
      type: Number,
      required: true, // Annual Interest Rate
    },
    installments: {
      type: Number,
      required: true, // Number of months
    },
    emiAmount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'closed', 'reloan', 'collection'],
      default: 'active',
    },
    hpaDate: {
      type: Date,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Loan', loanSchema);
