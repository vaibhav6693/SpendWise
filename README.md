# SpendWise

Single-user INR ledger with a React dashboard, an Express API and Chart.js. Track income, spending and monthly limits. Export filtered entries as JSON and preview automated email reports.

![SpendWise dashboard](preview.jpg)

## Run locally

Use Node.js 24. Run `npm ci`, then `npm start`. Open http://127.0.0.1:4101. Run `npm test` for ledger and calendar tests.

SQLite works out of the box. For MongoDB, set `MONGO_URI=mongodb://127.0.0.1:27017` in a local .env file before starting. The database is called spendwise. Switching adapters does not migrate existing records. For a blank ledger set `DEMO=false` before the first start. Otherwise the app creates six months of sample transactions. The default monthly budget is ₹40,000.

## Demo walkthrough

1. Switch between the line and bar charts, then change the month. Both charts use the same monthly totals.
2. Add a ₹125.50 Food expense dated today and select the monthly reminder. Watch net savings and the pie chart change. Check Outbox for the reminder.
3. Lower the budget below expenses. Search for the entry, export the filtered JSON, then delete it.

## How it works

- POST /api/transactions accepts title, date (YYYY-MM-DD), amount (integer paise), category and recurring. DELETE /api/transactions/:id removes one entry. PUT /api/budget accepts month (YYYY-MM) and amount. GET /api returns the dashboard data.
- ledger.js groups entries by calendar month and category. Storing integer paise avoids adding binary floating-point currency values.
- mail.js checks once per minute while running. It generates the previous month's summary on first observation of a new month and reminders on the due day in India. The 31st clamps to the last day of shorter months. A reminder never creates a duplicate transaction.
- Without configuration, previews are written to outbox/. To send real emails, configure SMTP_URL, MAIL_FROM and MAIL_TO together before starting with a fresh, unseeded database. Keep .env private. Already recorded previews will not be resent.

## Trade-offs

Designed for one local user and one process. No user authentication. Keep the server on loopback. Reports are snapshots and do not backfill missed reminders. A crash between sending mail and recording delivery could cause a duplicate. For larger datasets, move aggregation into indexed database queries and use a durable job queue.

## Hosted demo

The Docker build enables PUBLIC_DEMO. Each tab gets a private sessionStorage copy of the sample ledger. The server rejects writes and the demo only previews mail. Run locally for the full database and scheduled reminder workflow.
