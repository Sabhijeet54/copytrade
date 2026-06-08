# 📚 Documentation Index

## Getting Started

- **[README.md](README.md)** - Project overview and features
- **[QUICK_REF.md](QUICK_REF.md)** - Quick reference for common tasks
- **[SETUP.md](SETUP.md)** - Local development setup guide

## Architecture & Design

- **[ARCHITECTURE.md](ARCHITECTURE.md)** - System design, patterns, and data flow
- **[PROJECT_SUMMARY.md](PROJECT_SUMMARY.md)** - Complete project overview

## Development

- **[ROADMAP.md](ROADMAP.md)** - Implementation tasks and phases
- **[QUICK_REF.md](QUICK_REF.md)** - Code examples and patterns

## Key Files

- **[package.json](package.json)** - Dependencies and scripts
- **[tsconfig.json](tsconfig.json)** - TypeScript configuration
- **[.env.example](.env.example)** - Environment variables template
- **[prisma/schema.prisma](prisma/schema.prisma)** - Database schema

## Code Organization

### Database & ORM
- `primsa/schema.prisma` - Complete database schema
- `prisma/seed.ts` - Sample data for development
- `lib/db/prisma.ts` - Prisma client setup

### Types & Validation
- `types/index.ts` - TypeScript type definitions
- `lib/schemas/auth.ts` - Authentication validation
- `lib/schemas/trading.ts` - Trading validation
- `lib/schemas/broker.ts` - Broker validation

### Services & Business Logic
- `services/brokers/` - Broker adapter pattern
- `services/trading/copy-trading-engine.ts` - Trading logic
- `lib/utils/` - Helper functions

### State Management
- `store/auth-store.ts` - Authentication state
- `store/trading-store.ts` - Trading state

## Navigation

### For Setup
1. Start with [SETUP.md](SETUP.md)
2. Then see [QUICK_REF.md](QUICK_REF.md) for commands

### For Understanding Code
1. Read [ARCHITECTURE.md](ARCHITECTURE.md)
2. Review [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md)
3. Check `types/index.ts` for data models

### For Development
1. See [QUICK_REF.md](QUICK_REF.md) for code patterns
2. Check [ROADMAP.md](ROADMAP.md) for what to build
3. Reference [ARCHITECTURE.md](ARCHITECTURE.md) for design patterns

### For Deployment
1. Review [SETUP.md](SETUP.md) deployment section
2. Check environment variables in [.env.example](.env.example)

## Folder Structure

```
copytrade/
├── Documentation
│   ├── README.md              - Main documentation
│   ├── SETUP.md               - Development setup
│   ├── ARCHITECTURE.md        - System design
│   ├── ROADMAP.md             - Implementation tasks
│   ├── PROJECT_SUMMARY.md     - Project overview
│   ├── QUICK_REF.md           - Quick reference
│   └── INDEX.md               - This file
│
├── App Code
│   ├── app/                   - Next.js pages & routes
│   ├── components/            - React components
│   ├── features/              - Feature logic
│   ├── services/              - Business logic
│   ├── lib/                   - Utilities & helpers
│   ├── store/                 - State management
│   └── types/                 - TypeScript definitions
│
├── Database
│   ├── prisma/schema.prisma   - Database schema
│   └── prisma/seed.ts         - Sample data
│
└── Config
    ├── package.json           - Dependencies
    ├── tsconfig.json          - TypeScript config
    ├── .env.example           - Environment template
    └── next.config.ts         - Next.js config
```

## Common Tasks

### Getting Started
```bash
npm install
npx prisma migrate dev --name init
npm run seed
npm run dev
```

### Creating a Feature
See [QUICK_REF.md](QUICK_REF.md) "Create a feature" section

### Working with Database
See [QUICK_REF.md](QUICK_REF.md) "Database Operations" section

### Understanding Architecture
See [ARCHITECTURE.md](ARCHITECTURE.md) "Design Patterns" section

## External References

- [Next.js Documentation](https://nextjs.org/docs)
- [Prisma Documentation](https://www.prisma.io/docs/)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [Zod Documentation](https://zod.dev)
- [Zustand Documentation](https://github.com/pmndrs/zustand)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [shadcn/ui Documentation](https://ui.shadcn.com)

## MVP Phases

### Phase 1 (Current) ✅
- Foundation complete
- Database schema defined
- Services created
- Ready for component development

### Phase 2 (Next)
- Real broker APIs
- UI components
- User dashboards
- API endpoints

### Phase 3 (Future)
- Payment integration
- Advanced analytics
- Mobile app
- Live trading

## Support

- **Issues**: Check [SETUP.md](SETUP.md) troubleshooting section
- **Questions**: Review [QUICK_REF.md](QUICK_REF.md) or [ARCHITECTURE.md](ARCHITECTURE.md)
- **Code patterns**: See [QUICK_REF.md](QUICK_REF.md) examples

## Status

- **Project Name**: Copy Trading Platform
- **Version**: 0.1.0 (MVP Phase 1)
- **Status**: Foundation Complete
- **Last Updated**: June 2026
- **Node Version**: 18+
- **Database**: PostgreSQL

## Quick Links

| Need | Read |
|------|------|
| Setup instructions | [SETUP.md](SETUP.md) |
| Code patterns | [QUICK_REF.md](QUICK_REF.md) |
| System design | [ARCHITECTURE.md](ARCHITECTURE.md) |
| What to build | [ROADMAP.md](ROADMAP.md) |
| Package info | [package.json](package.json) |
| Database | [prisma/schema.prisma](prisma/schema.prisma) |

---

**Start with [SETUP.md](SETUP.md) to get started!**
