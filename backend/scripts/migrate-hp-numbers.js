const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Loan = require('../models/Loan');
const { normalizeHpNumber } = require('../utils/loanValidation');

const APPLY_CHANGES = process.argv.includes('--apply');

const migrateHpNumbers = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI environment variable is not set');
  }

  await mongoose.connect(process.env.MONGO_URI);
  const collection = Loan.collection;
  const records = await collection.find({}, { projection: { hpNumber: 1 } }).toArray();
  const invalidRecords = [];
  const duplicates = new Map();
  const normalizedRecords = [];

  records.forEach((record) => {
    const hpNumber = normalizeHpNumber(record.hpNumber);
    if (hpNumber === null) {
      invalidRecords.push({ id: record._id.toString(), value: record.hpNumber });
      return;
    }

    if (!duplicates.has(hpNumber)) duplicates.set(hpNumber, []);
    duplicates.get(hpNumber).push(record._id.toString());
    if (typeof record.hpNumber === 'string') {
      normalizedRecords.push({ _id: record._id, oldValue: record.hpNumber, hpNumber });
    }
  });

  const duplicateRecords = [...duplicates.entries()].filter(([, ids]) => ids.length > 1);
  if (invalidRecords.length || duplicateRecords.length) {
    if (invalidRecords.length) {
      console.error('HP numbers must contain positive whole-number digits:', invalidRecords);
    }
    if (duplicateRecords.length) {
      console.error('HP numbers collide after numeric conversion:', duplicateRecords);
    }
    throw new Error('Migration stopped without changes. Resolve the listed records, then retry.');
  }

  if (!APPLY_CHANGES) {
    console.log(`Dry run passed. ${normalizedRecords.length} HP number(s) are ready to convert.`);
    console.log('No data was changed. Run again with --apply to perform the migration.');
    return;
  }

  for (let offset = 0; offset < normalizedRecords.length; offset += 500) {
    const batch = normalizedRecords.slice(offset, offset + 500).map((record) => ({
      updateOne: {
        filter: { _id: record._id, hpNumber: record.oldValue },
        update: { $set: { hpNumber: record.hpNumber } },
      },
    }));
    await collection.bulkWrite(batch, { ordered: true });
  }

  console.log(`Converted ${normalizedRecords.length} HP number(s) to numeric values.`);
};

migrateHpNumbers()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
