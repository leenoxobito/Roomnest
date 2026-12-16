# RoomNest

RoomNest is a room-rental platform built to make it easier for students to find accommodation and for landlords to manage their listings and booking requests.

The project has separate experiences for students, landlords and administrators. Students can browse available rooms and request a stay, landlords can publish and manage listings, and administrators can review platform activity.

**Live application:** https://roomnest-livid.vercel.app  
**Repository:** https://github.com/leenoxobito/Roomnest

## What the app includes

- **Room discovery** — browse published listings and filter by area, room type and rent.
- **Listing details** — view room information, photos and reviews.
- **Student bookings** — submit requests, follow booking status and manage bookings.
- **Landlord workspace** — create and update listings, review booking requests and view listing activity.
- **Admin tools** — review users, listings and reports, and view platform statistics.
- **Authentication** — email/password sign-in, refreshable sessions and Google/Facebook sign-in through Firebase.
- **Payments** — Khalti payment initiation and server-side verification, with a mock checkout available when a Khalti secret key is not configured.
- **Notifications and reviews** — keep track of platform updates and review completed stays.

## Tech stack

| Area | Tools |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB, Mongoose |
| Validation | Zod |
| Authentication | JWT access tokens, HttpOnly refresh cookie, Firebase Authentication |
| Payments | Khalti ePayment API |
| API documentation | Swagger UI |
| Testing | Vitest, React Testing Library, Jest, Supertest |

## How the project is organised

This repository contains two applications:

```text
Roomnest/
├── client/                 # React + TypeScript frontend
│   └── src/
│       ├── components/     # Shared UI components
│       ├── pages/          # Landing, browse, auth, bookings, dashboards
│       ├── routes/         # Route-related helpers and guards
│       ├── services/       # Frontend service modules
│       ├── api.ts          # Shared API client
│       ├── auth.tsx        # Authentication state and session handling
│       └── App.tsx         # Application routes
│
└── server/                 # Express + TypeScript API
    └── src/
        ├── config/         # Environment and database setup
        ├── controllers/    # HTTP request handlers
        ├── middleware/     # Authentication, validation and errors
        ├── models/         # Mongoose models
        ├── routes/         # Feature-based API routes
        ├── services/       # Booking, payment and business logic
        ├── validators/     # Request schemas
        ├── utils/          # Shared server utilities
        ├── app.ts          # Express application setup
        └── server.ts       # Database connection and server startup
```

The backend is organised as a feature-based Express application. Routes define the HTTP endpoints and middleware; controllers handle the request/response; services contain business rules; and models represent persisted data.

## Running locally

You will need:

- Node.js and npm
- A MongoDB connection string (local MongoDB or MongoDB Atlas)
- Firebase project credentials if you want to use Google/Facebook sign-in
- Khalti credentials if you want to test live payments

### 1. Clone the repository

```bash
git clone https://github.com/leenoxobito/Roomnest.git
cd Roomnest
```

### 2. Set up the backend

```bash
cd server
npm install
```

Create a `.env` file in the `server/` directory. Start from the committed example:

```bash
cp .env.example .env
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

Set the required values:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_ACCESS_SECRET=use_a_long_random_secret
JWT_REFRESH_SECRET=use_a_different_long_random_secret
CLIENT_URL=http://localhost:5173
```

The server validates the MongoDB URI, both JWT secrets and the client URL during startup. Use long, different random secrets; do not commit your real `.env` file.

Optional settings used by integrations:

| Variable | Purpose |
| --- | --- |
| `REQUIRE_EMAIL_VERIFICATION` | Set to `false` to disable email verification for local testing. |
| `RESEND_API_KEY` | Resend email delivery, when configured. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | SMTP email delivery settings. |
| `EMAIL_FROM` | Sender name and address for outgoing email. |
| `KHALTI_SECRET_KEY` | Enables the live Khalti payment integration. If omitted, the app uses its mock payment flow. |
| `KHALTI_BASE` | Optional Khalti API base URL; defaults to Khalti's ePayment API. |

Start the API:

```bash
npm run dev
```

The API listens on port `5000` by default. Check the health endpoint at:

```text
http://localhost:5000/api/health
```

### 3. Set up the frontend

Open a second terminal:

```bash
cd client
npm install
```

The Vite development server proxies `/api` and `/uploads` to `http://localhost:5000`, so the frontend can use the local API without setting a separate API URL.

If you are using Firebase sign-in, create a `client/.env.local` file with your Firebase web app settings:

```env
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

These values are supplied by your Firebase project. Enable the Google and Facebook providers in Firebase Authentication and configure their provider settings in the Firebase console.

For a separately hosted API, set the frontend API base URL:

```env
VITE_API_URL=https://your-api-domain.example/api
```

Then start the frontend:

```bash
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

## Useful commands

Run each command from its respective application directory.

| Directory | Command | Description |
| --- | --- | --- |
| `client/` | `npm run dev` | Start the Vite development server |
| `client/` | `npm run build` | Type-check and build the frontend |
| `client/` | `npm run preview` | Preview the production frontend build |
| `client/` | `npm test` | Run frontend tests with Vitest |
| `server/` | `npm run dev` | Start the API with tsx watch |
| `server/` | `npm run build` | Compile the backend TypeScript |
| `server/` | `npm start` | Run the compiled backend |
| `server/` | `npm test` | Run backend tests with Jest |

## API overview

All application API routes are mounted under `/api`. The interactive Swagger documentation is available at `/api/docs` when the backend is running.

| Route group | What it handles |
| --- | --- |
| `/auth` | Registration, login, email verification, refresh, logout and password recovery |
| `/users` | Current user profile and account updates |
| `/listings` | Listing search, details, creation, editing, photos and reports |
| `/bookings` | Booking requests, cancellation and landlord decisions |
| `/payments` | Payment configuration, payment history and Khalti initiation/verification |
| `/landlord` | Landlord dashboard statistics |
| `/admin` | Platform statistics and user, listing and report moderation |
| `/notifications` | Notification listing and read status |
| `/reviews` | Reviews for completed stays |

The API applies authentication and role checks to protected operations. Frontend route guards improve the user experience, but the backend remains responsible for enforcing permissions.

## A note on bookings and payments

Booking requests are checked on the server before they are saved. The booking service validates the listing and requested dates, checks for conflicting stays, and uses a database transaction for related writes. Landlord acceptance performs another availability check so a request that became conflicting cannot simply be accepted based on an earlier check.

For payments, the browser returning from the provider is not treated as proof of payment. The backend verifies the payment with Khalti before updating the payment and booking records. When `KHALTI_SECRET_KEY` is not set, the application uses the mock payment path for development; mock completion is not a real transaction.

## Deployment notes

The frontend and backend can be deployed separately.

- Set the frontend's `VITE_API_URL` to the deployed API base URL when the API is not served from the same origin.
- Set the backend's `CLIENT_URL` to the frontend origin. The server supports a comma-separated list of allowed origins.
- Configure the production MongoDB URI, JWT secrets and any email, Firebase or Khalti credentials in the hosting provider's environment settings.
- Use HTTPS in production so secure cookies and authentication settings work as intended.
- Keep credentials out of source control. Never add real API keys, database credentials or JWT secrets to this README.

## Current scope

RoomNest is a project under active development. Some integrations may be configured differently between local, demo and production environments. In particular, confirm whether Khalti is running in live or mock mode before demonstrating a payment.

---

Built as a practical room-rental platform, with separate tools for the people searching for a place and the people managing one.
