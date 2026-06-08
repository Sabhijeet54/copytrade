# Local Setup Guide

## Prerequisites

- **Node.js**: v18+ (check with `node --version`)
- **PostgreSQL**: v14+ (local or remote)
- **npm**: v9+ (comes with Node.js)
- **Git**: For version control

## Step-by-Step Setup

### 1. Clone Repository
```bash
git clone <repository-url>
cd copytrade
```

### 2. Install Dependencies
```bash
npm install
```

This installs all required packages:
- Next.js 15
- Prisma ORM
- TypeScript
- Tailwind CSS
- shadcn/ui components
- Zod for validation
- React Hook Form
- Zustand for state management

### 3. Configure Environment

Copy example to local:
```bash
cp .env.example .env.local
```

Edit `.env.local` with your values:

```env
# Database - PostgreSQL on localhost
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/copytrade_dev?schema=public"

# Supabase (optional - for development, local values work)
NEXT_PUBLIC_SUPABASE_URL="http://localhost:54321"
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."

# NextAuth
NEXTAUTH_SECRET="generate-random-string-here"
NEXTAUTH_URL="http://localhost:3000"

# Email (optional for development)
SMTP_FROM="noreply@copytrade.dev"
```

### 4. Setup Database

#### Option A: Local PostgreSQL

**macOS (with Homebrew)**:
```bash
brew install postgresql@16
brew services start postgresql@16
createdb copytrade_dev
```

**Linux**:
```bash
sudo apt-get install postgresql postgresql-contrib
sudo systemctl start postgresql
createdb copytrade_dev
```

**Windows**:
Download and install from https://www.postgresql.org/download/windows/

#### Option B: Docker
```bash
docker run --name copytrade-db \
  -e POSTGRES_DB=copytrade_dev \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  -d postgres:16
```

#### Generate Prisma Client
```bash
npx prisma generate
```

#### Run Migrations
```bash
npx prisma migrate dev --name init
```

This:
- Creates all tables
- Sets up relationships
- Generates Prisma Client

### 5. Start Development Server

```bash
npm run dev
```

Server runs at: http://localhost:3000

### 6. Verify Setup

1. Open http://localhost:3000 in browser
2. Should see the landing page
3. Check terminal for any errors

## 🧪 Testing Setup

### View Database (Prisma Studio)
```bash
npx prisma studio
```

Opens UI at http://localhost:5555

### Run Build
```bash
npm run build
```

### Check for Errors
```bash
npx tsc --noEmit
```

## 📊 Database Management

### Create New Migration
```bash
npx prisma migrate dev --name descriptive_name
```

### Reset Database (dev only)
```bash
npx prisma migrate reset
```

### Seed Database
```bash
npx prisma db seed
```

## 🔨 Useful Commands

```bash
# Development
npm run dev              # Start dev server

# Build & Lint
npm run build            # Build for production
npm run lint             # Check for linting errors
npm run lint -- --fix    # Auto-fix issues

# Database
npx prisma studio       # Open database UI
npx prisma generate     # Generate Prisma client
npx prisma migrate dev  # Create migration

# Type checking
npx tsc --noEmit        # Check TypeScript
```

## 🚨 Troubleshooting

### Database Connection Error
```
Error: connect ECONNREFUSED 127.0.0.1:5432
```
**Solution**: Ensure PostgreSQL is running
```bash
# macOS
brew services start postgresql@16

# Linux
sudo systemctl start postgresql

# Docker
docker start copytrade-db
```

### Prisma Client Not Found
```
Error: Cannot find module '@prisma/client'
```
**Solution**: Generate Prisma client
```bash
npx prisma generate
```

### Port 3000 Already in Use
```
Error: listen EADDRINUSE: address already in use :::3000
```
**Solution**: Kill process or use different port
```bash
# Use different port
PORT=3001 npm run dev

# Or find and kill process (macOS/Linux)
lsof -ti:3000 | xargs kill -9
```

### Dependencies Installation Issues
**Solution**: Clear and reinstall
```bash
rm -rf node_modules package-lock.json
npm install
```

## 📝 Default Test Credentials

After seeding (when implemented):
- **Admin**: admin@copytrade.dev / password
- **Trader**: trader@copytrade.dev / password
- **Client**: client@copytrade.dev / password

## 🌐 Deployment Checklist

- [ ] Update `.env.production` with production values
- [ ] Set secure `NEXTAUTH_SECRET`
- [ ] Configure production database
- [ ] Run migrations on production: `npx prisma migrate deploy`
- [ ] Enable HTTPS
- [ ] Setup backup strategy

## 📚 Additional Resources

- [Next.js Docs](https://nextjs.org/docs)
- [Prisma Docs](https://www.prisma.io/docs/)
- [PostgreSQL Docs](https://www.postgresql.org/docs/)
- [TypeScript Docs](https://www.typescriptlang.org/docs/)

## ⚠️ Important

- Never commit `.env.local` to git
- Use strong passwords in production
- Enable 2FA for database access
- Regular backups of production data
- Keep dependencies updated: `npm audit fix`

---

For support, check the main README or create an issue.
