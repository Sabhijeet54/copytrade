# 📊 SYSTEM ARCHITECTURE - Live Flows

## Complete Application Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          COPYTRADE MVP ARCHITECTURE                         │
└─────────────────────────────────────────────────────────────────────────────┘

═══════════════════════════════════════════════════════════════════════════════
TRADER SIDE                         ZERODHA KITE API                  CLIENT SIDE
═══════════════════════════════════════════════════════════════════════════════

┌──────────────────────┐                                      ┌──────────────────────┐
│  TRADER DASHBOARD    │                                      │  CLIENT DASHBOARD    │
│  /dashboard/trader   │                                      │  /dashboard/client   │
└──────────────────────┘                                      └──────────────────────┘
         │                                                              │
         ├─ MasterBrokerTerminal                                        ├─ FollowerTradingPanel
         │  (Save Zerodha API Key)                                      │  (Connect Zerodha)
         │  │                                                           │  │
         │  └─> POST /api/v1/master/config                              │  └─> POST /api/v1/auth/broker/start
         │       (Store in MasterConfig table)                          │       (Create BrokerAccount record)
         │                                                              │       (Encode state + store DB)
         │                                                              │
         ├─ MasterSignalPanel ◄─────────────────────────────────────────┤
         │  (Broadcast Signal)                                          │
         │  │                                                           │ 
         │  └─> POST /api/signals                                       │  Kite OAuth Flow:
         │       (Create TradeSignal record)                            │  ┌─────────────────────────┐
         │       (Trigger EXECUTE_SIGNAL job)                           │  │ 1. Redirect to Kite     │
         │                                                              │  │                         │
         │                                                              │  └──────────┬──────────────┘
         │                                                              │             │
         │                                                              │    Kite Login Screen
         │                                                              │             │
         │                                                              ▼
         │                                                    ┌─────────────────────────┐
         │                                                    │  User enters            │
         │                                                    │  - Email                │
         │                                                    │  - Password             │
         │                                                    │  (Authenticate)         │
         │                                                    └──────────┬──────────────┘
         │                                                              │
         │                                      Kite redirects back to  │
         │                                      /api/v1/auth/callback   │
         │                                      with request_token      │
         │                                      + state params          │
         │                                                              ▼
         │                                                    ┌─────────────────────────┐
         │                                                    │ GET /api/v1/auth/      │
         │                                                    │      callback           │
         │                                                    │                         │
         │                                                    │ - Decode state          │
         │                                                    │ - Fetch MasterConfig    │
         │                                                    │ - Exchange token        │
         │                                                    │ - Save session          │
         │                                                    │ - isActive = true       │
         │                                                    └──────────┬──────────────┘
         │                                                              │
         │                                                    ✓ Connected!
         │                                                              │
         │  ◄─────────────────────────────────────────────────────────┘
         │
         │ Trader broadcasts signal:
         │ "BUY 1 SBIN at ₹500"
         │
         │ GET /api/signals?status=ACTIVE
         │ (Fetch all followers/subscribers)
         │
         └─> EXECUTE SIGNAL JOB ──────────────────────┐
             (JobQueue.enqueueJob)                    │
                                                      │
                                      ┌───────────────▼───────────────┐
                                      │   Find all Subscriptions      │
                                      │   where follower = this trader│
                                      └───────────────┬───────────────┘
                                                      │
                                      ┌───────────────▼───────────────┐
                                      │  For each Subscriber:         │
                                      │  - Check BrokerAccount active │
                                      │  - Get Zerodha credentials    │
                                      │  - Call OrderExecutor         │
                                      └───────────────┬───────────────┘
                                                      │
                                      ┌───────────────▼───────────────┐
                                      │  OrderExecutor                │
                                      │  │                            │
                                      │  ├─ Get broker adapter        │
                                      │  │  (ZerodhaAdapter)          │
                                      │  │                            │
                                      │  └─ Call placeOrder()         │
                                      │     (Uses client token +      │
                                      │      broker session)          │
                                      └───────────────┬───────────────┘
                                                      │
                                      ┌───────────────▼───────────────┐
                                      │  Zerodha API                  │
                                      │  POST /orders                 │
                                      │  (Place actual trade)         │
                                      └───────────────┬───────────────┘
                                                      │
                                      ┌───────────────▼───────────────┐
                                      │  Save CopyTradeExecution      │
                                      │  - clientId                   │
                                      │  - symbol, side, qty          │
                                      │  - brokerOrderId              │
                                      │  - status = EXECUTED          │
                                      └────────────────────────────────┘


═══════════════════════════════════════════════════════════════════════════════
DATABASE STATE CHANGES                    API RESPONSES
═══════════════════════════════════════════════════════════════════════════════

Step 1: Trader saves credentials
├─ MasterConfig ✓ (API key + secret stored)

Step 2: Client connects broker
├─ BrokerAccount.status = "PENDING_ZERODHA"
├─ BrokerAccount.state = "abc123xyz" (encoded)
├─ Client redirected to Kite

Step 3: OAuth callback fires
├─ BrokerAccount.isActive = true
├─ BrokerAccount.accessToken set
├─ BrokerSession record created
├─ Client redirected to /dashboard/client?broker=connected

Step 4: Trader broadcasts signal
├─ TradeSignal ✓ (BUY SBIN qty 1)
├─ EXECUTE_SIGNAL job enqueued

Step 5: Signal executes for each subscriber
├─ CopyTradeExecution ✓ (one per client)
├─ Zerodha order placed
└─ Order ID stored in CopyTradeExecution.brokerOrderId

═══════════════════════════════════════════════════════════════════════════════
CLIENT DASHBOARD UPDATES
═══════════════════════════════════════════════════════════════════════════════

GET /api/v1/client/broker
├─ Returns: { broker: { isActive: true, balance: 10000 } }

GET /api/subscriptions
├─ Returns: { subscriptions: [ { traderId, status } ] }

GET /api/orders
├─ Returns: { orders: [ { symbol: SBIN, side: BUY, brokerOrderId } ] }


═══════════════════════════════════════════════════════════════════════════════
CRITICAL PATH CHECKLIST
═══════════════════════════════════════════════════════════════════════════════

For complete end-to-end flow to work, check:

✓ Zerodha Kite Redirect URL = http://localhost:3000/api/v1/auth/callback
✓ MasterConfig has trader's Zerodha API key + secret
✓ Trader saved config (POST /api/v1/master/config successful)
✓ Client connected broker (BrokerAccount.isActive = true)
✓ Subscriptions exist (Client subscribed to Trader)
✓ Job queue running (EXECUTE_SIGNAL job processed)
✓ OrderExecutor called broker adapter
✓ Zerodha API accepted order (got back orderId)
✓ CopyTradeExecution saved in DB


═══════════════════════════════════════════════════════════════════════════════
API ENDPOINTS REFERENCE
═══════════════════════════════════════════════════════════════════════════════

TRADER APIs:
├─ POST /api/v1/master/config
│  └─ Save Zerodha API key + secret
├─ POST /api/signals
│  └─ Create & broadcast signal to all followers
└─ GET /api/signals?status=ACTIVE
   └─ List trader's active signals

CLIENT APIs:
├─ POST /api/v1/auth/broker/start
│  └─ Start OAuth flow → returns Kite auth URL
├─ GET /api/v1/auth/callback
│  └─ Zerodha postback → exchange token → save session
├─ GET /api/v1/client/broker
│  └─ Get client's broker status + balance
├─ DELETE /api/v1/client/broker
│  └─ Disconnect broker
├─ GET /api/v1/client/positions
│  └─ Get active positions (P&L)
├─ GET /api/subscriptions
│  └─ List followed traders
├─ GET /api/orders
│  └─ List copy-trade executions
└─ POST /api/v1/trade/kill-switch
   └─ Emergency exit all positions

═══════════════════════════════════════════════════════════════════════════════
FILE LOCATIONS
═══════════════════════════════════════════════════════════════════════════════

Frontend:
├─ app/dashboard/trader/page.tsx ..................... Trader home
├─ app/dashboard/client/page.tsx ..................... Client home
├─ components/trading/master/MasterBrokerTerminal.tsx  Credential form
├─ components/trading/master/MasterSignalPanel.tsx ... Signal broadcaster
└─ components/trading/client/FollowerTradingPanel.tsx  Broker connector

Backend APIs:
├─ app/api/v1/auth/broker/start/route.ts ............ OAuth start
├─ app/api/v1/auth/callback/route.ts ............... OAuth postback
├─ app/api/signals/route.ts ......................... Signal CRUD
├─ app/api/v1/client/broker/route.ts ............... Broker status
├─ app/api/v1/master/config/route.ts ............... Save credentials
└─ app/api/orders/route.ts .......................... List orders

Services:
├─ services/trading/copy-trading-engine.ts .......... Signal creation
├─ services/trading/copy-trade-executor.ts ......... Signal execution
├─ services/trading/order-executor.ts .............. Place orders
┐─ services/brokers/broker-session-manager.ts ...... Session handling
└─ services/brokers/zerodha-adapter.ts ............. Zerodha integration

Database:
├─ prisma/schema.prisma ............................ All models
├─ User, Trader, Client ............................ User roles
├─ BrokerAccount, BrokerSession .................... OAuth state
├─ MasterConfig ................................... Trader Zerodha creds
├─ TradeSignal .................................... Signal broadcast
├─ Subscription ................................... Follower relationship
├─ CopyTradeExecution ............................. Executed orders
└─ AuditLog ...................................... Action tracking
```

---

## Component Interaction Map

```
TRADER FLOW:
┌──────────────────────────────┐
│ MasterBrokerTerminal         │
│ (Save API Key & Secret)      │
└──────────────┬───────────────┘
               │
               ▼
        POST /api/v1/master/config
               │
               ▼
        ┌─────────────────┐
        │  MasterConfig   │
        │  DB Record      │
        └────────┬────────┘
                 │
                 │
┌────────────────▼──────────────────┐
│ MasterSignalPanel                │
│ (Enter Symbol, Qty, Direction)   │
└────────────────┬───────────────────┘
                 │
                 ▼
          POST /api/signals
                 │
                 ▼
        ┌─────────────────┐
        │  TradeSignal    │
        │  DB Record      │
        └────────┬────────┘
                 │
                 ▼
      EXECUTE_SIGNAL Job Queued
                 │
                 ▼
        ┌───────────────────────────────┐
        │ CopyTradeExecutor             │
        │ - Find subscribers            │
        │ - Create CopyTradeExecution   │
        │ - Call OrderExecutor          │
        └───────────────┬───────────────┘
                        │
                        ▼
                OrderExecutor
                        │
                        ├─ Get BrokerAccount
                        ├─ Get BrokerSession token
                        ├─ Get Zerodha adapter
                        └─> placeOrder() on Zerodha

CLIENT FLOW:
┌──────────────────────────────┐
│ FollowerTradingPanel         │
│ "Connect Zerodha"            │
└──────────────┬───────────────┘
               │
               ▼
   POST /api/v1/auth/broker/start
               │
               ├─ Create BrokerAccount
               ├─ Encode state
               └─ Return Kite auth URL
               │
               ▼
   → Kite Login (external)
               │
               ▼
   GET /api/v1/auth/callback
               │
               ├─ Decode state
               ├─ Exchange request_token for access_token
               ├─ Save BrokerSession
               └─ Mark BrokerAccount.isActive = true
               │
               ▼
   Redirect to /dashboard/client
               │
               ▼
   Dashboard shows:
   ├─ ✓ Broker connected
   ├─ Available margin
   ├─ Followed traders
   └─ Copy trade orders
```

---

## Data Flow During Signal Execution

```
SIGNAL BROADCAST TIMELINE:

T=0s   Trader clicks "📡 Broadcast Signal"
       └─> POST /api/signals {symbol: SBIN, side: BUY, qty: 1}

T=0s   Signal created in DB
       └─> TradeSignal { traderId, symbol, side, quantity, status: ACTIVE }

T=0s   Job queued
       └─> JobQueue.enqueueJob(EXECUTE_SIGNAL, sig_id)

T=0.1s CopyTradeExecutor starts
       ├─ Get all Subscriptions where traderId = this trader
       ├─ For each subscriber:
       │  ├─ Check if BrokerAccount.isActive = true
       │  ├─ If not active, create CopyTradeExecution with status: SKIPPED
       │  └─ If active, continue...
       │
       └─ OrderExecutor.placeOrder() for each active client
          └─ ZerodhaAdapter.placeOrder(client_token, order_params)

T=0.2s Order placed on Zerodha
       └─> Zerodha returns orderId

T=0.3s CopyTradeExecution saved
       └─> { clientId, signalId, symbol, side, qty, orderId, status: EXECUTED }

T=0.5s Client dashboard refreshes
       └─> GET /api/orders returns the new CopyTradeExecution

T=1s   Client sees new order in "Recent Orders" section ✓
```

---

## Error Paths & Recovery

```
SCENARIO 1: Kite Redirect URL Missing/Wrong
└─ Callback never fires (no GET /api/v1/auth/callback in logs)
└─ Client stays in "Connecting..." state
└─ RECOVERY: Update Kite app settings → try again

SCENARIO 2: MasterConfig Not Saved
└─ OrderExecutor can't find trader's Zerodha credentials
└─ CopyTradeExecution created with status: API_KEY_NOT_FOUND
└─ RECOVERY: Trader must save credentials first

SCENARIO 3: Client Broker Offline
└─ OrderExecutor finds inactive BrokerAccount
└─ CopyTradeExecution created with status: SKIPPED
└─ Client dashboard shows "✗ Offline"
└─ RECOVERY: Client clicks "Connect Zerodha" again

SCENARIO 4: Zerodha API Rejects Order
└─ OrderExecutor catches exception
└─ CopyTradeExecution saved with status: FAILED, error_message
└─ RECOVERY: Check Zerodha for issues (bad symbol, no margin, etc.)
```
