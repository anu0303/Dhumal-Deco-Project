# Putting DhumalDeco online (live website)

The whole website runs as **one app**: the Node backend also serves the React pages.
This guide uses **Railway** (railway.com), which hosts the app, the MySQL database and the photo
storage in one place. The Hobby plan is about **$5/month** (check railway.com/pricing for the current price).

---

## 0. Before you start (on your computer)

1. The project must be on **GitHub** (private repository is fine).
   `.env` files and uploaded photos are NOT uploaded — `.gitignore` already takes care of that.
2. Test that the live build works on your computer:
   ```
   npm run build:all
   npm start
   ```
   Open http://localhost:5000 — the full website should load (no `npm run dev` needed).

---

## 1. Create the project on Railway

1. Go to **railway.com** → sign in with GitHub.
2. **New Project → Deploy from GitHub repo** → choose the DhumalDeco repository.
3. Click the new service → **Settings**:
   - **Build Command:** `npm run build:all`
   - **Start Command:** `npm start`
4. In the same project click **+ New → Database → MySQL**.

## 2. Permanent storage for photos

Uploaded photos (Our Designs, custom-theme reference photos) must survive restarts.

1. Click the website service → **+ New → Volume** (or right-click → Attach volume).
2. **Mount path:** `/data`

## 3. Settings (environment variables)

Click the website service → **Variables** → add these (same names as `backend/.env`):

| Variable | Value |
|---|---|
| `DB_HOST` | `${{MySQL.MYSQLHOST}}` |
| `DB_PORT` | `${{MySQL.MYSQLPORT}}` |
| `DB_USER` | `${{MySQL.MYSQLUSER}}` |
| `DB_PASSWORD` | `${{MySQL.MYSQLPASSWORD}}` |
| `DB_NAME` | `${{MySQL.MYSQLDATABASE}}` |
| `AUTH_SECRET` | a long random text (see below) |
| `ADMIN_LOGIN_EMAIL` | the admin login email |
| `ADMIN_PASSWORD` | a strong admin password |
| `UPI_ID` | Dhumal Decorator's UPI ID |
| `UPI_NAME` | `Dhumal Decorator` |
| `PAYMENT_MODE` | `upi_qr` |
| `EMAIL_USER` | the business Gmail |
| `EMAIL_PASS` | the 16-letter Gmail App Password |
| `ADMIN_EMAIL` | where the decorator gets alerts |
| `UPLOADS_DIR` | `/data/uploads` |
| `TZ` | `Asia/Kolkata` |

Make the `AUTH_SECRET` on your computer with:
```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Do NOT set `EMAIL_MODE` (it must be empty so real emails are sent).

## 4. Get the web address

Website service → **Settings → Networking → Generate Domain**.
You get an address like `dhumaldeco-production.up.railway.app` — the website is live there.

The database tables are created automatically on the first start (check **Deployments → Logs** for
`✅ Users and bookings tables ready`).

## 5. Own domain (optional, e.g. dhumaldeco.com)

1. Buy the domain (GoDaddy, Hostinger, Namecheap… about ₹800–1,000/year).
2. Railway → **Settings → Networking → Custom Domain** → type the domain.
3. Railway shows a **CNAME** record → add it in the domain seller's DNS settings.
   HTTPS (the padlock) is set up automatically.

## 6. After going live — checklist

- [ ] Sign up as a customer, book, and pay a small real amount by UPI QR.
- [ ] Log in at `/admin` with the new admin password → **UPI to Verify** → Confirm.
- [ ] Check the emails arrive (and not in Spam).
- [ ] In **Our Designs**, upload Dhumal Decorator's real work photos.
- [ ] Confirm the package prices in `src/data/events.js` and the refund rules in
      `src/pages/Policy.jsx` with the client.

## Updating the live website later

Push your changes to GitHub — Railway rebuilds and redeploys automatically.
