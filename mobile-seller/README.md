# HRS Basket seller & reseller app

One Expo app with an account-type picker, separate seller and reseller authentication,
and a dedicated React component for every workspace screen in `src/screens` (shared
catalogue, orders, dashboard and wallet components are in `src/components`).

## Run

```sh
npm ci
npm start
npm test
npm run export
```

Set `EXPO_PUBLIC_API_URL` to your backend's `/api` URL and
`EXPO_PUBLIC_STOREFRONT_URL` to your public storefront origin. The defaults use
HRS Basket's deployed backend and storefront; use a development backend and test
accounts for workflow testing. Native sessions use SecureStore; web preview tokens
are kept in sessionStorage. Wishlist and notification read status are device-local
and scoped to the account, matching the web's local-storage behavior.

## Available flows

- Role selection, login, seller email OTP registration, reseller registration,
  GST verification/certificate upload, password recovery and password changes.
- Seller product creation/editing and approval resubmission; images/video,
  variants, stock, taxes, costs, shipping, COD, return policy and SEO fields.
- Searchable orders, status/payment filters, item notes/dates, manual courier,
  ShipRocket dispatch/tracking/documents, return processing and settlement checks.
- Reseller catalogue, bounded margin selection, link preview and native sharing,
  saved products, available offers, earnings and referrals.
- Wallet funding through Razorpay/PayU with server-side verification,
  OTP-protected seller withdrawals, reseller withdrawals and activity history.
- KYC upload/preview, bank verification and IFSC lookup, profile settings,
  proof-backed address change requests with review history, support tickets with
  replies and image attachments, notifications, announcements, ratings and CSV reports.

PayU checkout requires closing the checkout and tapping its verification button after
payment. Razorpay verification runs automatically after checkout returns. Gateway
configuration, OTP delivery, KYC approval, courier eligibility and payout rules are
controlled by the backend. Reseller referral reward tracking is not enabled by the
existing backend; that screen shares a registration invitation, as the web does.

The backend change registers the existing seller return-processing controller at
`PATCH /api/sellers/orders/:orderId/items/:productId/return` behind `protectSeller`.
Deploy that route with the app for seller return actions to work.

## Verification

`npm test` checks API role routing, authentication, cancelled uploads, withdrawal
OTP payloads, margin validation, final earnings, return filtering, product validation,
and safe CSV generation. Expo exports verify bundling; live OTP, payment, courier,
file sharing and account approval flows still require device testing with configured
services and test accounts. No live payments or production account changes are
part of these checks.
