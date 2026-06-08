# Supabase Prisma Configuration - Complete Setup Guide

## ⚠️ IMPORTANT: Update .env.local with Your Actual Supabase Credentials

Your `.env.local` currently has placeholder values. You need to replace them with actual Supabase credentials.

### Step 1: Get Your Supabase Connection Strings

1. Go to: https://app.supabase.com
2. Select your project
3. Click **"Connect"** button (top right)
4. Select **"Prisma"** from dropdown
5. Copy the connection string (this will be your `DATABASE_URL`)
6. For DIRECT_URL, modify the port from 6543 to 5432

**Example from Supabase Dashboard:**
```
Pooler:   postgresql://postgres.xxxxx:xxxxx@db.xxxxx.supabase.co:6543/postgres
Direct:   postgresql://postgres.xxxxx:xxxxx@db.xxxxx.supabase.co:5432/postgres
```

### Step 2: Update .env.local with Real Credentials

Open `.env.local` and replace the placeholder `xxxxx` and `password` with your actual values:

```env
# Database - Supabase PostgreSQL
DATABASE_URL="postgresql://postgres.YOUR_PROJECT:YOUR_PASSWORD@db.YOUR_REF.supabase.co:6543/postgres?schema=public"
DIRECT_URL="postgresql://postgres.YOUR_PROJECT:YOUR_PASSWORD@db.YOUR_REF.supabase.co:5432/postgres?schema=public"

# Supabase
NEXT_PUBLIC_SUPABASE_URL="https://YOUR_REF.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="YOUR_ANON_KEY"
SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY"

# NextAuth
NEXTAUTH_SECRET="your-development-secret-change-in-production"
NEXTAUTH_URL="http://localhost:3000"
```

**Where to find each value in Supabase Dashboard:**

| Variable | Location |
|----------|----------|
| `YOUR_PROJECT` | Settings > API > Project Reference |
| `YOUR_PASSWORD` | Settings > Database > Password (copy from connection string) |
| `YOUR_REF` | Settings > API > Project Reference |
| `YOUR_ANON_KEY` | Settings > API > Project API Keys > anon |
| `YOUR_SERVICE_ROLE_KEY` | Settings > API > Project API Keys > service_role |

### Step 3: Verify Configuration

After updating .env.local, run:

```bash
source .env.local
echo "DATABASE_URL: ${DATABASE_URL:0:50}..."
echo "DIRECT_URL: ${DIRECT_URL:0:50}..."
```

Both should show your actual Supabase connection strings, not placeholders.

---

## Once Credentials Are Set: Run These Commands

### 1. Generate Prisma Client

```bash
npm run prisma:generate
```

**What it does:** Creates TypeScript types from your schema

**Success output:**
```
Prisma schema loaded from prisma/schema.prisma.
✔ Generated Prisma Client (v7.8.0) to ./node_modules/@prisma/client
```

---

### 2. Push Schema to Supabase Database

```bash
source .env.local && npx prisma db push --accept-data-loss --force-reset
```

**What it does:**
- Creates all 14 tables in your Supabase database
- Sets up all relationships and indexes
- Resets existing database (--force-reset)

**Expected prompt:**
```
✔ Introspected 14 models into your schema

✔ Successfully created 14 migrations in ./prisma/migrations
```

---

### 3. Seed Demo Data

```bash
npm run seed
```

**What it does:**
- Creates 1 Admin user
- Creates 2 demo Traders  
- Creates 2 demo Clients
- Creates broker connections

**Demo credentials created:**
```
Admin:    admin@copytrade.dev / Admin@123
Trader 1: rajesh.trader@copytrade.dev / Trader@123
Trader 2: priya.trader@copytrade.dev / Trader@123
Client 1: arvind.client@copytrade.dev / Client@123
Client 2: neha.client@copytrade.dev / Client@123
```

---

### 4. Verify Database Connection

```bash
npx prisma studio
```

Opens Prisma Studio at http://localhost:5555 to view all data in browser.

---

### 5. Start Development Server

```bash
npm run dev
```

Starts Next.js on http://localhost:3000

---

## API Testing Commands

Once the server is running and database is populated:

### Test 1: Login and get auth token

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@copytrade.dev",
    "password": "Admin@123"
  }'
```

Copy the `token` from response. Use it in subsequent requests with:
```bash
-H "Cookie: auth_token=YOUR_TOKEN_HERE"
```

### Test 2: Get current user

```bash
curl -X GET http://localhost:3000/api/auth/me \
  -H "Cookie: auth_token=YOUR_TOKEN"
```

### Test 3: List all traders

```bash
curl -X GET "http://localhost:3000/api/traders?skip=0&take=10" \
  -H "Cookie: auth_token=YOUR_TOKEN"
```

### Test 4: Create a trading signal

```bash
curl -X POST http://localhost:3000/api/signals \
  -H "Content-Type: application/json" \
  -H "Cookie: auth_token=TRADER_TOKEN" \
  -d '{
    "symbol": "RELIANCE",
    "side": "BUY",
    "quantity": 10,
    "limitPrice": 2850,
    "target": 3100,
    "stopLoss": 2750,
    "notes": "Technical breakout signal"
  }'
```

### Test 5: List broker accounts

```bash
curl -X GET http://localhost:3000/api/brokers \
  -H "Cookie: auth_token=YOUR_TOKEN"
```

---

## Troubleshooting

**Error: "password authentication failed"**
- Verify DATABASE_URL password is correct (check Supabase Settings > Database)
- Ensure you're using the Project Reference (postgres.xxxxx) not your email

**Error: "could not determine a constructor for the entity"**
- Run: `npm run prisma:generate`  
- Delete node_modules/.prisma/client and try again

**Prisma config file errors**
- Delete any prisma.config.ts or prisma.config.js files
- Keep URLs only in .env.local

'''Error: "column xxx does not exist"**
- Run: `source .env.local && npx prisma db push --accept-data-loss --force-reset`
- This recreates all tables

---

## Database Tables Created

| Table | Purpose |
|-------|---------|
| `User` | All platform users |
| `Trader` | User profiles for traders |
| `Client` | User profiles for investors/clients |
| `TradeSignal` | Trading signals from traders |
| `CopiedTrade` | Auto-copied trades for followers |
| `BrokerAccount` | Connected broker accounts |
| `Follower` | Trader-client relationships |
| `Subscription` | Trader subscriptions |
| `Order` | Broker orders |
| `Position` | Open positions |
| `Holding` | Holdings metadata |
| `PasswordReset` | Password reset tokens |
| `AuditLog` | Activity audit trail |

---

## Next Steps

After successful setup:

1. Verify database with Prisma Studio
2. Test login with demo credentials
3. Test each API endpoint
4. Connect frontend forms to APIs
5. Set up real authentication with NextAuth.js (optional)

---

## Quick Reference Commands

```bash
# View database
npx prisma studio

# Generate client
npm run prisma:generate

# Push schema
source .env.local && npx prisma db push --accept-data-loss --force-reset

# Seed data
npm run seed

# Start server
npm run dev

# Build for production
npm run build
```
