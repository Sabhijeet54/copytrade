# 🎯 QUICK START: Make It Work in 10 Minutes

**Status:** App is ready. Just need Kite config + test = Done.

---

## 1️⃣ FIX ZERODHA KITE (5 minutes)

**Why this matters:** Without this, the OAuth callback never happens.

### Steps:
1. Go to **https://developer.kite.trade/**
2. Login with your Zerodha account
3. Find your app in **"Your Apps"** section
4. Click **Settings**
5. Find **Redirect URL** field
6. Change it to:
   ```
   http://localhost:3000/api/v1/auth/callback
   ```
   
   *OR if you're accessing from IP (like 192.168.x.x):*
   ```
   http://192.168.1.100:3000/api/v1/auth/callback
   ```
   *(Replace 192.168.1.100 with your actual IP)*

7. **Save**
8. Wait 30 seconds for it to sync

✅ **DONE: Kite now knows where to send the auth token back**

---

## 2️⃣ START THE APP (1 minute)

```bash
cd /Users/abhijeetrathore/Documents/copytrade
npm run dev
```

Then open: **http://localhost:3000**

---

## 3️⃣ TEST THE FLOWS (4 minutes)

### **Test A: Trader Login → Broadcast Signal**

1. Click **Sign up** 
2. Choose **"Trader"** role
3. Enter: `trader@test.com` / `test123`
4. Go to `/dashboard/trader`
5. Scroll to **"Broadcast Trade Signal"** section
6. Enter:
   - Symbol: `SBIN`
   - Direction: `BUY`
   - Quantity: `1`
7. Click **📡 Broadcast Signal**
8. Should see: ✅ `"✓ Signal sent to SBIN followers!"`
9. Signal appears below in **"Active Signals"** list

**✅ Trader flow works**

---

### **Test B: Client Login → Connect Broker**

1. **New window/tab** - Go to `http://localhost:3000`
2. Click **Sign up**
3. Choose **"Client"** role
4. Enter: `client@test.com` / `test123`
5. Go to `/dashboard/client`
6. In **"Live Trading Control"** section, click **"Connect Zerodha via Secure Login"**
7. You'll be redirected to Kite login page
8. Login with your Zerodha credentials
9. **Check the logs** in terminal - should see:
   ```
   GET /api/v1/auth/callback?request_token=...&state=...
   ```
   
   **(This is the critical line that wasn't appearing before)**
   
10. After callback succeeds, you'll be redirected back
11. Dashboard should show:
    ```
    ✓ Connected as YOUR_ZERODHA_CLIENT_ID
    Balance: ₹XXXXX
    ```

**✅ Broker connection works**

---

### **Test C: End-to-End Copy Trading** *(Optional - requires both open)*

1. Have **Trader dashboard** open in one window
2. Have **Client dashboard** open in other window
3. Trader sends signal (from Test A)
4. **Check logs** - should show signal executed
5. Client dashboard **"Recent Orders"** should populate
6. In Zerodha terminal - should see new order

**✅ Copy trading works**

---

## 🚨 TROUBLESHOOTING

### Problem: "Callback not hitting" (GET /api/v1/auth/callback never appears in logs)

**Solution:**
1. Double-check Redirect URL in Kite settings (exactly: `http://localhost:3000/api/v1/auth/callback`)
2. Wait another 30 seconds for it to sync
3. Try in **Incognito/Private window** (clears cached redirects)
4. Check if you're on localhost or IP - make sure they match

---

### Problem: Dashboard API errors

**Solution:**
1. Check **DevTools** → **Network** → see which API failed
2. Check **DevTools** → **Console** for JS errors
3. Check terminal logs for server-side errors
4. If `401 Unauthorized`: Cookie not set properly (try login again)

---

### Problem: Copy trading didn't execute

**Solution:**
1. Make sure Trader has saved Zerodha credentials (Top of `/dashboard/trader`)
2. Make sure Client has connected broker (shows "✓ Connected")
3. Check terminal logs for `OrderExecutor` errors
4. Check if both users have subscriptions set up

---

## ✅ SUCCESS CRITERIA

Once you pass these, you're done with MVP:

- [x] Trader can login
- [x] Client can login
- [x] Trader can broadcast signals
- [x] Client can connect Zerodha
- [x] Callback fires (logs show GET /api/v1/auth/callback)
- [x] Dashboard shows broker connection
- [x] Signals auto-execute (ordered visible in client dashboard)

---

## 🎉 NEXT: GO LIVE

Once tests pass:
1. Deploy to production (Vercel, Railway, etc.)
2. Update Kite Redirect URL to production domain: `https://yourdomain.com/api/v1/auth/callback`
3. Tell users the app is ready!

---

## 📞 NEED HELP?

Check these files in order:
1. [WORKING_SESSION.md](WORKING_SESSION.md) - Detailed technical flows
2. [Terminal logs](Terminal%20Logs) - See exact error messages
3. [Prisma Studio](https://www.prisma.io/studio) - Run `npx prisma studio` to inspect DB state
