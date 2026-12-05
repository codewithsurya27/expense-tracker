# Cross-Platform Expense Tracker (Expo + React Native + TypeScript)

An offline-first, high-performance expense tracking mobile application built with **Expo SDK 58**, **React Native**, **Drizzle ORM + Expo SQLite**, and **TypeScript Strict Mode**.

---

## Key Features & Architecture Principles

1. **Integer Minor Units Precision**: All monetary values are strictly represented and stored as minor units (`paise`, `cents`) as integers in SQLite. No floating-point inaccuracies.
2. **Offline-First Storage**: Local embedded SQLite database with WAL journal mode, pre-seeded default categories, and automatic initialization on app launch.
3. **Multi-Currency & Time Zone Safe**: Every transaction retains its ISO-4217 currency code and user's `local_date` (`YYYY-MM-DD`) alongside UTC timestamp `occurred_at`.
4. **Soft Deletion & Undo Ready**: Transactions are soft-deleted via `deleted_at`, enabling seamless undo and future synchronization.
5. **Budgets & Spending Limits**: Dynamic monthly budgets (both category-specific and overall spend) with visual 80% / 100% threshold indicators.
6. **Visual Insights**: Category donut charts, 6-month historical trends, and top expense breakdowns powered by SQL grouping.
7. **Automated Recurring Transactions**: Automatic materialization of daily, weekly, monthly, and yearly recurring expenses on app launch with idempotency checks.
8. **Export**: Full CSV generation and sharing via device native share sheet.
9. **Biometric Security**: Optional biometric app lock (FaceID / Fingerprint) powered by `expo-local-authentication`.

---

## Project Structure

```
├── app/
│   ├── _layout.tsx              # Root Stack, DatabaseProvider, recurring runner
│   ├── (tabs)/
│   │   ├── _layout.tsx          # Tab bar navigator
│   │   ├── index.tsx            # Home: Month summary, daily groups, recent expenses
│   │   ├── insights.tsx         # Donut chart & 6-month trends
│   │   ├── budgets.tsx          # Monthly budgets and threshold limits
│   │   └── settings.tsx         # Currency, biometric lock, CSV export
│   └── expense/
│       ├── new.tsx              # Modal: Add expense
│       └── [id].tsx             # Modal: Edit & soft-delete expense
├── src/
│   ├── db/
│   │   ├── schema.ts            # Drizzle SQLite schema (categories, expenses, budgets, etc.)
│   │   ├── client.ts            # Expo SQLite database instance & initialization
│   │   └── seed.ts              # Default category definitions & seeder
│   ├── features/
│   │   ├── categories/          # Category queries & mutations
│   │   ├── expenses/            # Expense queries, hooks, and UI components
│   │   ├── budgets/             # Budget queries and calculations
│   │   ├── recurring/           # Recurring expense materialization engine
│   │   └── settings/            # Settings key-value queries
│   ├── lib/
│   │   ├── money.ts             # Minor unit conversion & Intl formatting
│   │   ├── dates.ts             # Local date handling & month ranges
│   │   └── csv.ts               # CSV serialization & expo-sharing
│   ├── store/
│   │   └── ui.ts                # Zustand global state (selected month, filters)
│   └── theme/                   # Colors, spacing, dark mode support
└── __tests__/
    ├── money.test.ts            # Money math & rounding tests
    └── dates.test.ts            # Date & month range tests
```

---

## Getting Started

### Install dependencies and EAS CLI

Use Node.js 22.13 or later for Expo SDK 58 tooling.

```bash
npm install
npm install --global eas-cli
```

### Link this app to your EAS project

Sign in to your Expo account and create/link an EAS project once:

```bash
eas login
eas init
```

### Test on a device or simulator without Expo Go

Create and install a development build. Android builds are installable APKs.

```bash
npm run build:development:android
```

For a physical iPhone or iPad, register the device with EAS before building:

```bash
eas device:create
npm run build:development:ios
```

For the iOS Simulator, build the simulator-specific app instead:

```bash
npm run build:development:ios:simulator
```

Install the build from the EAS build page or its installation link. Once the app is installed, start the Metro server in development-client mode:

```bash
npm start
```

Keep the development build installed when changing JavaScript/TypeScript. Rebuild and reinstall it whenever native dependencies or native app configuration change. Local builds are also available with `npm run android` (Android Studio/SDK required) and `npm run ios` (macOS and Xcode required).

### Prepare store builds

Build internal preview releases for device testing:

```bash
npm run build:preview:android
npm run build:preview:ios
```

Build production binaries for the stores:

```bash
npm run build:android
npm run build:ios
```

The Android production output is an Android App Bundle (AAB). EAS can manage app signing credentials during the first build. For iOS distribution you need an active Apple Developer account and an App Store Connect app whose bundle ID is `com.expensetracker.app`.

The app uses Expo SDK 58, which is built for iOS 27 and meets Apple's current minimum of Xcode 26 or later with an iOS 26 SDK for App Store uploads ([Apple's requirements](https://developer.apple.com/news/upcoming-requirements/)).

Submit the latest production build after configuring the required store credentials:

```bash
npm run submit:android
npm run submit:ios
```

Google Play submission requires a Play Console app and service-account credentials. Apple submission requires App Store Connect credentials. EAS CLI will guide you through the relevant credentials when they are not configured.

Production builds increment the remote app build number automatically. To check for Expo SDK dependency mismatches before building:

```bash
npx expo install --check
```

### Run unit tests

```bash
npm test
```

### Web deployment

`npm run build:web` exports the web app. Since SQLite uses WebAssembly on web, configure the production host to return `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin`; the local Metro server sets these headers in development.
