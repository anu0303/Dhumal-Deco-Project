# DhumalDeco – Before the website goes live

Everything in the code is ready. These items need **Satish's real details** or a **decision**. Right now the
website uses test values so it can be shown and tested.

## 1. From Satish (Dhumal Decorator)

| What | Where to change it | Test value now |
|---|---|---|
| Phone number (calls) | `src/data/site.js` → `phone` | 9000000000 |
| WhatsApp number | `src/data/site.js` → `whatsapp` | 9000000000 |
| Working hours | `src/data/site.js` → `hours` | Mon–Sun, 9 am – 8 pm |
| UPI ID (money goes here) | `backend/.env` → `UPI_ID` | your own UPI ID for testing |
| Email for booking / payment alerts | `backend/.env` → `ADMIN_EMAIL` | your email for testing |
| How many events he can do on one day | Admin → Events & Packages → "Events you can take on one day" | 2 |
| Prices and packages | Admin → Events & Packages | starting prices from `events.js` |
| Photos of his own work | Admin → Our Designs (upload), and replace the photos in `src/assets` | sample photos |
| Refund rules and terms | `src/pages/Policy.jsx` | sample rules — Satish must approve them |
| FAQ answers (areas covered etc.) | `src/pages/Contact.jsx` → `FAQ` | sample answers |

## 2. Payments

- Free option (works now): UPI QR + Satish confirms each payment from the email button.
- Automatic option: a payment gateway (Razorpay / Cashfree). Needs an account and KYC in Satish's name,
  then `PAYMENT_MODE=razorpay` and the keys in `backend/.env`.

## 3. Security settings in `backend/.env` (live site)

- `AUTH_SECRET` – a long random text (see `.env.example` for the command)
- `ADMIN_PASSWORD` – a strong password only Satish knows
- `SITE_URL` – the real website address, e.g. `https://dhumaldeco.in`
- `NODE_ENV=production` – switches on HTTPS-only and the strict security headers
- Remove `EMAIL_MODE=console` so real emails are sent

## 4. Hosting (see DEPLOY.md)

Domain name, HTTPS, database, daily database backups.

**Start with a clean database on the live site.** The test accounts, bookings and payments you made while testing stay
on your computer only — the live site gets a new, empty database (tables are created automatically on the first start).

## 5. Optional clean-up (files the website no longer uses)

These can be deleted from the project folder. The website works the same with or without them.

- `src/pages/HinduWedding.jsx` (old page, not linked anywhere)
- `backend/paymentProofRoute.js` (old payment-screenshot upload, no longer used) and the old `*-proof.png` files directly
  inside `backend/uploads/` (test screenshots — the website no longer shows them to anyone)
- In `public/`: `logo-option-B.svg`, `logo-option-C.svg`, `logo-old.png` (logo drafts)
- In `src/assets/`: `christian.jpg`, `wed-christian-2.jpg`, `Corporate.jpg`, `corp-1.jpg`, `corp-2.jpg`
  (Christian wedding / corporate — removed from the site), and the older photos
  `Anniversary.jpg`, `Anniversary2–5.jpg`, `BabyShower.webp`, `BabyShower1–3.jpg`, `Birthday.jpg`, `Birthday1.jpg`,
  `Birthday2.jpg`, `Enagagement.jpg`, `engagement.jpg`, `engagement1.jpg`, `engagement2.jpg`, `haldi.webp`, `hindu.jpg`,
  `hwedding.jpg`, `marriage.webp`, `mehendi.webp`, `mj.jpg`, `mj1.jpg`, `mj2.jpg`, `wedding.webp`, `react.svg`, `vite.svg`
