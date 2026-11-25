const test = require('node:test');
const assert = require('node:assert/strict');
const { validateFatherName } = require('../utils/customerName');

test('relationship name accepts full English and Tamil names', () => {
  assert.equal(validateFatherName('Rama Murthy'), true);
  assert.equal(validateFatherName('அருண் குமார்'), true);
  assert.equal(validateFatherName('  Anne-Marie O\'Neil  '), true);
});

test('relationship name rejects blank values and digits', () => {
  assert.equal(validateFatherName('   '), false);
  assert.equal(validateFatherName('Rama 123'), false);
});
