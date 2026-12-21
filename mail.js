import nodemailer from "nodemailer";

import { totals, money, due, today } from "./ledger.js";
export async function runJobs(db, day = today(), owner) {
  const rows = await db.list("transactions");
  const { SMTP_URL, MAIL_TO, MAIL_FROM } = process.env;
  const transport =
    !process.env.PUBLIC_DEMO &&
    owner &&
    owner === process.env.MAIL_OWNER &&
    SMTP_URL &&
    MAIL_TO &&
    MAIL_FROM
      ? nodemailer.createTransport(SMTP_URL)
      : null;
  async function send(id, subject, text) {
    if (await db.get("sent", id)) return;
    if (transport)
      await transport.sendMail({ to: MAIL_TO, from: MAIL_FROM, subject, text });
    await db.put("sent", id, {
      id,
      subject,
      text,
      mode: transport ? "Sent" : "Preview",
    });
  }
  const month = new Date(Date.parse(day.slice(0, 7) + "-01") - 86400000)
    .toISOString()
    .slice(0, 7);
  const t = totals(rows, month);
  if (rows.some((row) => row.date.startsWith(month)))
    await send(
      month,
      "Monthly report · " + month,
      [
        "Income " + money(t.income),
        "Expenses " + money(t.spent),
        "Net " + money(t.net),
      ].join("\n"),
    );
  for (const r of rows.filter((r) => due(r, day)))
    await send(
      day + "-" + r.id,
      "Payment due · " + r.title,
      money(r.amount) + " due on " + day,
    );
}
