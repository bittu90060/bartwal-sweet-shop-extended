# Bartwal Sweet Shop — Full Stack E-Commerce Platform

A modern MERN stack e-commerce application for an Indian sweet shop, featuring a responsive customer storefront, administration dashboard, branch management, inventory management, authentication and online ordering.

## Live Deployment

| Application | URL |
|---|---|
| Customer Store | [Visit Store](https://bartwal-sweet-shop-extended-e7zg.vercel.app) |
| Admin Dashboard | [Admin Panel](https://bartwal-sweet-shop-extended-uuql.vercel.app) |
| Backend API | [Render Backend](https://bartwal-sweet-shop-extended.onrender.com) |
| API Health | [Health Status](https://bartwal-sweet-shop-extended.onrender.com/api/v1/health) |
| Source Code | [GitHub Repository](https://github.com/bittu90060/bartwal-sweet-shop-extended) |

## Project Overview

Bartwal Sweet Shop provides an integrated digital shopping experience for customers and a centralized management platform for administrators and branch managers.

The application follows a monorepo architecture with independently deployable customer, admin and backend applications.

## Features

### Customer Storefront

- Responsive and modern shopping interface
- Product browsing and category filters
- Product search and detailed product information
- Shopping cart and quantity management
- Customer registration and email OTP verification
- Email and password authentication
- Google authentication using Firebase
- Password recovery
- Customer profile management
- Location-based delivery availability
- Interactive map-based address selection
- Razorpay test-mode checkout
- Order history and tracking
- Verified-purchase review functionality

### Administration Dashboard

- Secure staff authentication
- Role-based access control
- Administrator and branch manager roles
- Dashboard statistics
- Product and category management
- Cloudinary image uploads
- Branch management
- Branch-specific inventory management
- Order management
- Customer management
- Website policy management

### Backend and Security

- RESTful API architecture
- JWT authentication
- Refresh token rotation
- HTTP-only session cookies
- Password hashing using bcrypt
- Email OTP delivery using Brevo
- Firebase Admin token verification
- Request validation
- CORS configuration
- Helmet security headers
- API and authentication rate limiting
- Razorpay payment signature verification
- Payment webhook verification
- Atomic inventory updates
- Duplicate payment protection
- Database health monitoring
- Graceful shutdown handling
- Isolated integration testing

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js, Vite |
| Styling | CSS, Tailwind CSS |
| Routing | React Router |
| Icons | Lucide React |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | JWT, Firebase |
| Email Service | Brevo |
| Image Storage | Cloudinary |
| Payment Gateway | Razorpay Test Mode |
| Maps | Leaflet, OpenStreetMap |
| Testing | Node.js Test Runner, Playwright |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Version Control | Git, GitHub |

## System Architecture

```text
Customer Store (Vercel)
          |
          | HTTPS / REST API
          |
          v
Express Backend (Render) <--- Admin Dashboard (Vercel)
          |
          +--- MongoDB Atlas
          +--- Firebase Authentication
          +--- Brevo Email Service
          +--- Cloudinary Image Storage
          +--- Razorpay Test Payments
```

Both frontend applications use Vercel API rewrites to communicate with the deployed Render backend.

## Project Structure

```text
bartwal-sweet-shop-extended/
|
|-- client/
|   |-- public/
|   |-- src/
|   |-- package.json
|   |-- vite.config.js
|   `-- vercel.json
|
|-- admin/
|   |-- public/
|   |-- src/
|   |-- package.json
|   |-- vite.config.js
|   `-- vercel.json
|
|-- server/
|   |-- src/
|   |-- scripts/
|   |-- tests/
|   |-- package.json
|   `-- .env.example
|
|-- frontend-tests/
|-- .gitignore
|-- package.json
|-- package-lock.json
|-- TECH_NOTES.md
`-- README.md
```

## Local Installation

### Prerequisites

- Node.js 22 or newer
- npm
- Git
- MongoDB Atlas account
- Firebase project
- Brevo account
- Cloudinary account
- Razorpay test account

### Clone Repository

```bash
git clone https://github.com/bittu90060/bartwal-sweet-shop-extended.git
cd bartwal-sweet-shop-extended
npm install
```

### Backend Environment Variables

Create `server/.env` using `server/.env.example` as the reference.

```env
NODE_ENV=development
PORT=5000

MONGODB_URI=your_mongodb_connection_string

JWT_SECRET=your_secure_random_secret

CORS_ORIGINS=http://localhost:5173,http://localhost:5174

ADMIN_EMAIL=your_admin_email
ADMIN_PASSWORD=your_secure_admin_password

BREVO_KEY=your_brevo_api_key
BREVO_SENDER=your_verified_sender

RAZORPAY_KEY_ID=your_test_key_id
RAZORPAY_SECRET=your_test_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

FIREBASE_PROJECT_ID=your_firebase_project_id
GOOGLE_APPLICATION_CREDENTIALS=path_to_private_service_account_file
```

Use the actual environment template and application configuration to identify any additional required variables.

Generate a secure JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Customer Environment Variables

Create `client/.env`:

```env
VITE_FIREBASE_API_KEY=your_firebase_web_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_firebase_auth_domain
VITE_FIREBASE_PROJECT_ID=your_firebase_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_FIREBASE_MEASUREMENT_ID=your_measurement_id
```

Obtain these values from Firebase Project Settings.

Never include backend credentials in frontend environment variables.

### Seed Development Database

```bash
npm run seed
```

Only run the seed command against an intended development database. Do not reseed an existing production database without reviewing the seed operations.

### Start Backend

```bash
npm run dev:server
```

### Start Customer Application

Open a separate terminal:

```bash
npm run dev:client
```

### Start Admin Application

Open another terminal:

```bash
npm run dev:admin
```

| Service | Local URL |
|---|---|
| Customer | http://localhost:5173 |
| Admin | http://localhost:5174 |
| Backend | http://localhost:5000 |
| Health API | http://localhost:5000/api/v1/health |

## Automated Testing

The application includes backend regression tests, frontend browser tests, authenticated API tests, administrator tests, branch manager tests and atomic payment tests.

### Recorded Test Results

| Test Suite | Passed | Failed |
|---|---:|---:|
| Backend regression | 102 | 0 |
| Frontend browser | 42 | 0 |
| Authenticated API | 56 | 0 |
| Admin integration | 19 | 0 |
| Manager integration | 12 | 0 |
| Atomic payment | 6 | 0 |

**Total successful test executions: 237**

The backend regression run included 59 conditionally skipped tests. Dedicated integration suites were subsequently executed with their required configuration.

These are recorded development test results, not a guarantee of future test outcomes or a formal security certification.

### Backend Tests

```bash
npm run test:server
```

### Frontend Tests

Start the customer and admin development servers before running:

```bash
npm run test:frontend
```

### Webhook Tests

```bash
npm run test:webhook
```

### Integration Tests

Configure `server/.env.test` with an isolated test database and dedicated test accounts.

```bash
npm run seed:test
npm run test:integration:auto
```

The automatic integration runner starts a fresh test backend, executes the integration suites and stops the backend process.

Never use production credentials or production customer data for integration testing.

### Dependency Security

```bash
npm audit
npm audit --omit=dev
```

The recorded dependency audit after the MongoDB dependency upgrade reported zero known vulnerabilities.

## Production Build

```bash
npm run build
```

Individual builds:

```bash
npm run build:client
npm run build:admin
```

## Deployment

### Render Backend

| Setting | Value |
|---|---|
| Root Directory | server |
| Build Command | npm install |
| Start Command | npm start |
| Environment | production |
| Health Check Path | /api/v1/health |

Configure backend environment variables through the Render dashboard.

Store Firebase service account credentials securely as a secret file rather than committing them to GitHub.

### Vercel Customer Application

| Setting | Value |
|---|---|
| Root Directory | client |
| Framework | Vite |
| Install Command | npm install |
| Build Command | npm run build |
| Output Directory | dist |

Add the Firebase frontend configuration through Vercel Environment Variables and redeploy.

### Vercel Admin Application

| Setting | Value |
|---|---|
| Root Directory | admin |
| Framework | Vite |
| Install Command | npm install |
| Build Command | npm run build |
| Output Directory | dist |

### API Rewrites

Both frontend applications contain a `vercel.json` configuration:

```json
{
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://bartwal-sweet-shop-extended.onrender.com/api/:path*"
    },
    {
      "source": "/((?!api/).*)",
      "destination": "/index.html"
    }
  ]
}
```

### Production CORS

```env
CORS_ORIGINS=https://bartwal-sweet-shop-extended-e7zg.vercel.app,https://bartwal-sweet-shop-extended-uuql.vercel.app
```

### Firebase Authorized Domains

Add the deployed customer domain to Firebase Authentication authorized domains.

## Production Health Check

```bash
curl -s https://bartwal-sweet-shop-extended.onrender.com/api/v1/health
```

Expected response:

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "database": "connected",
    "server": "running",
    "environment": "production",
    "uptime": 390
  }
}
```

The uptime value changes while the server is running.

## Public API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/v1/health | Backend health |
| GET | /api/v1/categories | Product categories |
| GET | /api/v1/products | Product catalog |
| GET | /api/v1/products/:slug | Product details |
| GET | /api/v1/branches | Shop branches |
| GET | /api/v1/pages/:slug | Website policy pages |

Protected authentication, customer, order and administration endpoints require the appropriate credentials and permissions.

## Security Guidelines

- Never commit `.env` files or private service account keys.
- Never expose database credentials or payment secrets.
- Use strong and unique administrator passwords.
- Rotate exposed or compromised credentials.
- Restrict production CORS origins.
- Validate authentication and authorization on the backend.
- Maintain database backups.
- Regularly review dependency security.
- Keep test and production databases isolated.

## Current Project Status

- Customer application deployed
- Admin application deployed
- Backend deployed
- Production database connectivity verified
- Production API rewrites verified
- Automated regression and integration testing completed
- Razorpay test-mode integration implemented

## Release Considerations

The deployed application remains a test-payment implementation.

Before accepting real customer payments, complete an independent security and payment-flow review, including reconciliation, refunds, stock reservation and payment failure handling.

The business must verify catalog information, product prices, ingredients, allergens, branch locations, delivery areas and published policies.

Hosting plans must be suitable for commercial usage and expected traffic.

## Future Enhancements

- Advanced sales analytics
- Invoice generation
- Customer loyalty program
- Discount and coupon management
- Delivery partner integration
- Enhanced accessibility testing
- Production payment reconciliation
- Automated deployment pipelines

## Developer

**Bittu Kumar**

Full Stack Developer

- [GitHub](https://github.com/bittu90060)
- [LinkedIn](https://www.linkedin.com/in/bittu-kumar-19856727b/)
- [Portfolio](https://my-portfolio-vevn.onrender.com/)

---

Developed for Bartwal Sweet Shop.

Built using React, Node.js, Express.js and MongoDB.