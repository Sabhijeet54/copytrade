# Quick Reference Guide

## 🚀 Start Development

```bash
# Install dependencies
npm install

# Setup database
npx prisma migrate dev --name init
npm run seed

# Start server
npm run dev

# Open http://localhost:3000
```

## 📁 Where to Add Code

| Task | Location |
|------|----------|
| **New API endpoint** | `app/api/[feature]/route.ts` |
| **New page** | `app/(dashboard)/[role]/page.tsx` |
| **New component** | `components/dashboard/MyComponent.tsx` |
| **New store** | `store/my-store.ts` |
| **New service** | `services/[feature]/my-service.ts` |
| **New validation** | `lib/schemas/my-schema.ts` |
| **New type** | `types/index.ts` (or new file) |

## 🗂️ File Organization

### Create a feature

1. Create schema: `lib/schemas/feature.ts`
   ```typescript
   export const mySchema = z.object({
     field: z.string(),
   });
   ```

2. Create service: `services/feature/my-service.ts`
   ```typescript
   export class MyService {
     static async doSomething() { }
   }
   ```

3. Create API route: `app/api/feature/route.ts`
   ```typescript
   export async function POST(req: Request) {
     const data = mySchema.parse(await req.json());
     // ... logic
   }
   ```

4. Create component: `components/dashboard/Feature.tsx`
   ```typescript
   export function Feature() { }
   ```

5. Create page: `app/(dashboard)/role/feature/page.tsx`
   ```typescript
   import { Feature } from "@/components/dashboard/Feature";
   export default function Page() {
     return <Feature />;
   }
   ```

## 💾 Database Operations

```typescript
import { prisma } from "@/lib/db/prisma";

// Create
const user = await prisma.user.create({
  data: { email: "test@example.com", /* ... */ },
});

// Read
const user = await prisma.user.findUnique({
  where: { id: "123" },
  include: { trader: true }, // For relations
});

// Update
const user = await prisma.user.update({
  where: { id: "123" },
  data: { name: "New Name" },
});

// Delete
await prisma.user.delete({
  where: { id: "123" },
});

// Query
const users = await prisma.user.findMany({
  where: { role: "TRADER" },
  orderBy: { createdAt: "desc" },
  skip: 0,
  take: 10,
});
```

## 🔒 Validation

```typescript
import { z } from "zod";

// Define schema
const mySchema = z.object({
  email: z.string().email(),
  age: z.number().min(18),
  role: z.enum(["ADMIN", "USER"]),
});

type MySchema = z.infer<typeof mySchema>;

// Use in API
export async function POST(req: Request) {
  const data = mySchema.parse(await req.json()); // Throws if invalid
  // data is now type-safe
}

// Use in form
const result = mySchema.safeParse(formData);
if (!result.success) {
  // result.error has details
}
```

## 🎣 Using Stores

```typescript
import { useAuthStore, useTradingStore } from "@/store";

// In component
export function MyComponent() {
  const { user, logout } = useAuthStore();
  const { activeSignals, setActiveSignals } = useTradingStore();

  return (
    <div>
      <p>User: {user?.name}</p>
      <button onClick={logout}>Logout</button>
    </div>
  );
}
```

## 🔌 Working with Brokers

```typescript
import { BrokerFactory } from "@/services/brokers";
import { BrokerType } from "@/types";

// Create adapter
const adapter = BrokerFactory.createAdapter(
  BrokerType.ZERODHA,
  { userId: "123" }
);

// Connect
await adapter.connect();

// Get data
const profile = await adapter.getProfile();
const holdings = await adapter.getHoldings();
const positions = await adapter.getPositions();

// Trade operations
const order = await adapter.placeOrder({
  symbol: "RELIANCE",
  side: "BUY",
  quantity: 100,
  price: 2650,
});
```

## 📤 Copy Trading

```typescript
import { CopyTradingEngine } from "@/services/trading";

// Create signal
const signal = await CopyTradingEngine.createTradeSignal(
  traderId,
  "RELIANCE",
  "BUY",
  100,
  2650,
  2500, // stopLoss
  2850  // target
);

// Copy to followers
await CopyTradingEngine.copyTradeToFollowers(signal.id);

// Close trade
await CopyTradingEngine.closeTradeSignal(signal.id, 2800);

// Get stats
const stats = await CopyTradingEngine.getTraderStats(traderId);
```

## 🔑 Authentication Flow

```typescript
// Schema validation
import { signUpSchema, signInSchema } from "@/lib/schemas";

// API Route: POST /api/auth/signup
export async function POST(req: Request) {
  const input = signUpSchema.parse(await req.json());
  // Create user with hashed password
  const user = await prisma.user.create({
    data: {
      email: input.email,
      password: hashPassword(input.password),
      role: input.role,
      // ...
    },
  });
  return Response.json(user);
}

// Use store for session
useAuthStore().setUser(user);
```

## 📝 Router Structure

```
Domain-Based Routing:

(auth)/
  - login
  - signup
  - forgot-password

(dashboard)/
  - admin/
    - page (overview)
    - users
    - logs
  - trader/
    - page (overview)
    - signals
    - followers
  - client/
    - page (overview)
    - brokers
    - traders
    - trades
```

## 🧪 Common Commands

```bash
# Database
npx prisma migrate dev --name migration_name  # Create migration
npx prisma migrate reset                      # Reset DB (dev only)
npx prisma studio                             # Open DB UI
npx prisma generate                           # Generate client

# Development
npm run dev         # Start dev server
npm run build       # Build for production
npm run lint        # Check code quality
npm run seed        # Seed database

# Prisma
npm run prisma:generate   # Generate Prisma client
npm run prisma:migrate    # Create migration
npm run prisma:studio     # Open Prisma Studio
```

## 📦 Adding Dependencies

```bash
# UI Components (shadcn/ui)
npx shadcn@latest add button
npx shadcn@latest add card
npx shadcn@latest add form
# See https://ui.shadcn.com/docs/components/

# NPM Packages
npm install new-package
npm install -D new-dev-package
```

## 🚨 Error Handling Pattern

```typescript
// API Route
export async function POST(req: Request) {
  try {
    const input = mySchema.parse(await req.json());
    const result = await MyService.doSomething(input);
    return Response.json({ success: true, data: result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: error.errors },
        { status: 400 }
      );
    }
    return Response.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
```

## 📞 Need Help?

| Topic | File |
|-------|------|
| Setup | SETUP.md |
| Architecture | ARCHITECTURE.md |
| Tasks | ROADMAP.md |
| Project Overview | PROJECT_SUMMARY.md |
| Main Doc | README.md |

## 🎯 Typical Development Flow

1. **Design**: Define schema in `lib/schemas/`
2. **Backend**: Create service in `services/`
3. **API**: Create route in `app/api/`
4. **Frontend**: Create component in `components/`
5. **Integration**: Add page in `app/(dashboard)/`
6. **Testing**: Test with sample data

## 💡 Tips

- Type-safe with TypeScript always
- Validate all inputs with Zod
- Keep services single-responsibility
- Use Prisma relationships wisely
- Store global state in Zustand
- Organize by feature, not file type

---

**Happy coding! Check the full docs for more details.**
