# Mauli Mess ERP - Complete Project Overview

## 🎯 Architecture
- **Frontend**: React + Vite + TailwindCSS + Axios + Recharts + Clerk Auth
- **Backend**: Node.js + Express + MongoDB + Multer + Winston Logger
- **Maps**: OpenStreetMap (Free API - Nominatim)
- **Language**: Nagpur city areas, Marathi/Hindi/English support

## 📁 Structure
```
mauli-mess/
├── client/              # React + Vite Frontend
│   ├── src/
│   │   ├── api/        # API calls
│   │   ├── components/ # UI Components
│   │   ├── config/     # Roles, constants
│   │   ├── context/    # React Context
│   │   ├── hooks/      # Custom hooks
│   │   ├── layouts/    # Page layouts
│   │   ├── pages/      # All pages
│   │   ├── routes/     # Route definitions
│   │   └── utils/      # Utilities
│   ├── package.json
│   └── vite.config.js
│
├── server/              # Express Backend
│   ├── config/         # DB, CORS, env
│   ├── controllers/    # Business logic
│   ├── middleware/     # Auth, validation
│   ├── models/         # MongoDB schemas
│   ├── routes/         # API routes
│   ├── services/       # Business services
│   ├── utils/          # Helpers
│   ├── uploads/        # File storage
│   ├── logs/           # Server logs
│   ├── server.js
│   ├── package.json
│   └── .env
│
├── seed.js             # Seed file
└── README.md
```

## 🔐 Authentication
Using **Clerk** (free tier):
- User signup, login, profile management
- JWT tokens for API access
- Password reset, email verification

## 🗺️ Maps
**OpenStreetMap** (Nominatim API):
- Free geocoding
- Map link generation
- Area mapping (Nagpur city zones)

## ⚡ To Install & Run

```bash
# Install dependencies
cd server
npm install

cd ../client
npm install

# Start MongoDB (local or Atlas)
mongod

# Start backend
npm run dev

# Start frontend (new terminal)
npm run dev
```

## 📱 Frontend URLs
- Home: http://localhost:5173
- Login/Account: http://localhost:5173/account
- Admin: http://localhost:5173/admin
- Delivery: http://localhost:5173/delivery

## 🔌 API Endpoints
Base: `http://localhost:5000/api/v1`
- Auth: `/auth/*`
- Customers: `/customers/*`
- Memberships: `/memberships/*`
- Payments: `/payments/*`
- Deliveries: `/deliveries/*`
- Reports: `/reports/*`

## 🎨 UI Theme
- **Primary Colors**: #2f8f5b (green), #25744a (dark green)
- **Brand Name**: Mauli Mess
- **Areas**: Nagpur city (22 delivery zones)
