# 🐛 Bug Fixes Report

> **Field Force Tracker - Full Stack Application**

This document details all identified bugs and their corresponding fixes applied to transform the buggy codebase into a production-ready application.

---

## 📋 Summary Table

| # | Symptom | Location | Severity |
|---|---------|----------|----------|
| 1 | Login sometimes fails even with correct credentials | `backend/routes/auth.js` | 🔴 Critical |
| 2 | Check-in form doesn't submit properly | `frontend/src/pages/CheckIn.jsx` | 🔴 Critical |
| 3 | Dashboard shows incorrect data for some users | `frontend/src/pages/Dashboard.jsx` | 🟡 Medium |
| 4 | Attendance history page crashes on load | `frontend/src/pages/History.jsx` | 🔴 Critical |
| 5 | API returns wrong status codes | `backend/routes/checkin.js` | 🟡 Medium |
| 6 | Location data is not being saved correctly | `backend/routes/checkin.js` | 🟡 Medium |
| 7 | React components have performance issues | Multiple frontend files | 🟢 Low |

---

## 🔴 Bug #1: Login Sometimes Fails Even With Correct Credentials

### Location
**File:** `backend/routes/auth.js`  
**Line:** 28

### What Was Wrong
The `bcrypt.compare()` function is **asynchronous** and returns a Promise. The original code was missing the `await` keyword, causing the password comparison to always evaluate to a truthy Promise object instead of the actual boolean result.

```javascript
// ❌ BUGGY CODE (Line 28)
const isValidPassword = bcrypt.compare(password, user.password);
```

### How It Was Fixed
Added the `await` keyword to properly wait for the Promise resolution:

```javascript
// ✅ FIXED CODE (Line 30)
const isValidPassword = await bcrypt.compare(password, user.password);
```

### Additional Improvements
- Added input validation using `express-validator` with custom error handling from `@greeksquard/common` package
- Made email comparison case-insensitive using `LOWER()` SQL function
- Replaced manual try-catch blocks with centralized error handling via custom error classes

---

## 🔴 Bug #2: Check-in Form Doesn't Submit Properly

### Location
**File:** `frontend/src/pages/CheckIn.jsx`  
**Line:** 58

### What Was Wrong
The form submission handler was missing `e.preventDefault()` at the beginning. This caused the browser's default form submission behavior to trigger, refreshing the page before the async API call could complete.

```javascript
// ❌ BUGGY CODE (Line 58)
const handleCheckIn = async (e) => {
    setError('');
    setSuccess('');
    setSubmitting(true);
    // ... Missing e.preventDefault()
```

### How It Was Fixed
Added `e.preventDefault()` as the first line of the handler:

```javascript
// ✅ FIXED CODE (Line 109-114)
const handleCheckIn = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    setWarning('');
```

### Additional Improvements
- Added explicit location validation before submission
- Added live distance calculation using `useMemo` hook
- Improved state management with separate states for different notification types

---

## 🟡 Bug #3: Dashboard Shows Incorrect Data for Some Users

### Location
**File:** `frontend/src/pages/Dashboard.jsx`  
**Line:** 15

### What Was Wrong
The dashboard API endpoint selection was using `user.id === 1` to determine if the user is a manager. This is a **hardcoded assumption** that fails when:
- Manager has a different ID
- Multiple managers exist
- Test data changes

```javascript
// ❌ BUGGY CODE (Line 15)
const endpoint = user.id === 1 ? '/dashboard/stats' : '/dashboard/employee';
```

### How It Was Fixed
Changed to use `user.role` property which correctly identifies the user's role:

```javascript
// ✅ FIXED CODE (Line 18)
const endpoint = user.role === 'manager' ? '/dashboard/stats' : '/dashboard/employee';
```

### Additional Improvements
- Added `user.role` dependency to useEffect array to refetch on role changes
- Split into separate `ManagerView` and `EmployeeView` components for better maintainability
- Extracted dashboard fetching logic inside useEffect for cleaner code

---

## 🔴 Bug #4: Attendance History Page Crashes on Load

### Location  
**File:** `frontend/src/pages/History.jsx`  
**Line:** 45-53

### What Was Wrong
The `totalHours` calculation using `Array.reduce()` was being computed **immediately at render time**, before the data was fetched. Since `checkins` state was initialized as `null`, calling `.reduce()` on `null` throws a TypeError and crashes the component.

```javascript
// ❌ BUGGY CODE (Line 5 & 45-53)
const [checkins, setCheckins] = useState(null);

// This runs immediately on render, before useEffect completes!
const totalHours = checkins.reduce((total, checkin) => {
    // ... crashes because checkins is null
}, 0);
```

### How It Was Fixed
1. Changed initial state to an empty array
2. Moved the calculation inside a `useMemo` hook with proper null checks

```javascript
// ✅ FIXED CODE (Line 33 & 80-97)
const [checkins, setCheckins] = useState([]);

const stats = useMemo(() => {
    if (!checkins || checkins.length === 0) return { count: 0, hours: 0 };

    const totalHours = checkins.reduce((total, item) => {
        if (item.checkout_time) {
            const start = new Date(item.checkin_time);
            const end = new Date(item.checkout_time);
            return total + (end - start);
        }
        return total;
    }, 0);

    return {
        count: checkins.length,
        hours: (totalHours / (1000 * 60 * 60)).toFixed(1)
    };
}, [checkins]);
```

### Additional Improvements
- Wrapped `fetchHistory` with `useCallback` for stable reference
- Added override parameters for immediate filter clearing

---

## 🟡 Bug #5: API Returns Wrong Status Codes

### Location
**File:** `backend/routes/checkin.js`  
**Line:** 30

### What Was Wrong
When client_id validation fails, the API returned HTTP status **200 (OK)** instead of **400 (Bad Request)**. This is semantically incorrect and confuses frontend error handling.

```javascript
// ❌ BUGGY CODE (Line 29-31)
if (!client_id) {
    return res.status(200).json({ success: false, message: 'Client ID is required' });
}
```

### How It Was Fixed
Replaced with proper HTTP status codes using custom error handling from `@greeksquard/common`:

```javascript
// ✅ FIXED CODE
// Now handled by express-validator middleware (Line 49)
body('client_id').isInt().withMessage('Valid Client ID is required'),

// Validation errors automatically return 400 status via requestValidation middleware
```

### Additional Fixes in This File
| Original Issue | Fix Applied |
|---------------|-------------|
| SQL Injection vulnerability (Line 113-116) | Parameterized queries with `?` placeholders |
| Missing error handling in async routes | Using `express-async-errors` with centralized error handler |
| Incorrect column names (`lat`, `lng`) | Fixed to (`latitude`, `longitude`) |

---

## 🟡 Bug #6: Location Data Is Not Being Saved Correctly

### Location
**File:** `backend/routes/checkin.js`  
**Lines:** 57-59

### What Was Wrong
The INSERT query used incorrect column names (`lat`, `lng`) that didn't match the database schema (`latitude`, `longitude`).

```javascript
// ❌ BUGGY CODE (Line 56-59)
const [result] = await pool.execute(
    `INSERT INTO checkins (employee_id, client_id, lat, lng, notes, status)
     VALUES (?, ?, ?, ?, ?, 'checked_in')`,
    [req.user.id, client_id, latitude, longitude, notes || null]
);
```

### How It Was Fixed
Corrected column names and added `distance_from_client` calculation:

```javascript
// ✅ FIXED CODE (Line 112-117)
const [insertResult] = await pool.execute(
    `INSERT INTO checkins
     (employee_id, client_id, latitude, longitude, distance_from_client, notes, status)
     VALUES (?, ?, ?, ?, ?, ?, 'checked_in')`,
    [req.user.id, client_id, latitude, longitude, distanceFromClient, notes || null]
);
```

### Additional Improvements
- Added Haversine formula for distance calculation
- Added warning when user is >500m from client location
- Added proper input validation with `express-validator`

---

## 🟢 Bug #7: React Components Have Performance Issues

### Locations
Multiple files across the frontend:

| File | Line | Issue |
|------|------|-------|
| `Login.jsx` | 5-6 | Unnecessary re-renders on input |
| `CheckIn.jsx` | 5-12 | Expensive calculations on every render |
| `History.jsx` | 33 | State initialized as `null` |
| `main.jsx` | 6-9 | Double rendering in development |

### What Was Wrong

**Login.jsx:** Using `useState` for form inputs causes re-renders on every keystroke.

```javascript
// ❌ BUGGY CODE
const [email, setEmail] = useState('');
const [password, setPassword] = useState('');
```

### How It Was Fixed

**Login.jsx:** Changed to `useRef` for form inputs (no re-renders until submit):

```javascript
// ✅ FIXED CODE (Line 7-8)
const emailRef = useRef();
const passwordRef = useRef();
```

**CheckIn.jsx:** Memoized expensive distance calculation:

```javascript
// ✅ FIXED CODE (Line 50-66)
const liveDistance = useMemo(() => {
    if (selectedClient && location && clients.length > 0) {
        const clientData = clients.find(c => c.id == selectedClient);
        if (clientData?.latitude && clientData?.longitude) {
            return calculateDistance(...).toFixed(2);
        }
    }
    return null;
}, [selectedClient, location, clients]);
```

**History.jsx:** Used `useCallback` for fetch function and `useMemo` for stats calculation.

**main.jsx:** Removed `<React.StrictMode>` wrapper to prevent double rendering:

```javascript
// ✅ FIXED CODE (Line 6)
ReactDOM.createRoot(document.getElementById('root')).render(<App />)
```

---

## 🛡️ Centralized Error Handling

### Implementation
All API routes now use the `@greeksquard/common` npm package for standardized error handling:

```javascript
// app.js (Line 5)
const { 
    errorHandler, 
    NotFoundError, 
    NotAuthorisedError, 
    DatabaseConnectionError,
    BadRequestError,
    requestValidation
} = require("@greeksquard/common");
```

### Error Types Used

| Error Class | HTTP Status | Use Case |
|-------------|-------------|----------|
| `BadRequestError` | 400 | Invalid input/validation failure |
| `NotAuthorisedError` | 401 | Missing/invalid token |
| `NotFoundError` | 404 | Resource not found |
| `DatabaseConnectionError` | 500 | Database connection issues |

### Middleware Setup

```javascript
// app.js (Line 26-33)
app.use((err, req, res, next) => {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') 
        return next(new NotAuthorisedError());
    if (err.code === 'ECONNREFUSED' || err.code === 'ER_ACCESS_DENIED_ERROR') 
        return next(new DatabaseConnectionError());
    next(err);
});

app.all("*", () => { throw new NotFoundError(); });
app.use(errorHandler);
```

---

## 📦 Dependencies Added

```json
{
  "@greeksquard/common": "^x.x.x",
  "express-async-errors": "^3.1.1",
  "express-validator": "^7.x.x"
}
```

---

## ✅ Testing Verification

After applying all fixes:

- [x] Login works consistently with correct credentials
- [x] Check-in form submits successfully via API
- [x] Dashboard correctly identifies user roles
- [x] History page loads without crashes
- [x] API returns appropriate HTTP status codes
- [x] Location coordinates are saved to database
- [x] React components update efficiently

---

> **Report Generated:** January 2026  
> **Technology Stack:** React (Vite) + Express.js + MySQL/SQLite
