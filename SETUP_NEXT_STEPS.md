# 🚀 Supabase Configuration - Final Setup Instructions

##⚠️ STATUS: Credentials Not Yet Configured

Your `.env.local` file currently contains **placeholder values** that need to be replaced with your actual Supabase credentials.

---

## Immediate Actions Required

### 1. Get Real Credentials from Supabase Dashboard

**Visit:** https://app.supabase.com > Select Project > "Connect" Button

Look for connection strings like:
```
postgresql://postgres.abc123xyz:yourpassword123@db.abc123xyz.supabase.co:6543/postgres
```

### 2. Update .env.local

Replace these lines in `.env.local`:

```env
# BEFORE (placeholders):
DATABASE_URL="postgresql://postgres.xxxxx:password@db.xxxxx.supabase.co:6543/postgres?schema=public"
DIRECT_URL="postgresql://postgres.xxxxx:password@db.xxxxx.supabase.co:5432/postgres?schema=public"

# AFTER (your actual credentials):
DATABASE_URL="postgresql://postgres.YOUR_PROJECT_REF:YOUR_PASSWORD@db.YOUR_PROJECT_REF.supabase.co:6543/postgres?schema=public"
DIRECT_URL="postgresql://postgres.YOUR_PROJECT_REF:YOUR_PASSWORD@db.YOUR_PROJECT_REF.supabase.co:5432/postgres?schema=public"
```

**Example with real values:**
```env
DATABASE_URL="postgresql://postgres.abcd1234:MySuper$ecurePass99@db.abcd1234.supabase.co:6543/postgres?schema=public"
DIRECT_URL="postgresql://postgres.abcd1234:MySuper$ecurePass99@db.abcd1234.supabase.co:5432/postgres?schema=public"
```

---

## Once You've Updated .env.local: Run These Commands

### Command 1: Generate Prisma Client
```bash
npm run prisma:generate
```

### Command 2: Push Schema to Database
```bash
source .env.local && npx prisma db push --accept-data-loss --force-reset
```

This will:
- ✅ Create all 14 tables
- ✅ Set up relationships  
- ✅ Create indexes
- ✅ Configure enums

### Command 3: Create Demo Data
```bash
npm run seed
```

### Command 4: Verify Connection
```bash
npx prisma studio
```
Opens http://localhost:5555 to view data

### Command 5: Start Development Server
```bash
npm run dev
```

---

## API Test Commands (After Server is Running)

### Login to Get Token
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@copytrade.dev",
    "password": "Admin@123"
  }'
```

**Response:**
```json
{
  "user": {
    "id": "user_id",
    "email": "admin@copytrade.dev",
    "name": "Admin User",
    "role": "ADMIN"
  },
  "token": "eyJhbGci0iOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

Copy the `token` value.

### Get Current User
```bash
curl -X GET http://localhost:3000/api/auth/me \
  -H "Cookie: auth_token=YOUR_TOKEN_HERE"
```

### List Traders
```bash
curl -X GET http://localhost:3000/api/traders \
  -H "Cookie: auth_token=YOUR_TOKEN_HERE"
```

### Create Signal
```bash
curl -X POST http://localhost:3000/api/signals \
  -H "Content-Type: application/json" \
  -H "Cookie: auth_token=YOUR_TOKEN_HERE" \
  -d '{
    "symbol": "RELIANCE",
    "side": "BUY",
    "quantity": 10,
    "limitPrice": 2850,
    "target": 3100,
    "stopLoss": 2750
  }'
```

### Get Brokers
```bash
curl -X GET http://localhost:3000/api/brokers \
  -H "Cookie: auth_token=YOUR_TOKEN_HERE"
```

---

## Demo Credentials (After Seeding)

```
Admin User:
  Email: admin@copytrade.dev
  Pass:  Admin@123

Trader 1:
  Email: rajesh.trader@copytrade.dev
  Pass:  Trader@123

Trader 2:
  Email: priya.trader@copytrade.dev
  Pass:  Trader@123

Client 1:
  Email: arvind.client@copytrade.dev
  Pass:  Client@123

Client 2:
  Email: neha.client@copytrade.dev
  Pass:  Client@123
```

---

## What Was Already Configured

✅ Prisma schema (14 tables) - `prisma/schema.prisma`
✅ Database client setup - `lib/db/prisma.ts`
✅ API endpoints (12 routes) ready
✅ Seed script ready - `prisma/seed.ts`
✅ Next.js app structure ready
✅ TypeScript types ready

---

## Remaining Steps

Once you update `.env.local` with real credentials, run these commands IN ORDER:

```bash
# 1. Generate types
npm run prisma:generate

# 2. Create tables in Supabase
source .env.local && npx prisma db push --accept-data-loss --force-reset

# 3. Populate with demo data
npm run seed

# 4. View in browser (optional)
npx prisma studio

# 5. Start app
npm run dev
```

Then test APIs using the curl commands above.

---

## Still Need Help?

Check the detailed guide: `SUPABASE_SETUP_DETAILED.md`

Key sections:
- **Getting Credentials**: Find exact values in Supabase Dashboard
- **Troubleshooting**: Common errors and solutions
- **Database Schema**: All 14 tables explained
- **API Reference**: All endpoints and examples

---

## Files Ready for Production

- ✅ `app/page.tsx` - Landing page
- ✅ `app/auth/*/page.tsx` - Auth forms
- ✅ `app/dashboard/**/page.tsx` - Dashboards (3 roles)
- ✅ `app/api/auth/*` - Auth APIs (4 endpoints)
- ✅ `app/api/traders/` - Traders API
- ✅ `app/api/signals/` - Signals API  
- ✅ `app/api/followers/` - Followers API
- ✅ `app/api/brokers/` - Brokers API
- ✅ `app/api/subscriptions/` - Subscriptions API
- ✅ `app/api/users/` - Users/Admin API
- ✅ `prisma/schema.prisma` - Complete database schema
- ✅ `prisma/seed.ts` - Demo data script
- ✅ All types and utilities

---

⏰ **Next:** Update `.env.local` and run the commands above!
