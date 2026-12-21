# SpendWise

An account-based INR finance tracker with a React dashboard, Express API and Chart.js.

**[Live demo ↗](https://spendwise-production-382bdb2e.up.railway.app)** &nbsp; · &nbsp; [Run locally](#run-locally) &nbsp; · &nbsp; [Test runs](https://github.com/vaibhav6693/SpendWise/actions/workflows/test.yml)

![SpendWise sign-in page](preview.jpg)

## Try the demo

1. Choose **New here? Create account**. Use a unique test password and fictional finances. Every account starts at ₹0 with no transactions or budget.
2. Set a monthly budget. Add income and a Coffee expense of ₹125.50 in Food. Toggle the spending chart or search for Coffee and export the results as JSON.
3. Log out, create a second account and check its empty ledger. Sign back in to the first account to see its entries again.

The public demo runs a single service with SQLite on temporary storage. A redeploy can erase accounts and entries. Use test data only. Old anonymous demo data is never imported. Public email reminders and summaries appear as previews in the account's Outbox.

## How account data stays separate

```mermaid
flowchart TD
    A["React dashboard"] --> B["Express API"]
    B --> C{"Valid session?"}
    C -->|No| D["Return 401"]
    C -->|Yes| E["Select ledger by server-side account ID"]
    E --> F["Transactions and budgets"]
    E --> G["Reminder and report outbox"]
    F --> H["SQLite or MongoDB"]
    G --> H
```

**Read the code** · [Sessions](auth.js) · [Ledger calculations](ledger.js) · [Scheduler](mail.js) · [Isolation tests](auth.test.js)

## Run locally

Use Node.js 24. Run `npm ci`, then `npm start` and visit http://127.0.0.1:4101. Run `npm test` for session, account isolation, currency and date tests. The Docker image expects HTTPS termination at a reverse proxy.

The local default is spendwise.sqlite. Set DB_FILE or configure MONGO_URI in .env before starting for a separate datastore. Switching adapters does not migrate data. Never commit .env or database files.

## Design

- auth.js handles signup, login and logout. Passwords use scrypt with individual random salts. The browser receives an HttpOnly, SameSite=Strict cookie with a random session token. HTTPS is required for the hosted cookie. Sessions last eight hours, end on logout and expire on server restart.
- The API derives the ledger namespace from the server session. Writes also check the active account ID to reject stale tabs after a profile switch. The client cannot select a different user's ledger by changing a transaction ID.
- ledger.js uses integer paise. Charts and summaries use the same month and category totals. Each account has its own transactions, budgets and outbox.
- mail.js checks recurring reminders and previous-month summaries every minute while running. Short months clamp the due day to month end. For local delivery only, configure MAIL_OWNER to your own registered lowercase username, plus SMTP_URL, MAIL_TO and MAIL_FROM. Other accounts get previews.
- The scheduler assumes a single instance. For production, use durable storage, a shared session store, account recovery, backups and a durable queue for email retries.
