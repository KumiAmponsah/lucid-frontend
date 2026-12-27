import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidEmail, normalizeGhanaPhone, passwordProblem, todayInputValue } from '../../src/utils/validation/contact.js';

test('Ghana phone numbers are normalised to one format', () => {
  for (const value of ['0241234567', '024 123 4567', '+233 24 123 4567', '233241234567', '00233241234567']) {
    assert.equal(normalizeGhanaPhone(value), '+233241234567');
  }
});

test('invalid phone numbers are rejected', () => {
  for (const value of ['', null, 'abc', '12345', '024123456', '02412345678', '0941234567', '+44 7700 900123']) {
    assert.equal(normalizeGhanaPhone(value), null);
  }
});

test('email addresses need a name, a domain and no spaces', () => {
  assert.equal(isValidEmail(' ama@example.com '), true);
  for (const value of ['', 'ama', 'ama@example', 'ama @example.com', 'ama@example..com', '@example.com']) {
    assert.equal(isValidEmail(value), false);
  }
});

test('today uses the local calendar date', () => {
  assert.equal(todayInputValue(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('new passwords need length, letters, a number and a symbol', () => {
  assert.equal(passwordProblem('River-Lantern82', 'ama@example.com'), '');
  for (const value of ['', 'Short-1a', 'river-lantern82', 'RIVER-LANTERN82', 'River-Lantern', 'RiverLantern82', 'Mango-Bicycle47', 'Kwabena-Table82']) {
    assert.notEqual(passwordProblem(value, 'kwabena@example.com'), '');
  }
});
