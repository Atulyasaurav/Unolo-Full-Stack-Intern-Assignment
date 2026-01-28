# 🗺️ Unolo Field Force Tracker

A full-stack web application for tracking field employee check-ins at client locations. Managers can monitor team activity in real-time while employees can check-in/out at assigned client sites with GPS verification.

---

## 📚 Table of Contents

- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Database Schema](#-database-schema)
- [API Endpoints](#-api-endpoints)
- [Installation](#-installation)
- [Running the Application](#-running-the-application)
- [Running Unit Tests](#-running-unit-tests)
- [Test Credentials](#-test-credentials)

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router DOM, Axios |
| **Backend** | Node.js, Express.js, JWT Authentication |
| **Database** | SQLite (via better-sqlite3) |
| **Testing** | Jest, Supertest |
| **Validation** | express-validator |

---

## 📁 Project Structure

```
unolo-field-tracker/
│
├── 📂 backend/                    # Express.js API Server
│   ├── 📂 config/
│   │   └── database.js            # SQLite connection & query helper
│   │
│   ├── 📂 middleware/
│   │   └── auth.js                # JWT authentication & role authorization
│   │
│   ├── 📂 routes/
│   │   ├── auth.js                # Login, get current user
│   │   ├── checkin.js             # Check-in/out operations
│   │   ├── dashboard.js           # Manager & employee dashboards
│   │   ├── reports.js             # Daily summary reports
│   │   └── 📂 __tests__/          # Route unit tests
│   │       ├── auth.test.js
│   │       ├── checkin.test.js
│   │       ├── dashboard.test.js
│   │       └── reports.test.js
│   │
│   ├── 📂 scripts/
│   │   └── init-db.js             # Database initialization script
│   │
│   ├── 📂 __tests__/
│   │   └── health.test.js         # Health endpoint test
│   │
│   ├── app.js                     # Express app configuration
│   ├── server.js                  # Server entry point
│   ├── database.sqlite            # SQLite database file
│   ├── package.json
│   └── .env                       # Environment variables
│
├── 📂 frontend/                   # React + Vite Application
│   ├── 📂 src/
│   │   ├── 📂 components/
│   │   │   ├── Layout.jsx         # Main layout with navigation
│   │   │   ├── StatCard.jsx       # Reusable statistics card
│   │   │   └── 📂 dashboard/      # Dashboard-specific components
│   │   │
│   │   ├── 📂 pages/
│   │   │   ├── Login.jsx          # Authentication page
│   │   │   ├── Dashboard.jsx      # Main dashboard (role-based)
│   │   │   ├── CheckIn.jsx        # Check-in/out functionality
│   │   │   ├── History.jsx        # Check-in history view
│   │   │   └── DailyReport.jsx    # Manager reports page
│   │   │
│   │   ├── 📂 utils/
│   │   │   └── api.js             # Axios API helper
│   │   │
│   │   ├── App.jsx                # Root component with routing
│   │   ├── main.jsx               # React entry point
│   │   └── index.css              # Global styles
│   │
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── tailwind.config.js
│
├── 📂 database/                   # SQL Reference Files
│   ├── schema.sql                 # Table definitions (MySQL syntax)
│   └── seed.sql                   # Sample data
│
└── README.md
```

---

## 🗄️ Database Schema

The application uses **SQLite** with 4 main tables:

### Entity Relationship Diagram

```
┌──────────────────┐       ┌──────────────────┐
│      USERS       │       │     CLIENTS      │
├──────────────────┤       ├──────────────────┤
│ id (PK)          │       │ id (PK)          │
│ name             │       │ name             │
│ email (UNIQUE)   │       │ address          │
│ password (hash)  │       │ latitude         │
│ role             │       │ longitude        │
│ manager_id (FK)──┼──┐    │ created_at       │
│ created_at       │  │    └────────┬─────────┘
│ updated_at       │  │             │
└────────┬─────────┘  │             │
         │            │             │
         │   ┌────────┴──────────┐  │
         │   │  EMPLOYEE_CLIENTS │  │
         │   ├───────────────────┤  │
         │   │ id (PK)           │  │
         └──►│ employee_id (FK)  │  │
             │ client_id (FK)────┼──┘
             │ assigned_date     │
             └───────────────────┘
                      │
         ┌────────────┴────────────┐
         │       CHECKINS          │
         ├─────────────────────────┤
         │ id (PK)                 │
         │ employee_id (FK)        │
         │ client_id (FK)          │
         │ checkin_time            │
         │ checkout_time           │
         │ latitude                │
         │ longitude               │
         │ distance_from_client    │
         │ notes                   │
         │ status                  │
         └─────────────────────────┘
```

### Table Details

#### `users`
| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key, auto-increment |
| `name` | TEXT | Full name |
| `email` | TEXT | Unique email address |
| `password` | TEXT | Bcrypt hashed password |
| `role` | TEXT | `'employee'` or `'manager'` |
| `manager_id` | INTEGER | FK to manager's user ID (NULL for managers) |

#### `clients`
| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key |
| `name` | TEXT | Company/client name |
| `address` | TEXT | Physical address |
| `latitude` | REAL | GPS latitude |
| `longitude` | REAL | GPS longitude |

#### `employee_clients`
| Column | Type | Description |
|--------|------|-------------|
| `employee_id` | INTEGER | FK to users table |
| `client_id` | INTEGER | FK to clients table |
| `assigned_date` | DATE | When assignment was made |

#### `checkins`
| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key |
| `employee_id` | INTEGER | FK to users table |
| `client_id` | INTEGER | FK to clients table |
| `checkin_time` | DATETIME | Check-in timestamp |
| `checkout_time` | DATETIME | Check-out timestamp (NULL if active) |
| `latitude` | REAL | GPS latitude at check-in |
| `longitude` | REAL | GPS longitude at check-in |
| `distance_from_client` | REAL | Distance from client location (km) |
| `notes` | TEXT | Optional notes |
| `status` | TEXT | `'checked_in'` or `'checked_out'` |

---

## 🔌 API Endpoints

Base URL: `http://localhost:3001`

### Health Check

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Server health check |

### Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|-----|-------------|
| POST | `/api/auth/login` | ✅ | Login with email/password |
| GET | `/api/auth/me` | ✅ | Get current authenticated user |

**Login Request:**
```json
POST /api/auth/login
{
  "email": "manager@unolo.com",
  "password": "password123"
}
```

**Login Response:**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": 1,
      "name": "Amit Sharma",
      "email": "manager@unolo.com",
      "role": "manager"
    }
  }
}
```

### Check-ins

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/checkin/clients` | ✅ | Get assigned clients for employee |
| POST | `/api/checkin` | ✅ | Create new check-in |
| PUT | `/api/checkin/checkout` | ✅ | Checkout from active session |
| GET | `/api/checkin/history` | ✅ | Get check-in history (supports `start_date`, `end_date` params) |
| GET | `/api/checkin/active` | ✅ | Get current active check-in |

**Create Check-in Request:**
```json
POST /api/checkin
{
  "client_id": 1,
  "latitude": 28.4946,
  "longitude": 77.0887,
  "notes": "Initial meeting"
}
```

### Dashboard

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| GET | `/api/dashboard/stats` | ✅ | Manager | Team overview stats |
| GET | `/api/dashboard/employee` | ✅ | Any | Employee personal dashboard |

### Reports (Manager Only)

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| GET | `/api/reports/daily-summary` | ✅ | Manager | Daily summary with `date` param (YYYY-MM-DD) |

**Daily Summary Request:**
```
GET /api/reports/daily-summary?date=2024-01-15&employee_id=2
```

### Authentication Header

All protected endpoints require:
```
Authorization: Bearer <token>
```

---

## 🚀 Installation

### Prerequisites

- **Node.js** >= 18.x
- **npm** >= 9.x

### Step 1: Clone the Repository

```bash
git clone https://github.com/Atulyasaurav/Unolo-Full-Stack-Intern-Assignment.git
cd starter-code
```

### Step 2: Backend Setup

```bash
# Navigate to backend
cd backend

# Install dependencies and initialize database
npm run setup

# Create environment file
cp .env.example .env
```

The `.env` file should contain:
```env
JWT_SECRET=your-secret-key-here
PORT=3001
```

### Step 3: Frontend Setup

```bash
# Navigate to frontend (from project root)
cd frontend

# Install dependencies
npm install
```

---

## ▶️ Running the Application

### Start Backend Server

```bash
cd backend
npm run dev
```
Backend runs on: `http://localhost:3001`

### Start Frontend Development Server

```bash
cd frontend
npm run dev
```
Frontend runs on: `http://localhost:5173`

### Available Scripts

#### Backend (`/backend`)

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm start` | Start production server |
| `npm run init-db` | Reset database to initial state |
| `npm run setup` | Install deps + initialize database |
| `npm test` | Run unit tests in watch mode |

#### Frontend (`/frontend`)

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |

---

## 🧪 Running Unit Tests

The backend includes comprehensive unit tests using **Jest** and **Supertest**.

### Run All Tests

```bash
cd backend
npm test
```

This runs Jest in **watch mode** — tests re-run automatically on file changes.

### Test Files Structure

```
backend/
├── __tests__/
│   └── health.test.js           # Health endpoint test
│
└── routes/__tests__/
    ├── auth.test.js             # Authentication tests (login, /me)
    ├── checkin.test.js          # Check-in operations tests
    ├── dashboard.test.js        # Dashboard endpoint tests
    └── reports.test.js          # Reports endpoint tests
```

### Test Coverage Summary

| Test Suite | Tests | Description |
|------------|-------|-------------|
| `auth.test.js` | 8 | Login validation, token generation, user retrieval |
| `checkin.test.js` | 7 | Create check-in, checkout, history, active session |
| `dashboard.test.js` | 6 | Manager stats, employee dashboard |
| `reports.test.js` | 6 | Daily summary, filtering, team stats |
| `health.test.js` | 1 | API health check |

### Run Tests Once (No Watch Mode)

```bash
cd backend
npx jest --no-cache
```

### Run Specific Test File

```bash
cd backend
npx jest routes/__tests__/auth.test.js
```

---

## 🔐 Test Credentials

| Role | Email | Password |
|------|-------|----------|
| **Manager** | manager@unolo.com | password123 |
| **Employee** | rahul@unolo.com | password123 |
| **Employee** | priya@unolo.com | password123 |
| **Employee** | vikram@unolo.com | password123 |

---

## 📝 Notes

- The database uses **SQLite** — no external database setup required
- Database file is stored at `backend/database.sqlite`
- Run `npm run init-db` in backend to reset database to initial state
- GPS distance validation uses the **Haversine formula** (threshold: 500m)
- JWT tokens expire after **24 hours**

---

## 📄 License

This project is for demonstration purposes.
