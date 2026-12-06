import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDisplayDate, toDisplayInputDate } from '../src/utils/dateUtils.js';

test('parses loan dates in dd/mm/yyyy and compact ddmmyyyy order', () => {
  assert.equal(parseDisplayDate('05/04/2026'), '2026-04-05');
  assert.equal(parseDisplayDate('05042026'), '2026-04-05');
});

test('formats existing ISO loan dates without changing their calendar day', () => {
  assert.equal(toDisplayInputDate('2026-04-05T00:00:00.000Z'), '05/04/2026');
});

test('rejects invalid compact loan dates', () => {
  assert.equal(parseDisplayDate('32042026'), '');
  assert.equal(parseDisplayDate('0504202'), '');
});
