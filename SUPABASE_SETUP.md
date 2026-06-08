# Supabase Configuration Guide

## Step 1: Update Environment Variables

Copy your Supabase credentials into `.env.local`:

```env
# Database - Supabase PostgreSQL
# Transaction pooler URL (port 6543) - for queries on serverless/Edge functions
DATABASE_URL="postgresql://postgres.xxxxx:PASSWORD@db.xxxxx.supabase.co:6543/postgres?schema=public"

# Direct session URL (port 5432) - for migrations and direct connections
DIRECT_URL="postgresql://postgres.xxxxx:PASSWORD@db.xxxxx.supabase.co:5432/postgres?schema=public"

# Supabase
NEXT_PUBLIC_SUPABASE_URL="https://xxxxx.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key-from-supabase"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key-from-supabase"

# NextAuth
NEXTAUTH_SECRET="your-development-secret-change-in-production"
NEXTAUTH_URL="http://localhost:3000"
```

**To find these values:**
1. Go to Supabase Dashboard > Your Project
2. Click "Connect" button
3. Select "Prisma" from the dropdown
4. Copy the DATABASE_URL (port 6543)
5. For DIRECT_URL, change port 6543 to 5432
6. Get NEXT_PUBLIC_SUPABASE_URL from Settings > API

---

## Step 2: Verify Prisma Schema

The schema is configured with:
- `url = env("DATABASE_URL")` - Connection pooler for queries
- `directUrl = env("DIRECT_URL")` - Direct connection for migrations

✅ Location: `prisma/schema.prisma` (already configured)

---

## Step 3: Generate Prisma Client

```bash
npm run prisma:generate
```

**What it does:** Creates Prisma client types from the schema.

---

## Step 4: Run Migrations

```bash
npm run prisma:migrate
```

**What it does:**
- Creates migration files from schema changes
- Runs migrations against Supabase database
- Creates all 14 tables:
  - User, Trader, Client
  - TradeSignal, CopiedTrade
  - BrokerAccount, Position, Order, Holding
  - Follower, Subscription
  - PasswordReset, AuditLog

---

## Step 5: Seed Demo Data

```bash
npm run seed
```

**Creates:**
- 1 Admin user (admin@copytrade.dev)
- 2 Traders (rajesh.trader@copytrade.dev, priya.trader@copytrade.dev)
- 2 Clients (arvind.client@copytrade.dev, neha.client@copytrade.dev)
- 1 Broker account (Zerodha)

**Demo credentials:**
- Admin: admin@copytrade.dev / Admin@123
- Trader 1: rajesh.trader@copytrade.dev / Trader@123
- Trader 2: priya.trader@copytrade.dev / Trader@123
- Client 1: arvind.client@copytrade.dev / Client@123
- Client 2: neha.client@copytrade.dev / Client@123

---

## Step 6: Verify Database Connection

```bash
npx prisma studio
```

Opens Prisma Studio at http://localhost:5555 to view all data.

---

## Step 7: Start Development Server

```bash
npm run dev
```

Starts Next.js on http://localhost:3000

---

## Step 8: Test API Routes

### A. Authentication API Tests

**Signup (Create new account):**
```bash
curl -X POST http://localhost:3000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "email": "test@example.com",
    "password": "TestPass@123",
    "role": "TRADER"
  }'
```

**Login:**
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@copytrade.dev",
    "password": "Admin@123"
  }'
```

Save the token from login response.

**Get Current User:**
```bash
curl -X GET http://localhost:3000/api/auth/me \
  -H "Cookie: auth_token=YOUR_TOKEN_HERE"
```

---

### B. Traders API Tests

**List all traders:**
```bash
curl -X GET "http://localhost:3000/api/traders?skip=0&take=10" \
  -H "Cookie: auth_token=YOUR_TOKEN_HERE"
```

---

### C. Signals API Tests

**Create a trading signal (as trader):**
```bash
curl -X POST http://localhost:3000/api/signals \
  -H "Content-Type: application/json" \
  -H "Cookie: auth_token=TRADER_TOKEN_HERE" \
  -d '{
    "symbol": "RELIANCE",
    "side": "BUY",
    "quantity": 10,
    "limitPrice": 2850,
    "target": 3100,
    "stopLoss": 2750,
    "notes": "Strong technical breakout"
  }'
```

**Get my signals:**
```bash
curl -X GET "http://localhost:3000/api/signals?status=ACTIVE" \
  -H "Cookie: auth_token=TRADER_TOKEN_HERE"
```

---

### D. Followers API Tests

**Get my followers (as trader):**
```bash
curl -X GET http://localhost:3000/api/followers \
  -H "Cookie: auth_token=TRADER_TOKEN_HERE"
```

**Follow a trader (as client):**
```bash
curl -X POST http://localhost:3000/api/followers \
  -H "Content-Type: application/json" \
  -H "Cookie: auth_token=CLIENT_TOKEN_HERE" \
  -d '{
    "traderId": "TRADER_ID_FROM_LIST"
  }'
```

---

### E. Brokers API Tests

**Get connected brokers:**
```bash
curl -X GET http://localhost:3000/api/brokers \
  -H "Cookie: auth_token=YOUR_TOKEN_HERE"
```

**Connect a new broker:**
```bash
curl -X POST http://localhost:3000/api/brokers \
  -H "Content-Type: application/json" \
  -H "Cookie: auth_token=YOUR_TOKEN_HERE" \
  -d '{
    "brokerType": "ZERODHA",
    "brokerUserId": "YOUR_ZERODHA_USER_ID",
    "accountNumber": "DP12345678"
  }'
```

---

### F. Subscriptions API Tests

**Subscribe to a trader:**
```bash
curl -X POST http://localhost:3000/api/subscriptions \
  -H "Content-Type: application/json" \
  -H "Cookie: auth_token=CLIENT_TOKEN_HERE" \
  -d '{
    "traderId": "TRADER_ID",
    "planType": "PRO"
  }'
```

**Get my subscriptions:**
```bash
curl -X GET http://localhost:3000/api/subscriptions \
  -H "Cookie: auth_token=CLIENT_TOKEN_HERE"
```

---

### G. Admin API Tests

**List all users (admin only):**
```bash
curl -X GET "http://localhost:3000/api/users?skip=0&take=10&role=TRADER" \
  -H "Cookie: auth_token=ADMIN_TOKEN_HERE"
```

---

## Troubleshooting

### Connection Error: "connect ECONNREFUSED"
- Verify DATABASE_URL and DIRECT_URL in .env.local
- Check Supabase project is active
- Ensure network access is allowed

### Migration Error: "Authentication failed"
- Check password in connection string
- Verify user has permission to create tables
- Try resetting Supabase database from dashboard

### Token Verification Error
- Generate new token by logging in again
- Ensure auth_token cookie is being sent
- Check NEXTAUTH_SECRET is set

### Prisma Studio Won't Connect
- Make sure DIRECT_URL works (has port 5432)
- Try: `DIRECT_URL="..." npx prisma studio`

---

## Quick Command Summary

```bash
# 1. Generate Prisma client
npm run prisma:generate

# 2. Create migrations
npm run prisma:migrate

# 3. Seed data
npm run seed

# 4. View database
npx prisma studio

# 5. Start dev server
npm run dev

# 6. Build for production
npm run build

# 7. Start production server
npm start
```

---

## Database Tables Summary

| Table | Records | Purpose |
|-------|---------|---------|
| User | 5 | All users (Admin, Traders, Clients) |
| Trader | 2 | Trader profiles |
| Client | 2 | Client profiles |
| BrokerAccount | 1 | Connected brokers |
| Follower | 0 | Relationships between traders & clients |
| TradeSignal | 0 | Trading signals from traders |
| CopiedTrade | 0 | Automatic copies for followers |
| Subscription | 0 | Paid subscriptions |
| Order | 0 | Placed orders |
| Position | 0 | Open positions |
| Holding | 0 | Holdings metadata |
| PasswordReset | 0 | Password reset tokens |
| AuditLog | 0 | Audit trail |

---

## Verify Configuration

Before running migrations, verify:
- ✅ .env.local has DATABASE_URL (port 6543)
- ✅ .env.local has DIRECT_URL (port 5432)
- ✅ Supabase project is active and accessible
- ✅ PostgreSQL password is correct
- ✅ prisma/schema.prisma references both env vars
