# 🚀 5-Minute Quick Start

Get your Copy Trading Platform running in 5 minutes!

## Prerequisites
- Node.js 18+
- PostgreSQL running locally
- Git (optional)

## Step 1: Verify Node & PostgreSQL (1 min)

```bash
# Check Node version
node --version          # Should be v18+

# Check PostgreSQL is running
psql --version          # Should show version

# Create database (if needed)
createdb copytrade_dev
```

## Step 2: Install Dependencies (2 min)

```bash
cd /Users/abhijeetrathore/Documents/copytrade

npm install
```

Wait for installation to complete (~2 minutes).

## Step 3: Setup Database (1 min)

```bash
# Generate Prisma client
npx prisma generate

# Run migrations
npx prisma migrate dev --name init

# Seed with sample data
npm run seed
```

## Step 4: Start Development Server (1 min)

```bash
npm run dev
```

You'll see:
```
> next dev

  ▲ Next.js 16.2.7
  - Local:        http://localhost:3000
```

## 🎉 You're Done!

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Test Credentials

After seeding, use these to login:

**Admin**
- Email: `admin@copytrade.dev`
- Password: `Admin@123`

**Trader**
- Email: `rajesh.trader@copytrade.dev`
- Password: `Trader@123`

**Client**
- Email: `arvind.client@copytrade.dev`
- Password: `Client@123`

## 🔍 Verify Everything Works

1. Open http://localhost:3000
2. Create a new account or login with credentials above
3. Explore the platform

## 📚 Next Steps

After everything is running:

1. **Understand the code**: Read [ARCHITECTURE.md](ARCHITECTURE.md)
2. **See the roadmap**: Check [ROADMAP.md](ROADMAP.md)
3. **Learn patterns**: Review [QUICK_REF.md](QUICK_REF.md)
4. **Start building**: Create your first component

## 🆘 Troubleshooting

### Port 3000 already in use
```bash
PORT=3001 npm run dev
```

### PostgreSQL not running
**macOS**:
```bash
brew services start postgresql@16
```

**Linux**:
```bash
sudo systemctl start postgresql
```

### Database not found
```bash
createdb copytrade_dev
npx prisma migrate dev --name init
npm run seed
```

### Dependencies failed
```bash
rm -rf node_modules package-lock.json
npm install
```

## ✅ Success Checklist

- [x] Node and PostgreSQL installed
- [x] Dependencies installed
- [x] Database setup complete
- [x] Server running on localhost:3000
- [x] Logged in with test credentials
- [x] Can browse the app

## 📖 Documentation

| File | Purpose |
|------|---------|
| [SETUP.md](SETUP.md) | Detailed setup guide |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design |
| [ROADMAP.md](ROADMAP.md) | Development tasks |
| [QUICK_REF.md](QUICK_REF.md) | Code patterns |
| [README.md](README.md) | Project overview |

## 🎯 What to Do Next

The platform is ready! Next steps:

1. **Build UI**: Create React components with shadcn/ui
2. **Create APIs**: Add server actions in `app/api/`
3. **Build Pages**: Add dashboards in `app/(dashboard)/`
4. **Add Features**: Follow the [ROADMAP.md](ROADMAP.md)

## 💻 Common Commands

```bash
# Development
npm run dev              # Start dev server

# Database
npx prisma studio       # Open database UI
npm run seed            # Seed with sample data

# Type checking
npx tsc --noEmit        # Check for TypeScript errors

# Building
npm run build            # Build for production
```

## 🚀 Production Deployment

When ready to deploy:

1. Push code to GitHub
2. Connect to Vercel
3. Add environment variables
4. Deploy

See [SETUP.md](SETUP.md#deployment) for details.

---

**That's it! You're ready to build. Happy coding! 🎉**

For more detailed setup information, see [SETUP.md](SETUP.md)
