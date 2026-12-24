// Retired unauthenticated prototype. Only authenticated merchant verification
// and the authenticated Android SMS ingestion endpoint may confirm payments.
const retired = (_req, res) => res.status(410).json({
  success: false,
  error: 'This legacy payment endpoint has been retired. Use /api/merchant/verify.'
});
export const initiatePayment = retired;
export const verifySms = retired;
export const getPaymentStatus = retired;
export const cancelPayment = retired;
