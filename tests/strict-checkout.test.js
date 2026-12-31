import test from 'node:test';
import assert from 'node:assert/strict';
import { pendingMatchesPayment, findConflictingPendingMerchantVerification } from '../server/handlers/_merchant_verification.js';

const now = new Date('2026-12-31T08:00:00Z');
const pending = { strictCheckout: true, amount: 400, payer_number: '01712345678', transaction_id: 'ABCD12345', paymentStartedAt: now, expiresAt: new Date(now.getTime() + 30 * 60000) };
const payment = { amount: 400, payer_number: '+8801712345678', transaction_id: 'ABCD12345', receivedAt: now };
const match = (p, tx = p.transaction_id) => pendingMatchesPayment(pending, p, { amount: p.amount, payerNumber: p.payer_number, transactionId: tx, now });

test('strict checkout verifies reference, sender, amount and time together', () => {
  assert.equal(match(payment), true);
  assert.equal(match({ ...payment, payer_number: '01812345678' }), false);
  assert.equal(match({ ...payment, transaction_id: 'WRONG' }), false);
  assert.equal(match({ ...payment, amount: 1 }), false);
  assert.equal(match({ ...payment, receivedAt: new Date(now.getTime() - 60 * 60000) }), false);
  assert.equal(match({ ...payment, receivedAt: new Date(now.getTime() + 60 * 60000) }), false);
});
test('pending strict payment cannot be moved to a different order', async () => {
  const current = { websiteId: 'site', amount: 400, order_id: 'order1', payer_number: '01712345678', strictCheckout: true };
  const db = { collection: () => ({ findOne: async () => current }) };
  // transaction filter does not require a Mongo connection in this unit test.
  assert.equal(await findConflictingPendingMerchantVerification(db, { _id: 'site' }, 'ABCD12345', 400, { strictCheckout: true, orderId: 'order1', payerNumber: '01712345678' }), null);
  assert.equal(await findConflictingPendingMerchantVerification(db, { _id: 'site' }, 'ABCD12345', 400, { strictCheckout: true, orderId: 'order2', payerNumber: '01712345678' }), current);
});
