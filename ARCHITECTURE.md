# Architecture Documentation

## Project Structure

```
copytrade/
├── app/                          # Next.js App Router
│   ├── api/                      # API routes (Server Actions & API endpoints)
│   │   ├── auth/
│   │   ├── trading/
│   │   ├── brokers/
│   │   └── admin/
│   ├── (auth)/                   # Auth layout group
│   │   ├── login/
│   │   ├── signup/
│   │   └── forgot-password/
│   ├── (dashboard)/              # Dashboard layout group
│   │   ├── admin/
│   │   ├── trader/
│   │   └── client/
│   ├── layout.tsx                # Root layout
│   └── page.tsx                  # Home page
│
├── components/                   # Reusable React components
│   ├── ui/                       # shadcn/ui components (Button, Card, Form, etc.)
│   ├── layout/                   # Layout components (Sidebar, Header, Navigation)
│   └── dashboard/                # Dashboard-specific components
│
├── features/                     # Feature-specific business logic
│   ├── auth/                     # Authentication features
│   ├── trading/                  # Trading features
│   └── brokers/                  # Broker-related features
│
├── services/                     # Business logic services
│   ├── brokers/
│   │   ├── types.ts              # Broker interfaces
│   │   ├── mock-adapter.ts       # Mock implementation
│   │   └── factory.ts            # Broker factory
│   └── trading/
│       └── copy-trading-engine.ts
│
├── lib/                          # Utilities and helpers
│   ├── auth/                     # Authentication utilities
│   │   └── session.ts
│   ├── db/                       # Database utilities
│   │   └── prisma.ts
│   ├── schemas/                  # Zod validation schemas
│   │   ├── auth.ts
│   │   ├── trading.ts
│   │   └── broker.ts
│   └── utils/                    # Helper functions
│       ├── password.ts
│       ├── token.ts
│       └── validators.ts
│
├── store/                        # Zustand stores (state management)
│   ├── auth-store.ts
│   └── trading-store.ts
│
├── types/                        # TypeScript type definitions
│   └── index.ts
│
├── hooks/                        # Custom React hooks
│   (to be created)
│
├── prisma/                       # Prisma ORM
│   ├── schema.prisma             # Database schema
│   └── seed.ts                   # Database seeding
│
└── package.json
```

## Design Patterns Used

### 1. **Adapter Pattern (Brokers)**
Each broker implements a common interface `IBrokerAdapter`. The `BrokerFactory` creates appropriate adapter instances.

```typescript
// Interface
interface IBrokerAdapter {
  connect(): Promise<void>;
  getProfile(): Promise<BrokerProfile>;
  placeOrder(request): Promise<Order>;
  // ... other methods
}

// Factory
class BrokerFactory {
  static createAdapter(brokerType, credentials): IBrokerAdapter {
    return new MockBrokerAdapter(credentials);
  }
}
```

**Benefits**:
- Easy to add new brokers
- Consistent interface
- Mock implementations for testing
- Real implementations can be swapped in

### 2. **Service Layer Pattern**
Business logic separated into services:
- `CopyTradingEngine` - Handles trade signal logic
- `BrokerFactory` - Creates broker adapters

### 3. **Repository Pattern (Prisma)**
All database operations through Prisma models, ensuring:
- Type safety
- Consistent data handling
- Easy to refactor

### 4. **Store Pattern (Zustand)**
Global state management with Zustand:
- `authStore` - User authentication state
- `tradingStore` - Trading related state

```typescript
const { user, setUser } = useAuthStore();
const { activeSignals, setActiveSignals } = useTradingStore();
```

### 5. **Schema Validation (Zod)**
Separate schema files for each feature:
- `lib/schemas/auth.ts` - Auth validation
- `lib/schemas/trading.ts` - Trading validation
- `lib/schemas/broker.ts` - Broker validation

## Data Flow

### Authentication Flow
```
User (Login Page)
    ↓
API Route (POST /api/auth/signin)
    ↓
Database Query (User lookup)
    ↓
Password Validation
    ↓
Session Creation
    ↓
Zustand Store Update
    ↓
Dashboard Redirect
```

### Copy Trading Flow
```
Trader (Create Signal)
    ↓
Validation (Zod schema)
    ↓
API Route (POST /api/trading/signals)
    ↓
CopyTradingEngine.createTradeSignal()
    ↓
Database: Create TradeSignal
    ↓
CopyTradingEngine.copyTradeToFollowers()
    ↓
For each Follower:
    - Create CopiedTrade record
    - Simulate execution
    - Store in database
    ↓
Zustand Store Updated
    ↓
Client Dashboard Refreshes
```

### Broker Connection Flow
```
Client (Connect Broker)
    ↓
Form + Validation
    ↓
API Route (POST /api/brokers/connect)
    ↓
BrokerFactory.createAdapter()
    ↓
Adapter.connect()
    ↓
Get Profile (Mock data)
    ↓
Store in BrokerAccount
    ↓
Success Response
```

## Key Directories Explained

### `/app/api`
- Server Actions and API routes
- Request validation with Zod
- Error handling
- Response formatting

### `/components`
- Reusable UI components
- Form components with React Hook Form
- Layouts and navigation
- Dashboard modules

### `/services`
- Business logic
- External API interactions (brokers)
- Data transformations
- No React hooks or UI

### `/lib`
- Pure utility functions
- Database client
- Validation schemas
- Authentication logic

### `/store`
- Global state (Zustand)
- Auth state
- UI state
- Transient data

### `/types`
- TypeScript interfaces
- Enums
- DTOs (Data Transfer Objects)
- No implementations

## Database Schema Highlights

### User Model
```prisma
model User {
  id        String     @id @default(cuid())
  email     String     @unique
  password  String     // Hash only
  role      Role       // ADMIN, TRADER, CLIENT
  trader    Trader?    // Optional relation
  client    Client?    // Optional relation
  // ... other fields
}
```

### Trader Model
```prisma
model Trader {
  id              String   @id
  userId          String   @unique
  followers       Follower[] // Many followers
  tradeSignals    TradeSignal[]
  // Stats fields
}
```

### Trade Flow
```
TradeSignal (created by Trader)
    ↓
    ├→ CopiedTrade (for each Follower)
    ├→ CopiedTrade (for each Follower)
    └→ CopiedTrade (for each Follower)
```

## Security Considerations

1. **Password Hashing**: Passwords hashed before storage
2. **API Validation**: All inputs validated with Zod
3. **Database Security**: Sensitive data encrypted
4. **Session Management**: Secure session tokens
5. **Role-Based Access**: RBAC for all operations
6. **Audit Logging**: Track all important actions

## Performance Optimizations

1. **Database Indexing**: Important fields indexed
2. **Pagination**: Large queries paginated
3. **Caching**: Zustand stores cache data
4. **Lazy Loading**: Components loaded on demand
5. **Query Optimization**: Prisma includes relations wisely

## Extensibility

### Adding a New Broker
1. Create `services/brokers/zerodha-adapter.ts`
2. Implement `IBrokerAdapter` interface
3. Update `BrokerFactory` switch statement
4. No other changes needed

### Adding a New Feature
1. Create folder in `/features`
2. Create schemas in `/lib/schemas`
3. Create API routes in `/app/api`
4. Create components in `/components`
5. Add store if needed in `/store`

### Adding a Dashboard
1. Create folder in `/app/(dashboard)`
2. Create layout wrapper
3. Add UI components
4. Create API routes for data

## Error Handling

- **Validation Errors**: Caught by Zod, formatted responses
- **Database Errors**: Logged, generic messages to clients
- **API Errors**: Structured error responses
- **Auth Errors**: Redirects to login

## Logging & Monitoring

- **Audit Logs**: Important actions logged to `AuditLog` table
- **Error Tracking**: Console errors in development
- **Performance**: Can add monitoring tools later

## Testing Strategy

### Unit Tests
- Utility functions (`lib/utils`)
- Validators in isolation

### Integration Tests
- API routes with database
- Broker adapters with mock data

### E2E Tests
- Complete user flows
- Dashboard interactions

---

**Note**: This is Phase 1 (Simulation). Architecture supports scaling to real broker integrations in Phase 2.
