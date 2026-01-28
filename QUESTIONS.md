# Technical Questions & Answers

## Technical Questions

---

### 1. If this app had 10,000 employees checking in simultaneously, what would break first? How would you fix it?

#### What Would Break First:

**1. SQLite Database (Primary Bottleneck)**
- SQLite uses file-level locking for writes — only ONE write operation can occur at a time
- 10,000 simultaneous check-ins would create massive write contention
- All check-in requests would queue up, causing timeouts and failures

**2. Single Node.js Process**
- Single-threaded event loop would struggle with 10,000 concurrent connections
- Memory exhaustion from holding too many pending requests

**3. Synchronous Database Wrapper**
- The `database.js` wrapper uses synchronous `better-sqlite3` operations wrapped in promises
- This blocks the event loop during database operations

#### How to Fix:

```
┌─────────────────────────────────────────────────────────────────┐
│                     SCALABLE ARCHITECTURE                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   [Load Balancer (Nginx/HAProxy)]                               │
│              │                                                   │
│    ┌─────────┼─────────┐                                        │
│    ▼         ▼         ▼                                        │
│ [Node 1] [Node 2] [Node 3]  ← PM2 Cluster Mode                  │
│    │         │         │                                        │
│    └─────────┼─────────┘                                        │
│              ▼                                                   │
│   [Redis] (Session Cache + Rate Limiting)                       │
│              │                                                   │
│              ▼                                                   │
│   [PostgreSQL/MySQL Cluster]                                    │
│   - Read Replicas for queries                                   │
│   - Write Primary for check-ins                                 │
│   - Connection Pooling                                          │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

**Specific Fixes:**

| Issue | Solution |
|-------|----------|
| SQLite file locking | Migrate to PostgreSQL/MySQL with connection pooling |
| Single process | Use PM2 cluster mode or Kubernetes pods |
| No load distribution | Add Nginx/HAProxy load balancer |
| No caching | Add Redis for session tokens and rate limiting |
| Synchronous DB calls | Use async database drivers (pg, mysql2) |

**Code Changes Required:**
```javascript
// Before: SQLite synchronous
const db = new Database(dbPath);

// After: PostgreSQL with pooling
const { Pool } = require('pg');
const pool = new Pool({
  max: 20,                    // connection pool size
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});
```

---

### 2. The current JWT implementation has a security issue. What is it and how would you improve it?

#### Critical Security Issue Found:

In `routes/auth.js` (line 37), the **password hash is included in the JWT payload**:

```javascript
const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name, password: user.password },
    //                                                                   ^^^^^^^^^^^^^^^^^^^^^^^^
    //                                                                   CRITICAL SECURITY ISSUE!
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
);
```

#### Why This Is Dangerous:

1. **JWTs are NOT encrypted** — they're only Base64-encoded and signed
2. Anyone with the token can decode it and see the password hash
3. Password hashes can be brute-forced offline using tools like Hashcat
4. If the JWT is leaked (XSS, logs, network sniffing), all user passwords are compromised

#### Additional Security Issues:

| Issue | Location | Risk |
|-------|----------|------|
| Password in JWT | `routes/auth.js:37` | **CRITICAL** |
| Default secret fallback | `middleware/auth.js:4` | HIGH — Uses weak default if env not set |
| No token revocation | System-wide | MEDIUM — Can't invalidate compromised tokens |
| No refresh token | System-wide | MEDIUM — Long-lived access tokens |

#### How to Improve:

```javascript
// FIXED: auth.js - Only include necessary, non-sensitive data
const token = jwt.sign(
    { 
        id: user.id, 
        email: user.email, 
        role: user.role, 
        name: user.name
        // NO password, NO sensitive data!
    },
    process.env.JWT_SECRET,  // NEVER use a fallback default
    { expiresIn: '24h' }
);
```

**Additional Improvements:**

```javascript
// 1. Never use fallback secrets
if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be defined');
}

// 2. Implement refresh tokens
const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '15m' });
const refreshToken = jwt.sign({ id: user.id }, REFRESH_SECRET, { expiresIn: '7d' });

// 3. Add token revocation with Redis
// Store invalidated tokens until expiry
await redis.setex(`blacklist:${token}`, 86400, 'revoked');
```

---

### 3. How would you implement offline check-in support? (Employee has no internet, checks in, syncs later)

#### Architecture Overview:

```
┌──────────────────────────────────────────────────────────────────────┐
│                        OFFLINE-FIRST ARCHITECTURE                     │
├──────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  [Mobile/Web App]                                                     │
│       │                                                               │
│       ├── Service Worker (intercepts requests)                       │
│       │                                                               │
│       ├── IndexedDB (local storage)                                  │
│       │     ├── pending_checkins[]                                   │
│       │     ├── cached_clients[]                                     │
│       │     └── sync_queue[]                                         │
│       │                                                               │
│       └── Background Sync API (auto-sync when online)                │
│                                                                       │
│  ════════════════════ OFFLINE/ONLINE BOUNDARY ══════════════════════ │
│                                                                       │
│  [Backend Server]                                                     │
│       ├── POST /api/checkin/sync (batch sync endpoint)               │
│       └── Conflict resolution logic                                  │
│                                                                       │
└──────────────────────────────────────────────────────────────────────┘
```

#### Implementation Steps:

**1. Frontend: Service Worker + IndexedDB**

```javascript
// service-worker.js
self.addEventListener('sync', event => {
    if (event.tag === 'sync-checkins') {
        event.waitUntil(syncPendingCheckins());
    }
});

async function syncPendingCheckins() {
    const db = await openDB('checkins-db');
    const pending = await db.getAll('pending_checkins');
    
    for (const checkin of pending) {
        try {
            await fetch('/api/checkin/sync', {
                method: 'POST',
                body: JSON.stringify(checkin)
            });
            await db.delete('pending_checkins', checkin.localId);
        } catch (error) {
            // Will retry on next sync
            break;
        }
    }
}
```

**2. Frontend: Offline Check-in Storage**

```javascript
// checkinService.js
async function checkIn(data) {
    const checkinData = {
        ...data,
        localId: crypto.randomUUID(),      // Unique local ID
        timestamp: new Date().toISOString(), // Client timestamp
        synced: false
    };
    
    if (navigator.onLine) {
        try {
            await api.post('/api/checkin', checkinData);
            checkinData.synced = true;
        } catch (error) {
            await saveToLocalDB(checkinData);
            navigator.serviceWorker.ready.then(reg => 
                reg.sync.register('sync-checkins')
            );
        }
    } else {
        await saveToLocalDB(checkinData);
    }
}
```

**3. Backend: Batch Sync Endpoint**

```javascript
// routes/checkin.js - New sync endpoint
router.post('/sync', authenticateToken, async (req, res) => {
    const { checkins } = req.body; // Array of offline check-ins
    const results = [];
    
    for (const checkin of checkins) {
        // Check for duplicates using localId
        const [existing] = await pool.execute(
            'SELECT id FROM checkins WHERE local_id = ?',
            [checkin.localId]
        );
        
        if (existing.length === 0) {
            // Insert with client timestamp (not server time)
            await pool.execute(
                `INSERT INTO checkins 
                 (employee_id, client_id, checkin_time, local_id, synced_at) 
                 VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
                [req.user.id, checkin.client_id, checkin.timestamp, checkin.localId]
            );
            results.push({ localId: checkin.localId, status: 'synced' });
        } else {
            results.push({ localId: checkin.localId, status: 'duplicate' });
        }
    }
    
    res.json({ success: true, results });
});
```

**4. Database Schema Changes:**

```sql
ALTER TABLE checkins ADD COLUMN local_id VARCHAR(36) UNIQUE;
ALTER TABLE checkins ADD COLUMN synced_at TIMESTAMP NULL;
ALTER TABLE checkins ADD COLUMN client_timestamp TIMESTAMP NOT NULL;
```

**5. Conflict Resolution Strategy:**

| Conflict Type | Resolution |
|---------------|------------|
| Duplicate check-in | Use `local_id` to detect and skip |
| Time sync issues | Store both client and server timestamps |
| Multiple devices | Last-write-wins with `synced_at` timestamp |

---

## Theory/Research Questions

---

### 4. SQL vs NoSQL Databases: Which would you recommend for this Field Force Tracker?

#### Fundamental Differences:

| Aspect | SQL (Relational) | NoSQL (Non-Relational) |
|--------|------------------|------------------------|
| **Data Structure** | Tables with fixed schema | Flexible documents, key-value, or graphs |
| **Relationships** | Strong (JOIN operations) | Embedded documents or references |
| **Schema** | Rigid, defined upfront | Schema-less, flexible |
| **Scaling** | Vertical (bigger server) | Horizontal (more servers) |
| **ACID Compliance** | Full support | Varies (eventual consistency) |
| **Query Language** | Standard SQL | Database-specific |

#### Analysis for Field Force Tracker:

**Data Characteristics:**

```
┌─────────────────────────────────────────────────────┐
│                  DATA RELATIONSHIPS                  │
├─────────────────────────────────────────────────────┤
│                                                      │
│   Users ──────┬──────── Checkins                    │
│    │          │             │                        │
│    │          │             │                        │
│    └── Manager│             └──── Clients           │
│        Relation│                    │                │
│               │                     │                │
│               └─── Employee_Clients─┘                │
│                    (Many-to-Many)                    │
│                                                      │
└─────────────────────────────────────────────────────┘
```

**Query Patterns in This App:**

1. `GET /api/checkin/history` — Filter by date range, employee, JOIN with clients
2. `GET /api/dashboard/stats` — Aggregate counts, JOIN users + checkins + clients
3. `POST /api/checkin` — Insert with foreign key validation
4. `GET /api/checkin/clients` — Many-to-many relationship query

#### Recommendation: **SQL Database (PostgreSQL)**

| Factor | Why SQL Wins |
|--------|--------------|
| **Data Structure** | Highly relational — employees, clients, checkins all interconnected |
| **Query Patterns** | Heavy use of JOINs, aggregations, date-range filters |
| **Data Integrity** | Need ACID for check-in/checkout transactions |
| **Schema Stability** | Core fields won't change often |
| **Scaling Needs** | 10K employees is manageable with SQL + read replicas |

**When NoSQL Would Be Better:**

- Storing GPS location history (time-series data → use InfluxDB)
- User session/preference data (key-value → use Redis)
- Check-in photos and media (document store → use MongoDB)

**Hybrid Approach for Scale:**

```
PostgreSQL (Primary)          Redis (Cache)           S3 (Media)
├── users                     ├── session:tokens      ├── checkin-photos
├── clients                   ├── rate:limits         └── documents
├── checkins                  └── active:checkins
└── employee_clients
```

---

### 5. Authentication vs Authorization: Where is each implemented?

#### Definitions:

| Concept | Meaning | Question Answered |
|---------|---------|-------------------|
| **Authentication** | Verifying *who you are* | "Are you who you claim to be?" |
| **Authorization** | Verifying *what you can do* | "Do you have permission for this?" |

#### Implementation in This Codebase:

**Authentication Locations:**

| File | Function | What It Does |
|------|----------|--------------|
| `routes/auth.js:10-54` | `POST /login` | Validates email/password, creates JWT |
| `routes/auth.js:56-78` | `GET /me` | Verifies JWT token is valid |
| `middleware/auth.js:6-18` | `authenticateToken` | Extracts and verifies JWT from headers |

```javascript
// Authentication Example (middleware/auth.js)
const authenticateToken = (req, res, next) => {
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        throw new NotAuthorisedError();  // Not authenticated!
    }
    
    const user = jwt.verify(token, JWT_SECRET);  // Verify identity
    req.user = user;  // User is now authenticated
    next();
};
```

**Authorization Locations:**

| File | Function | What It Does |
|------|----------|--------------|
| `middleware/auth.js:20-25` | `requireManager` | Checks if user has 'manager' role |
| `routes/dashboard.js:8` | Route protection | Only managers can access `/stats` |
| `routes/checkin.js:71-78` | Assignment check | Only assigned employees can check-in to client |

```javascript
// Authorization Example (middleware/auth.js)
const requireManager = (req, res, next) => {
    if (req.user.role !== 'manager') {  // Check permissions
        throw new NotAuthorisedError();  // Not authorized!
    }
    next();
};

// Usage in routes/dashboard.js
router.get('/stats', 
    authenticateToken,    // First: Authentication (who are you?)
    requireManager,       // Then: Authorization (are you a manager?)
    async (req, res) => { ... }
);
```

**Visual Flow:**

```
Request → authenticateToken() → requireManager() → Route Handler
              │                        │
              │                        └── AUTHORIZATION
              │                            "Is this user a manager?"
              │
              └── AUTHENTICATION
                  "Is this a valid logged-in user?"
```

---

### 6. Race Conditions: Explanation and Codebase Analysis

#### What is a Race Condition?

A race condition occurs when the behavior of software depends on the **timing or order of events** that can vary unpredictably, leading to unexpected results.

```
┌─────────────────────────────────────────────────────────────────┐
│                    RACE CONDITION EXAMPLE                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   User A                        User B                           │
│     │                             │                              │
│     ├── Read balance: $100        │                              │
│     │                             ├── Read balance: $100         │
│     ├── Withdraw $80              │                              │
│     │                             ├── Withdraw $80               │
│     ├── Write balance: $20        │                              │
│     │                             ├── Write balance: $20         │
│     │                             │                              │
│   Expected: $100 - $80 - $80 = -$60 (should fail!)              │
│   Actual:   $100 - $80 = $20 (both succeeded!)                  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

#### Race Conditions Found in This Codebase:

**1. Double Check-in Race Condition** (`routes/checkin.js:80-88`)

```javascript
// Step 3: Check Active Session
const [activeSessionResult] = await pool.execute(
    "SELECT * FROM checkins WHERE employee_id = ? AND status = 'checked_in'",
    [req.user.id]
);

if (activeSessionResult.length > 0) {
    throw new BadRequestError('You already have an active check-in.');
}

// RACE CONDITION WINDOW: Between check and insert!
// Another request could insert here before we do

// Step 5: Insert Record
const [insertResult] = await pool.execute(
    `INSERT INTO checkins ... VALUES ...`
);
```

**Exploit Scenario:**
```
Request A                           Request B
    │                                   │
    ├── Check active: 0 found           │
    │                                   ├── Check active: 0 found
    ├── Insert check-in                 │
    │                                   ├── Insert check-in (DUPLICATE!)
    │                                   │
Result: Employee has 2 active check-ins (invalid state!)
```

**2. Double Checkout Race Condition** (`routes/checkin.js:131-155`)

Similar pattern — checking status then updating creates a race window.

#### How to Prevent Race Conditions:

**Solution 1: Database-Level Constraints**

```sql
-- Add unique constraint to prevent multiple active check-ins
CREATE UNIQUE INDEX idx_single_active_checkin 
ON checkins (employee_id) 
WHERE status = 'checked_in';
```

**Solution 2: Database Transactions with Locking**

```javascript
// Use transaction with row-level locking
const connection = await pool.getConnection();
try {
    await connection.beginTransaction();
    
    // Lock the relevant rows for this employee
    const [active] = await connection.execute(
        `SELECT * FROM checkins 
         WHERE employee_id = ? AND status = 'checked_in'
         FOR UPDATE`,  // Row-level lock!
        [req.user.id]
    );
    
    if (active.length > 0) {
        throw new BadRequestError('Already checked in');
    }
    
    await connection.execute('INSERT INTO checkins ...');
    await connection.commit();
} catch (error) {
    await connection.rollback();
    throw error;
} finally {
    connection.release();
}
```

**Solution 3: Optimistic Locking with Version Column**

```sql
ALTER TABLE checkins ADD COLUMN version INT DEFAULT 0;

-- Update only if version matches
UPDATE checkins 
SET status = 'checked_out', version = version + 1
WHERE id = ? AND version = ?;  -- Fails if version changed
```

**Solution 4: Application-Level Mutex (Redis)**

```javascript
const lock = await redlock.acquire([`checkin:${userId}`], 5000);
try {
    // Only one request can be here at a time
    await performCheckin();
} finally {
    await lock.release();
}
```

#### Summary of Race Conditions:

| Location | Risk | Recommended Fix |
|----------|------|-----------------|
| `checkin.js:80-116` | Double check-in | DB unique constraint + transaction |
| `checkin.js:131-155` | Double checkout | Optimistic locking |
| `dashboard.js` counts | Inaccurate stats | Read committed isolation |
