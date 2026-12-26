# Bartwal Sweet Shop — development MVP
Node 22+, MongoDB Atlas replica set. From root run npm install. Copy server/.env.example to server/.env and fill every relevant key. Generate a random JWT secret (at least 32 characters). Run npm run seed -w server, then npm run dev:server, npm run dev:client and npm run dev:admin in separate terminals. Customer http://localhost:5173; admin http://localhost:5174. Admin seed requires ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters). Never commit secrets.

Seed data is illustrative: 16 sweets, 8 categories, approximate city centers (not shop addresses), placeholder prices, unverified ingredients/origins and zero stock. Branches are disabled by default. Confirm all data with the business before activating branches or setting stock. Publish approved policies using the admin editor.

Deploy server on Render (root server, npm install, npm start), client and admin on Vercel (separate roots, npm run build, dist). Replace placeholder Render host in both vercel.json files. Configure CORS and production environment variables. Test-mode Razorpay only. No deployment performed.

## Limitations / release blockers
This is an untested development MVP, not production-ready. Missing Google login, password reset/change, webhook and payment reconciliation/refunds, stock reservation before payment, verified reviews, signed image uploads, map picker, user/role editor, cancellation, full validation, complete seed catalog, policy content, full admin forms, tests, accessibility audit and live deployment. Payment capture can precede stock failure; do not accept real payments. OTP concurrency, session revocation, admin payload validation, CSRF and rate limiting need further security review. Free hosting is not a delivery SLA. No dependency installation or integration tests performed. Server syntax checked only.

## Extended development build
Includes 32 illustrative sweets, email password recovery, OTP resend and verified-purchase review API. Catalog origins, ingredients, prices and branch locations require shop verification. Review UI, Google login, map picker, signed uploads, payment webhook and production integration tests remain outstanding. Never use for real payments until audited.
