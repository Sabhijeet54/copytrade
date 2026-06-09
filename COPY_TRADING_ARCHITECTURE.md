# CORRECT COPY TRADING ARCHITECTURE

## Overview
This is a **TRUE COPY TRADING PLATFORM**, not a broker API reseller.

- **Platform owns ONE Zerodha OAuth app** (MasterConfig)
- **Traders and Clients** authenticate with their own Zerodha accounts
- **Automatic order detection** from trader's account
- **Automatic order placement** to client accounts

---

## STEP 1: Platform Setup (Admin Only)

```sql
INSERT INTO "MasterConfig" ("brokerName", "apiKey", "apiSecret")
VALUES ('ZERODHA', 'platform_zerodha_api_key', 'platform_zerodha_api_secret');
```

**These credentials are:**
- Stored ONCE in database
- Used for ALL traders and clients
- Never exposed to frontend
- Never shown in UI

---

## STEP 2: Trader Registration & OAuth

### Trader Actions:
1. Register account → Email & Password
2. Dashboard: Click **"Connect Zerodha Account"**
3. Redirected to Zerodha login page
4. Enter their OWN Zerodha credentials

### System Flow:
```
POST /api/v1/auth/broker/start
  ├─ Verify trader's auth token
  ├─ Fetch MasterConfig (platform's OAuth credentials)
  ├─ Generate OAuth state
  └─ Redirect to Zerodha Login Page:
     https://kite.zerodha.com/connect/login?api_key={platform_key}&state={state}
```

### After Trader Logs In:
```
GET /api/brokers/callback/zerodha?request_token={token}
  ├─ Exchange request_token → access_token (using platform's OAuth app)
  ├─ Save in BrokerAccount:
  │  ├─ userId: trader_id
  │  ├─ clientId: NULL (no client for traders)
  │  ├─ brokerUserId: trader's Zerodha login ID
  │  ├─ accessToken: trader's access token (encrypted)
  │  ├─ refreshToken: trader's refresh token (encrypted)
  │  └─ isActive: true
  └─ Trader ready for copy trading
```

**Database Result:**
```
BrokerAccount
├─ userId: trader-123
├─ clientId: NULL
├─ brokerUserId: ABC1234
├─ accessToken: <encrypted_trader_token>
└─ refreshToken: <encrypted_trader_refresh>
```

---

## STEP 3: Client Registration & OAuth

### Exactly Same as Trader:
1. Client registers
2. Clicks **"Connect Zerodha Account"**
3. Enters his OWN Zerodha credentials

### Result in Database:
```
BrokerAccount
├─ userId: client-456
├─ clientId: client-456  ← CLIENT FIELD SET
├─ brokerUserId: XYZ9876
├─ accessToken: <encrypted_client_token>
└─ refreshToken: <encrypted_client_refresh>
```

---

## STEP 4: Admin Assigns Clients to Trader

```sql
INSERT INTO "Follower" ("traderId", "clientId", "status")
VALUES ('trader-123', 'client-456', 'ACTIVE');
```

Now: **Trader A has Client B**

---

## STEP 5: Trader Places Order (NO FORM, NO UI)

### Real World:
- Trader logs into Zerodha app directly
- Places order: **BUY SBIN 10 @ 550**
- Order goes to Zerodha servers

### What Our System Sees:
1. Order exists in Zerodha broker account
2. Our polling service detects it

---

## STEP 6: Automatic Order Detection

```typescript
// Polling Service (runs every 1-5 seconds for active traders)
async function syncTraderOrders(traderId) {
  const brokerAccount = await prisma.brokerAccount.findFirst({
    where: { userId: traderId.userId }
  });

  // Fetch orders from Zerodha using trader's accessToken
  const zerodhaOrders = await adapter.getOrders({
    accessToken: brokerAccount.accessToken
  });

  // Compare with lastProcessedOrderId
  const newOrders = zerodhaOrders.filter(
    o => o.id > brokerAccount.lastProcessedOrderId
  );

  return newOrders; // e.g., [{ id: 12345, symbol: 'SBIN', qty: 10, ... }]
}
```

---

## STEP 7: Automatic Order Copying

```typescript
async function copyOrderToClients(traderOrder) {
  const trader = await prisma.trader.findUnique({...});

  // Get all active clients following this trader
  const clients = await prisma.follower.findMany({
    where: {
      traderId: trader.id,
      status: 'ACTIVE'
    },
    include: { client: { include: { brokerAccounts: true } } }
  });

  for (const follower of clients) {
    const clientBrokerAccount = follower.client.brokerAccounts[0];

    if (!clientBrokerAccount?.isActive) continue;

    // Place order in client's Zerodha account
    const copiedOrder = await adapter.placeOrder({
      symbol: traderOrder.symbol,
      quantity: traderOrder.quantity,
      price: traderOrder.price,
      accessToken: clientBrokerAccount.accessToken
    });

    // Log copy execution
    await prisma.copiedOrder.create({
      data: {
        traderId: trader.id,
        clientId: follower.clientId,
        traderOrderId: traderOrder.id,
        copiedOrderId: copiedOrder.id,
        status: 'FILLED'
      }
    });
  }
}
```

---

## Trader Dashboard Should Show

```
┌────────────────────────────────────────┐
│  Zerodha - Connected                   │
│  User: ABC1234                         │
├────────────────────────────────────────┤
│ Balance:      ₹5,00,000                │
│ Margin:       ₹2,50,000                │
│ Holdings:     5 stocks                 │
│ Positions:    3 open                   │
│ Clients:      4 following              │
├────────────────────────────────────────┤
│ Recent Orders:                         │
│ ✓ BUY SBIN 10 → Copied to 4 clients   │
│ ✓ SELL TCS 5 → Copied to 3 clients    │
│ ✓ BUY INFY 2 → Copied to 2 clients    │
└────────────────────────────────────────┘
```

**NO:**
- API Key field
- API Secret field
- Save Credentials button
- Signal form
- Order form

---

## Data Models

### BrokerAccount (UNIFIED)
```
┌─ For Trader:
│  ├─ userId: trader_id
│  ├─ clientId: NULL
│  └─ brokerUserId: trader's Zerodha ID
│
└─ For Client:
   ├─ userId: client_id
   ├─ clientId: client_id
   └─ brokerUserId: client's Zerodha ID
```

### Follower (Trader ↔ Client Mapping)
```
traderId (Trader-1) → clientId (Client-A, Client-B, Client-C)
```

### TraderOrder (Detection Log)
```
├─ traderId
├─ brokerAccountId
├─ brokerOrderId: "12345" (Zerodha's order ID)
├─ symbol: "SBIN"
├─ quantity: 10
├─ price: 550
└─ status: "FILLED"
```

### CopiedOrder (Copy Log)
```
├─ traderId
├─ clientId
├─ traderOrderId (reference)
├─ clientOrderId: "67890" (Order placed in client's account)
└─ status: "FILLED"
```

---

## API Endpoints Summary

| Endpoint | Method | Purpose |
|----------|--------|---------|
| POST `/api/v1/auth/broker/start` | POST | Start OAuth (both Trader & Client) |
| GET `/api/brokers/callback/zerodha` | GET | OAuth callback (both) |
| GET `/api/v1/trader/broker` | GET | Trader's broker status & balance |
| DELETE `/api/v1/trader/broker` | DELETE | Disconnect trader's broker |
| GET `/api/v1/client/broker` | GET | Client's broker status & balance |
| GET `/api/v1/trader/orders` | GET | List trader's recent orders (auto-detected) |
| GET `/api/v1/trader/copied-orders` | GET | Execution log of copied orders |

---

## What This Fixes

❌ **REMOVED:**
- Platform asking traders for API credentials
- API Key / API Secret form
- "Save Master Settings" on trader dashboard
- Manual signal broadcasting
- Quantity input forms

✅ **CORRECT:**
- Platform manages ONE OAuth app globally
- Traders + Clients auth with OWN Zerodha accounts
- Automatic order detection from broker
- Automatic order copying to clients
- Real broker data in dashboard
- Zero credential management on trader side

---

## Deployment Checklist

- [ ] MasterConfig populated with real Zerodha OAuth app credentials
- [ ] Trader dashboard shows broker connection status (✅ Implemented)
- [ ] Trader OAuth flow working (✅ Implemented)
- [ ] Client OAuth flow working (✅ Already exists)
- [ ] Order detection polling service (still needed)
- [ ] Order copying service (still needed)
- [ ] Execution logging (database tables ready)
- [ ] Dashboard stats real (balance, holdings, margin)
