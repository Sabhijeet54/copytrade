# ✅ FINAL DEPLOYMENT CHECKLIST

**This is your go/no-go list before launching MVP**

---

## 🟦 PRE-DEPLOYMENT (Setup Phase)

- [ ] Zerodha Kite app created in developer console
- [ ] API Key obtained from Kite
- [ ] API Secret obtained from Kite
- [ ] Redirect URL set in Kite: `http://localhost:3000/api/v1/auth/callback`
- [ ] Environment variables set:
  ```
  DATABASE_URL=your_supabase_postgres_url
  NEXT_PUBLIC_KITE_API_KEY=your_api_key
  JWT_SECRET=your_secret_key
  ```

---

## 🟦 LOCAL TESTING (Development)

### Database & Migrations
- [ ] Run `npx prisma migrate dev`
- [ ] Run `npx prisma generate`
- [ ] Run `npm run build` (should succeed with no errors)
- [ ] Run `npm run dev` (app starts at http://localhost:3000)

### Authentication Flow
- [ ] Signup page loads at `/auth/signup`
- [ ] Can create **Trader** account (email/password)
- [ ] Can create **Client** account (email/password)
- [ ] After signup, redirected to role-based dashboard
- [ ] Login works (can logout and log back in)
- [ ] Auth token cookie set in DevTools

### Trader Dashboard
- [ ] `/dashboard/trader` loads without 404
- [ ] **MasterBrokerTerminal** form visible
- [ ] Can enter Zerodha API Key & Secret
- [ ] Click "Save Configuration" → success message
- [ ] **MasterSignalPanel** visible below
- [ ] Can enter symbol, qty, side
- [ ] Click "📡 Broadcast Signal" → success message
- [ ] Signal appears in "Active Signals" section

### Client Dashboard  
- [ ] `/dashboard/client` loads without 404
- [ ] **Broker Connection** section shows "Not connected"
- [ ] Click "Connect Zerodha" → redirected to Kite login
- [ ] Kite login page loads (not 404)
- [ ] Log in with Zerodha credentials
- [ ] **Check terminal logs** for:
  ```
  GET /api/v1/auth/callback?request_token=...&state=...
  ```
  *(This is the critical line - should appear)*
- [ ] After callback, redirected back to dashboard
- [ ] **Broker Connection** now shows:
  - ✓ Connected as [your_zerodha_client_id]
  - Balance: ₹[amount]
- [ ] Click "Refresh P&L" (should not error)

### Signal Broadcast & Execution
- [ ] Have Trader and Client windows open side-by-side
- [ ] Trader broadcasts: "BUY 1 SBIN"
- [ ] Check server logs for `EXECUTE_SIGNAL` job
- [ ] Check server logs for `OrderExecutor` starting
- [ ] Client dashboard "Recent Orders" updates with new order
- [ ] Check Zerodha terminal - order should appear there
- [ ] Check database with `npx prisma studio`:
  - `CopyTradeExecution` record created
  - `status: "EXECUTED"`
  - `brokerOrderId` populated

### Error Handling
- [ ] Try logging in with wrong password → error message
- [ ] Disconnect broker, try to broadcast signal → error
- [ ] Close trader window while trading → client eventually sees failure
- [ ] No uncaught exceptions in console (check DevTools)

---

## 🟦 PRODUCTION DEPLOYMENT (Vercel/Railway/etc)

### Build Verification
- [ ] `npm run build` succeeds
- [ ] No TypeScript errors
- [ ] No missing environment variables

### Environment Setup
- [ ] `DATABASE_URL` points to **production** database
- [ ] `NEXT_PUBLIC_KITE_API_KEY` set to production API key
- [ ] `JWT_SECRET` set to strong random value (e.g., `openssl rand -base64 32`)
- [ ] All secrets stored in deployment platform's env config (not in `.env`)

### Zerodha Configuration
- [ ] Update Kite Redirect URL to **production domain**:
  ```
  https://yourdomain.com/api/v1/auth/callback
  ```
- [ ] Wait 30 seconds for sync
- [ ] Test in staging first if possible

### Deployment Platform
- [ ] Node.js version compatible (16.x or higher)
- [ ] Build command: `npm run build`
- [ ] Start command: `npm start`
- [ ] Port: `3000`
- [ ] Cooldown/health checks configured
- [ ] Error logs accessible

### First Production Test
- [ ] Deploy to production URL
- [ ] Test signup/login flows
- [ ] Test Zerodha OAuth (use **staging** Zerodha if possible)
- [ ] Monitor error logs for 1 hour after deployment

---

## 🟦 MONITORING & MAINTENANCE

### Weekly Checks
- [ ] No uncaught errors in production logs
- [ ] Zerodha OAuth callback working (check logs)
- [ ] Copy-trade execution jobs completing
- [ ] Database connections stable
- [ ] No memory leaks (check process memory)

### Monthly Tasks
- [ ] Review JWT token expiration times
- [ ] Check Zerodha API rate limits
- [ ] Backup database
- [ ] Review security logs
- [ ] Test disaster recovery

### Runtime Monitoring
- Add monitoring for:
  - [ ] HTTP response times (target: <500ms)
  - [ ] Database query times (target: <100ms)
  - [ ] Job queue processing time (target: <5s per signal)
  - [ ] API error rates (alert if >1%)
  - [ ] OAuth callback success rate (should be >95%)

---

## 🟦 SECURITY CHECKLIST

- [ ] JWT secrets not exposed in logs
- [ ] API keys stored in environment only
- [ ] HTTPS enforced in production
- [ ] CORS configured (only allow your domain)
- [ ] Rate limiting on auth endpoints (prevent brute force)
- [ ] SQL injection prevented (Prisma handles this)
- [ ] XSS protection (Next.js handles this)
- [ ] CSRF protection on forms
- [ ] Sensitive data not logged (passwords, tokens)
- [ ] Database credentials not in code
- [ ] No console.log statements with secrets

---

## 🟦 PERFORMANCE TARGETS

| Metric | Target | Current |
|--------|--------|---------|
| Page load time | <2s | ? |
| API response time | <500ms | ? |
| Zerodha callback time | <3s | ? |
| Signal execution per client | <500ms | ? |
| Dashboard data fetch | <1s | ? |

*Update "Current" column after testing*

---

## 🟦 KNOWN LIMITATIONS (For Your Reference)

- [ ] Copy-trading only works if client is online (connected)
- [ ] Signals execute synchronously (if one fails, next is skipped)
- [ ] No partial order execution (all-or-nothing)
- [ ] Emergency stop is client-side only (not auto-stop)
- [ ] No webhooks for real-time updates (polling only)

**Future improvements:**
- Async signal execution (queue each client separately)
- Partial execution with retry logic
- Real-time WebSocket updates
- Backtesting for signals
- Performance analytics

---

## 🟦 ROLLBACK PLAN (If Issues)

**If production is broken:**

1. **Check error logs immediately** (last 50 lines)
2. **Identify root cause:**
   - Database down? → Check connection
   - API errors? → Check Zerodha status
   - Auth issues? → Check JWT secret
   - Build issues? → Revert last deployment

3. **Quick fixes (1-5 mins):**
   - Restart app (redeploy)
   - Clear cache (`npm run build` fresh)
   - Check environment variables set correctly

4. **If still broken:**
   - Revert to last known good version
   - Notify users (status page)
   - Investigate in staging

5. **Never:**
   - Don't modify production database manually
   - Don't change Zerodha settings mid-incident
   - Don't stop the app without notification

---

## 🚀 GO LIVE CRITERIA

**All of these must be true:**

- [ ] Local testing: ✅ All 7 test flows pass
- [ ] Production deployment: ✅ No errors in logs
- [ ] OAuth callback: ✅ GET /api/v1/auth/callback fires
- [ ] Broker connection: ✅ Client can connect Zerodha
- [ ] Signal broadcast: ✅ Trader can send signal
- [ ] Order execution: ✅ Client's order appears in Zerodha
- [ ] Dashboard: ✅ All pages load data without errors
- [ ] Security: ✅ No secrets in logs/code
- [ ] Performance: ✅ <2s page loads

**If any fail: DO NOT LAUNCH** ⛔

---

## 📞 EMERGENCY CONTACTS

When something breaks:

1. **Check logs first** (terminal, dashboard, database)
2. **Consult [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md)** (error paths section)
3. **Check [WORKING_SESSION.md](WORKING_SESSION.md)** (troubleshooting)
4. **If still stuck: Check specific files:**
   - Auth issues → `app/auth/login/route.ts`
   - Broker issues → `app/api/v1/auth/callback/route.ts`
   - Signal issues → `app/api/signals/route.ts`
   - Order issues → `services/trading/order-executor.ts`

---

## ✨ FINAL SIGN-OFF

**Developer:** _______________  Date: _______

**QA/Tester:** _______________  Date: _______

**Product Owner:** _______________  Date: _______

Once all three sign off and all ✅ are checked, you're ready to launch! 🎉
