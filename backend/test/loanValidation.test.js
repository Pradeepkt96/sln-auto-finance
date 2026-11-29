const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeHpNumber } = require('../utils/loanValidation');

test('HP numbers normalize digit strings to positive safe integers', () => {
  assert.equal(normalizeHpNumber('123'), 123);
  assert.equal(normalizeHpNumber(123), 123);
  assert.equal(normalizeHpNumber('00123'), 123);
});

test('HP numbers reject non-integers, non-digits, zero, and unsafe values', () => {
  assert.equal(normalizeHpNumber(''), null);
  assert.equal(normalizeHpNumber('12.5'), null);
  assert.equal(normalizeHpNumber('12A'), null);
  assert.equal(normalizeHpNumber(0), null);
  assert.equal(normalizeHpNumber(Number.MAX_SAFE_INTEGER + 1), null);
});
