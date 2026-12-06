const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    slNo: {
      type: Number,
      unique: true,
      sparse: true,
    },
    name: {
      type: String,
      required: false,
    },
    firstName: {
      type: String,
      required: false,
    },
    initial: {
      type: String,
      required: false,
      maxlength: 1,
    },
    fatherName: {
      type: String,
      required: false,
    },
    relationType: {
      type: String,
      enum: ['S/O', 'W/O', 'C/O'],
      default: 'S/O',
    },
    mobile: {
      type: String,
      required: true,
    },
    altMobile: {
      type: String,
      required: false,
    },
    address: {
      type: String,
      required: true,
    },
    location: {
      state: { type: String, trim: true, maxlength: 120 },
      district: { type: String, trim: true, maxlength: 120 },
      taluk: { type: String, trim: true, maxlength: 120 },
      revenueVillage: { type: String, trim: true, maxlength: 120 },
      villagePanchayat: { type: String, trim: true, maxlength: 120 },
      landmark: { type: String, trim: true, maxlength: 160 },
      streetLocality: { type: String, trim: true, maxlength: 160 },
    },
    subRole: {
      type: String,
      enum: ['vehicle_owner', 'guarantor'],
      default: 'vehicle_owner',
    },
    // Photo URL stored after Cloudinary upload
    photoUrl: {
      type: String,
      required: false,
    },
    // Cloudinary public id for the uploaded image (useful for deletions/updates)
    photoPublicId: {
      type: String,
      required: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    locationConsent: {
      granted: { type: Boolean, default: false },
      consentedAt: { type: Date },
    },
    lastLocation: {
      latitude: { type: Number },
      longitude: { type: Number },
      accuracy: { type: Number },
      capturedAt: { type: Date },
    },
    locationHistory: [
      {
        latitude: { type: Number, required: true },
        longitude: { type: Number, required: true },
        accuracy: { type: Number },
        capturedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Customer', customerSchema);
