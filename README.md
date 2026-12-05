# Expense Tracker

An offline-first expense tracker for iPhone, Android and the web. Your data is saved on the device first, so the app works without a connection. When you sign in with a cloud account, your data syncs across your devices.

Built with **Expo SDK 58**, **React Native**, **TypeScript**, **Drizzle ORM**, **SQLite** (`expo-sqlite` on mobile, `sql.js` on the web) and **Supabase** for accounts and sync.

---

## Features

### Accounts
- Sign up and sign in with email and password, or with Google.
- Each account has its own data. Accounts are isolated from one another.
- Change your name and password from Settings.
- Sign out from Settings.
- Forgot password: email reset in cloud mode, or a recovery code in local mode.

### Sync across devices
- Expenses, budgets, categories and recurring rules sync through Supabase.
- Edits and deletes made on one device appear on the others.
- When the same item changes on two devices, the newer edit wins.
- Existing data is uploaded automatically the first time you sign in to a cloud account.
- The app syncs every 30 seconds while open, and when you return to it.
- Settings shows the last sync time, any sync problem, and a **Sync now** button.

### Expenses and income
- Add and edit expenses and income. Income defaults to the Salary category.
- Amounts are stored as whole minor units (paise, cents), so totals never have rounding errors.
- Amount fields accept only positive numbers with up to two decimals.
- Pick a category, payment method (cash, card, UPI, bank, other), date and note.
- Delete an expense with an undo option, since deletes are soft.
- Search and filter expenses by text, category, payment method, date range and amount.

### Home
- Monthly summary: balance, income, spent and savings rate.
- Overall monthly budget progress bar.
- Month-by-month navigation.
- Expenses grouped by day.

### Budgets
- Monthly budgets for each category, plus an overall monthly budget.
- Progress indicators at 80% and 100% of each budget.

### Recurring expenses
- Set up daily, weekly, monthly or yearly recurring expenses.
- Due items are added automatically when the app opens. Each run is idempotent, so nothing is duplicated.

### Insights
- **Highlights:** total spent with the change from last month, daily average, projected month-end spend, top category and savings rate.
- **What changed vs last month:** the categories with the biggest increases and decreases.
- **Savings rate for the last 6 months.**
- Category donut chart and 6-month spending trend.
- Largest expenses for the selected month.

### Settings and data
- Export all expenses to CSV and share it through the device share sheet.
- Optional biometric lock (Face ID or fingerprint) on mobile.
- Install on iPhone: add the web app to your home screen from Safari.

### Platforms
- **Web (PWA):** works in Chrome and Safari, and installs to the iPhone home screen.
- **Android and iOS:** native builds through EAS.

---

## Known limitations

- Sync runs only while the app is open. Changes made on a device that is closed reach the others once it opens again.
- Password reset by email is still being verified end to end.
- Automated tests cover the money and date helpers. Sync, auth and the UI are tested manually.

---

## Project structure

```
app/
  _layout.tsx                 Root: auth gate, per-account database, sync runner
  auth/                       Sign in, sign up, forgot password, reset password
  (tabs)/
    index.tsx                 Home: summary, daily groups, recent expenses
    insights.tsx              Highlights, charts, largest expenses
    budgets.tsx               Monthly budgets
    settings.tsx              Profile, sync status, currency, CSV, biometric lock
  expense/
    new.tsx                   Add expense or income
    [id].tsx                  Edit or delete an expense
src/
  auth/                       Local accounts, Supabase sign-in, Google sign-in
  cloud/
    supabase.ts               Supabase client
    sync.ts                   Upload, download and conflict handling
    SyncRunner.tsx            Runs sync on open, every 30 seconds and on focus
  db/
    schema.ts                 Drizzle schema
    client.tsx                Database setup per account
    syncSetup.ts              Sync columns, change-tracking triggers, category IDs
    seed.ts                   Default categories
    webStore.ts               SQLite in the browser, saved to IndexedDB
  features/
    expenses/                 Queries, hooks and components
    budgets/                  Budget queries
    recurring/                Recurring expense engine
    insights/                 Insight calculations and cards
  lib/                        Money, dates, CSV, IDs, alerts
  theme/                      Colours and dark mode
supabase/schema.sql           Cloud tables and Row Level Security
scripts/fix-web-assets.js     Web build: manifest, iPhone meta tags, Google script
__tests__/                    Money and date tests
```

---

## Setup

Requires Node.js 22.13 or later.

```bash
npm install
```

Create a `.env` file with your Supabase and Google settings. Without these, the app runs in local mode (no cloud accounts or sync).

```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=YOUR-PUBLISHABLE-KEY
EXPO_PUBLIC_GOOGLE_CLIENT_ID=YOUR-GOOGLE-CLIENT-ID
```

### Supabase

1. Run `supabase/schema.sql` once in the SQL Editor.
2. Enable the Google provider under Authentication, if you want Google sign-in.
3. Under Authentication > URL Configuration, set the Site URL and redirect URL to your deployed address (for password reset, `/auth/reset`).

### Google sign-in

In Google Cloud, add your deployed web address as an authorised JavaScript origin for the OAuth client. Google sign-in only works from origins you list there.

---

## Run

```bash
npm start           # development build (install one first, see below)
npm run web         # web version in the browser
```

### Development builds for devices

```bash
npm run build:development:android
npm run build:development:ios              # physical iPhone, register it with EAS first
npm run build:development:ios:simulator    # iOS Simulator
```

Rebuild the development app only when native dependencies or native configuration change.

---

## Web and iPhone

```bash
npm run build:web      # exports the web app to dist-web
npm run serve:web      # serves it locally
```

Deploy `dist-web` to a host that sends these headers, which the SQLite WebAssembly build needs:

```
Cross-Origin-Embedder-Policy: credentialless
Cross-Origin-Opener-Policy: same-origin-allow-popups
```

`vercel.json` already sets these for Vercel. Set the three `EXPO_PUBLIC_` variables in the host's environment settings before building, because they are baked in at build time.

To install on iPhone, open the site in Safari, tap Share, then **Add to Home Screen**. The home screen app keeps its own storage, so you sign in once there.

---

## Store builds

```bash
npm run build:preview:android
npm run build:preview:ios
npm run build:android      # Android App Bundle
npm run build:ios
npm run submit:android
npm run submit:ios
```

Google Play needs a Play Console app and service-account credentials. Apple needs an active Apple Developer account and an App Store Connect app with bundle ID `com.expensetracker.app`.

To check Expo dependency versions before a build: `npx expo install --check`.

---

## Tests

```bash
npm test
npm run typecheck
```
