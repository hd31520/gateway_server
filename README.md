# Payment Gateway Server - Vercel + MongoDB

This project receives payment SMS data from your Android app, saves it in MongoDB, and provides:

- Admin dashboard for SMS payment records.
- Client register/login web app.
- Multiple website/domain support per client.
- Tk 60 monthly activation per domain.
- Merchant API verification by payer/sender number, exact amount, and checkout time.

## Run locally

```bash
npm install
npm start
```

Live server:

```text
https://payment-gateway-server-ten.vercel.app
```

## Environment variables

Add these in Vercel Project Settings > Environment Variables, and also in local `.env` if you run locally:

```text
MONGODB_URI
MONGODB_DB
JWT_SECRET
ADMIN_EMAIL
ADMIN_PASSWORD_HASH or ADMIN_PASSWORD
ADMIN_BKASH_NUMBER
ADMIN_NAGAD_NUMBER
CORS_ORIGINS
ALLOW_LEGACY_ANDROID_API_TOKEN
ANDROID_API_TOKEN
TRUST_LEGACY_ANDROID_ADMIN_SMS
```

Do not use values from `.env.example` directly. `JWT_SECRET` should be a long random string. In production, set `CORS_ORIGINS` to the exact client origins that may call the API, for example `https://client.example.com,https://admin.example.com`.

`ANDROID_API_TOKEN` is legacy-only and is ignored unless `ALLOW_LEGACY_ANDROID_API_TOKEN=true`. Do not enable it for normal merchant phones. If a legacy owner/admin Android submitter must still activate billing from gateway SMS records, also set `TRUST_LEGACY_ANDROID_ADMIN_SMS=true`; otherwise static-token SMS records cannot approve billing.

## Android SMS endpoint

The Android app logs in as a client and sends received payment SMS data here:

```text
POST /api/sms
```

Headers:

```text
Content-Type: application/json
Authorization: Bearer CLIENT_LOGIN_TOKEN
```

Client login token is the required path for merchant phones. Legacy static-token submission is disabled by default because it is not tied to a merchant account.

Body:

```json
{
  "sender": "bKash",
  "source_number": "16247",
  "payer_number": "01711112222",
  "amount": "500.00",
  "received_at": "2026-05-19T10:30:00.000Z",
  "raw_message": "You have received Tk 500.00 from 01711112222"
}
```

Provider references are optional. If no provider reference is present, the server creates an internal `AUTO-*` reference so the SMS record can still be stored uniquely.

Client sessions can be ended with:

```text
POST /api/client/logout
Authorization: Bearer CLIENT_LOGIN_TOKEN
```

Logout revokes the current login token on the server and the app clears its local session.

## Admin dashboard

Open `/`, choose Admin, and login with `ADMIN_USERNAME` and `ADMIN_PASSWORD`.

Admin can search payment records and mark them `verified` or `rejected`.

## Client dashboard

Open `/`, choose Client, then register or login.

Clients can:

- Add multiple websites/domains.
- Copy the API key for each domain.
- Submit a Tk 60 subscription payment reference to activate a domain for one month.
- Open `/checkout.html` to test a merchant checkout client.

The Tk 60 transaction must already exist in the `payments` collection from the Android SMS endpoint.

## Merchant payment popup verification API

Merchant websites start/confirm customer payments from a popup checkout and verify by sender number, exact amount, and payment time. Customer payment reference is not required for this flow:

```text
POST /api/merchant/verify
```

The included checkout client is available at:

```text
/checkout.html
```

Headers:

```text
Content-Type: application/json
X-API-Key: WEBSITE_API_KEY
```

Body:

```json
{
  "domain": "example.com",
  "payer_number": "01711112222",
  "amount": 500,
  "order_id": "ORDER-1001",
  "payment_time": "2026-05-19T10:30:00.000Z",
  "return_url": "https://shop.example.com/order/ORDER-1001"
}
```

Success response:

```json
{
  "success": true,
  "status": "verified",
  "verification": {
    "id": "verification_id",
    "payment_ref": "PAY-ORDER1001-2222-50000-MOCKREF",
    "payer_number": "01711112222",
    "amount": 500,
    "order_id": "ORDER-1001",
    "verifiedAt": "2026-04-28T00:00:00.000Z"
  }
}
```

Rules:

- The domain must be active with monthly Tk 60 paid.
- The API key must belong to that domain.
- `payer_number`, `amount`, and the payment time window must match an unused Android SMS payment. If the merchant verifies before the SMS arrives, the request is saved as `pending_sms` and is approved automatically when the matching Android SMS is uploaded.
- Merchant matching only uses SMS records uploaded by that merchant's own logged-in Android account. Admin/gateway SMS records and other merchants' SMS records are not eligible.
- A matched SMS/payment reference can only be used once.
- Manual acceptance is disabled by default. Only enable `ALLOW_MANUAL_MERCHANT_ACCEPT=true` if you intentionally accept the fraud risk.

## Deploy to Vercel

```bash
npm install
vercel login
vercel
```

Dashboard URL:

```text
https://YOUR-VERCEL-PROJECT.vercel.app
```

Android API URL:

```text
https://YOUR-VERCEL-PROJECT.vercel.app/api/sms
```

Merchant verify URL:

```text
https://YOUR-VERCEL-PROJECT.vercel.app/api/merchant/verify
```

## Security notes

- Do not publish `JWT_SECRET`, legacy `ANDROID_API_TOKEN`, or website API keys publicly.
- The Android app does not show the gateway API URL in its UI, and it must not embed `ANDROID_API_TOKEN`; users login with client tokens instead.
- Use a long random `JWT_SECRET`.
- Prefer `ADMIN_PASSWORD_HASH` over a plain `ADMIN_PASSWORD`.
- Do not commit real `.env` values or MongoDB credentials.
- Keep merchant verification on the merchant server when possible; browser checkout demos expose website API keys.
- Merchant verification should ideally be called from the merchant server, not public browser JavaScript.
- Make sure users consent to SMS access and data forwarding.

### Karkhana Manager integration

Use the server-to-server merchant verification API. Fetch wallet configuration
with GET /api/merchant/verify?config=1&domain=karkhana.shop and the merchant
X-API-Key header. Submit the transaction ID, authoritative amount and a stable
unique order ID with POST /api/merchant/verify. Accept only SMS-verified
responses whose transaction, amount and order match the local checkout.
Pending SMS is not a failed payment; check the original request or receipt again.
The unauthenticated prototype /api/payment/gateway/* is retired (HTTP 410).

The legacy hosted widget still requires a merchant key in the browser; use a
backend-only integration for production, as Karkhana does. The widget now puts
the key in a URL fragment rather than the request URL and does not persist it,
but a public checkout should ultimately use a short-lived checkout token.
