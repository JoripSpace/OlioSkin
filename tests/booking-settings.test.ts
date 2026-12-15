import assert from 'node:assert/strict';
import test from 'node:test';
import { parseStoredBookingSettings } from '../src/modules/shop/booking/domain.ts';

test('booking settings keep the consent text when refund rules were stored as a JSON string', () => {
  const rules = [{ daysBefore: 1, percent: 50 }, { daysBefore: 0, percent: 0 }];
  const asString = parseStoredBookingSettings(JSON.stringify({ consentText: '동의', notice: '', refundRules: JSON.stringify(rules) }));
  const asArray = parseStoredBookingSettings(JSON.stringify({ consentText: '동의', notice: '', refundRules: rules }));
  assert.equal(asString.consentText, '동의');
  assert.deepEqual(asString.refundRules, asArray.refundRules);
  assert.equal(parseStoredBookingSettings(JSON.stringify({ consentText: '동의', refundRules: '[broken' })).consentText, '');
});
