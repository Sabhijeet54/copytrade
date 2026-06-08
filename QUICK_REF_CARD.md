# 🎯 QUICK REFERENCE CARD

Print this or keep it open while testing!

---

## 🟦 CRITICAL: Update Kite Redirect URL FIRST

```
https://developer.kite.trade/
    ↓
Redirect URL = http://localhost:3000/api/v1/auth/callback
    ↓
Save & wait 30 seconds
```

---

## 🟦 START APP

```bash
npm run dev
# Open: http://localhost:3000
```

---

## 🟦 TEST CHECKLIST

### ✓ Can you signup as Trader?
```
/auth/signup → Choose "Trader" → trader@test.com / test123
→ should go to /dashboard/trader
```

### ✓ Can you signup as Client?
```
/auth/signup → Choose "Client" → client@test.com / test123
→ should go to /dashboard/client
```

### ✓ Can Trader broadcast signal?
```
/dashboard/trader
  → Enter: SBIN, BUY, Qty 1
  → Click "📡 Broadcast Signal"
  → Should see: "✓ Signal sent to SBIN followers!"
```

### ✓ Can Client connect Zerodha?
```
/dashboard/client
  → Click "Connect Zerodha via Secure Login"
  → Kite login page opens
  → Enter Zerodha credentials
  → [CHECK TERMINAL FOR: GET /api/v1/auth/callback]
  → Should see: "✓ Connected as [client_id]"
```

### ✓ Does end-to-end work?
```
Trader broadcasts → Client dashboard shows new order → Zerodha has order
```

---

## 🟦 WHAT TO LOOK FOR IN TERMINAL

### ✅ Callback fired (means Kite URL is correct):
```
GET /api/v1/auth/callback?request_token=...&state=...
```

### ✅ Signal broadcasted:
```
POST /api/signals 200
```

### ✅ Signal executing:
```
EXECUTE_SIGNAL job started
OrderExecutor: placing order for client_id
```

### ✅ Order placed:
```
ZerodhaAdapter.placeOrder() success
CopyTradeExecution created
```

---

## 🟦 TROUBLESHOOTING QUICK FIXES

| Problem | Check |
|---------|-------|
| Callback never fires | Kite URL saved? Try incognito |
| Dashboard 404 | Logged in? Check role (trader vs client) |
| API 401 errors | Cookie set? Logout/login again |
| Orders not appearing | Broker connected? (green ✓) |
| Zerodha errors | API key saved in master terminal? |

---

## 🟦 URLS TO REMEMBER

```
Frontend:
  /auth/login ..................... Login page
  /auth/signup .................... Signup page
  /dashboard/trader ............... Trader home
  /dashboard/client ............... Client home

APIs:
  POST /api/signals ............... Send signal
  GET /api/signals ................ List signals
  POST /api/v1/auth/broker/start .. OAuth start
  GET /api/v1/auth/callback ....... OAuth callback
  GET /api/v1/client/broker ....... Broker status
  GET /api/orders ................. Orders list
  GET /api/subscriptions .......... Followed traders

DevTools:
  Application → Cookies → auth_token (verify its there)
  Console → Check for JS errors
  Network → See which APIs called
```

---

## 🟦 database INSPECTION

```bash
# View database in browser:
npx prisma studio

# See current state:
- BrokerAccount (should be ACTIVE after OAuth)
- TradeSignal (should have new signals)
- CopyTradeExecution (should have executed orders)
- MasterConfig (should have API key + secret)
```

---

## 🟦 AUTH FLOW (Step by step)

```
1. Signup at /auth/signup
   ↓ POST /api/auth/signup
   ↓ JWT token created
   
2. AuthToken cookie set (check DevTools)
   ↓
   
3. Browser redirects to /dashboard/{role}
   
4. Middleware (proxy.ts) checks:
   - Does auth_token cookie exist?
   - Is it valid JWT?
   - Does user role match URL?
   
5. If ✓, page loads
   If ✗, redirect to /auth/login
```

---

## 🟦 OAUTH FLOW (Critical path)

```
[Client clicks "Connect Zerodha"]
        ↓
POST /api/v1/auth/broker/start
        ↓
Creates BrokerAccount (PENDING_ZERODHA)
Encodes state in DB
        ↓
Returns Kite auth URL
        ↓
window.location.href = url (redirect to Kite)
        ↓
[User logs into Zerodha]
        ↓
USER MUST APPROVE (grant permission)
        ↓
Kite redirects back to:
GET /api/v1/auth/callback?request_token=XYZ&state=ABC
        ↓
SERVER SIDE:
- Decode state from DB
- Exchange request_token for access_token
- Save BrokerSession
- Mark BrokerAccount.isActive = true
        ↓
Redirect to /dashboard/client?broker=connected
        ↓
[Dashboard shows "✓ Connected"]
```

---

## 🟦 SIGNAL EXECUTION FLOW

```
[Trader broadcasts BUY 1 SBIN]
        ↓
POST /api/signals {symbol: SBIN, side: BUY, qty: 1}
        ↓
TradeSignal created in DB
EXECUTE_SIGNAL job enqueued
        ↓
CopyTradeExecutor runs:
  1. Find all followers subscribed to this trader
  2. Filter by BrokerAccount.isActive = true
  3. For each active follower:
     - OrderExecutor.placeOrder()
     - ZerodhaAdapter talks to Zerodha API
     - Gets back orderId
     - Saves CopyTradeExecution record
        ↓
[Client sees order in dashboard]
[Order shows in Zerodha terminal]
```

---

## 🟦 ERROR RESPONSE EXAMPLES

### 401 Unauthorized
```json
{
  "error": "Unauthorized",
  "status": 401
}
```
**Fix:** Login again (token expired or cookie not sent)

### 403 Forbidden
```json
{
  "error": "Not a trader",
  "status": 403
}
```
**Fix:** Must be Trader role to access this API

### 400 Bad Request
```json
{
  "errors": {
    "symbol": ["Required"],
    "quantity": ["Must be > 0"]
  },
  "status": 400
}
```
**Fix:** Check required fields + validate data

### 500 Internal Server Error
```json
{
  "error": "Database connection failed",
  "status": 500
}
```
**Fix:** Check terminal logs for details

---

## 🟦 LOGIN CREDENTIALS (Test Users)

For testing, create these:

```
Trader Account:
  Email: trader@test.com
  Password: test123
  Role: TRADER
  
Client Account:
  Email: client@test.com
  Password: test123
  Role: CLIENT
  
Admin Account:
  Email: admin@test.com
  Password: test123
  Role: ADMIN
```

---

## 🟦 KEY FILES TO CHECK IF ERROR

| Issue | File |
|-------|------|
| Auth failing | `app/auth/login/route.ts` |
| Dashboard not loading | `app/dashboard/{role}/page.tsx` |
| Kite callback not firing | `app/api/v1/auth/callback/route.ts` |
| Signal not sending | `app/api/signals/route.ts` |
| Broker not connecting | `app/api/v1/auth/broker/start/route.ts` |
| Orders not executing | `services/trading/order-executor.ts` |
| API 404 | Check endpoint spelling + method (POST vs GET) |

---

## 🟦 USEFUL COMMANDS

```bash
# Build
npm run build

# Test build locally
npm start

# View database
npx prisma studio

# Reset database (warning: deletes all data)
npx prisma migrate reset

# Generate Prisma types (if schema changes)
npx prisma generate

# Check TypeScript errors
npx tsc --noEmit

# View environment variables
cat .env.local
```

---

## 🎯 SUCCESS CRITERIA (You know it works when...)

- [x] Trader can login → see dashboard
- [x] Client can login → see dashboard
- [x] Trader can broadcast signal → success message
- [x] Client can click "Connect Zerodha" → redirect to Kite
- [x] After Zerodha login → callback fires (terminal log shows GET /api/v1/auth/callback)
- [x] Dashboard shows "✓ Connected" + broker balance
- [x] Client dashboard shows new orders after trader broadcasts
- [x] Orders appear in Zerodha terminal

**Once all 8 ✓ → You're ready to deploy!**

---

## 🚨 IF STUCK

1. **Check terminal output first** (see what errors appear)
2. **Read WORKING_SESSION.md** (error paths section)
3. **Check specific file** (from table above)
4. **Search for "TODO" or "FIXME"** in code (might be incomplete)
5. **Check database state** with `npx prisma studio`

---

## 📞 DOCUMENTATION LINKS

```
Quick Start: ............ QUICK_START_FIX.md
Technical Details: ...... WORKING_SESSION.md
Architecture: ........... SYSTEM_ARCHITECTURE.md
Deployment: ............ DEPLOYMENT_CHECKLIST.md
Full Summary: ........... FINAL_SUMMARY.md
```

---

Good luck! 🚀
