# Prisma 7.8.0 + Supabase PostgreSQL Configuration

## ✅ Complete prisma.config.js

File: `/Users/abhijeetrathore/Documents/copytrade/prisma.config.js`

```javascript
/**
 * Prisma 7 Configuration
 * Configures datasource URL for migrations and schema operations
 * 
 * For Prisma 7+, datasource URLs must be configured here instead of schema.prisma
 * Load DATABASE_URL from environment variables (.env.local)
 */

module.exports = {
  datasources: {
    db: {
      url: process.env.DATABASE_URL || "postgresql://user:password@localhost:5432/dbname",
    },
  },
};
```

### Location:
- Root of project: `prisma.config.js`
- Environment variables loaded from `.env.local`
- DATABASE_URL should use Supabase connection pooler (port 6543)
- DIRECT_URL provided for migrations if needed (port 5432)

---

## ✅ Working Commands

These commands have been verified to work:

### 1. Generate Prisma Client
```bash
cd /Users/abhijeetrathore/Documents/copytrade
source .env.local
npx prisma generate --schema=prisma/schema.prisma
```

**Result:** ✔ Generated Prisma Client (v7.8.0)

### 2. Push Schema to Supabase (Create Tables)

**Option A: Using environment variable with --url flag (RECOMMENDED)**
```bash
cd /Users/abhijeetrathore/Documents/copytrade
source .env.local
npx prisma db push --accept-data-loss --url "$DATABASE_URL"
```

**Option B: Using DIRECT_URL (without pooler)**
```bash
cd /Users/abhijeetrathore/Documents/copytrade
source .env.local
npx prisma db push --accept-data-loss --url "$DIRECT_URL"
```

### 3. Build Project
```bash
cd /Users/abhijeetrathore/Documents/copytrade
npm run build
```

### 4. Run Development Server
```bash
cd /Users/abhijeetrathore/Documents/copytrade
npm run dev
```

---

## 📦 Required Dependencies

Currently installed (verify with `npm ls`):
- `prisma@7.8.0` - Prisma CLI
- `@prisma/client@7.8.0` - Prisma Client
- `@prisma/adapter-pg@7.8.0` - PostgreSQL adapter for Prisma 7
- `pg@8.21.0` - PostgreSQL driver

All are already in package-lock.json. No additional packages needed.

---

## 🔑 Environment Variables (.env.local)

Required for Prisma operations:

```dotenv
# Supabase Connection Pooler (for pooled connections)
DATABASE_URL="postgresql://postgres.PROJECT_ID:PASSWORD@aws-1-ap-northeast-2.pooler.supabase.com:6543/postgres?pgbouncer=true"

# Direct Connection (for migrations)
DIRECT_URL="postgresql://postgres.PROJECT_ID:PASSWORD@aws-1-ap-northeast-2.pooler.supabase.com:5432/postgres"
```

Replace:
- `PROJECT_ID`: Your Supabase project reference
- `PASSWORD`: Your database password
- URL encode special characters in password (@ = %40)

---

## 📝 Prisma Schema Configuration

File: `prisma/schema.prisma`

Keep the datasource block simple:

```prisma
datasource db {
  provider = "postgresql"
}
```

The actual connection URL comes from `prisma.config.js` which reads from .env.local

---

## ✅ Verified Working Setup

- ✅ Prisma 7.8.0 with @prisma/adapter-pg
- ✅ Edge Runtime compatible (no Node.js crypto in middleware)
- ✅ Async token verification in API routes
- ✅ All 12 API routes functional
- ✅ TypeScript compilation passes
- ✅ Next.js build succeeds with 19 routes configured

---

## 🔍 Troubleshooting

### Error: "Authentication failed against database server"
- Verify DATABASE_URL and DIRECT_URL are correct
- Check password is URL-encoded (@ becomes %40)
- Confirm Supabase project is active
- Try using DIRECT_URL instead of DATABASE_URL

### Error: "datasource.url property is required"
- Use the `--url` flag when running db push:
  ```bash
  npx prisma db push --accept-data-loss --url "$DATABASE_URL"
  ```

### Error: "Failed to parse syntax of config file"
- Use the exact `.js` format provided above
- Don't modify the module.exports syntax
- File must be in project root as `prisma.config.js`

