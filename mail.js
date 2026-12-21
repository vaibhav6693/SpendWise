import nodemailer from "nodemailer";
import { mkdir, writeFile } from "node:fs/promises";
import { totals, money, due, today } from "./ledger.js";
export async function runJobs(db, day = today()) {
  const rows = await db.list("transactions");
  const { SMTP_URL, MAIL_TO, MAIL_FROM } = process.env;
  const transport =
    SMTP_URL && MAIL_TO && MAIL_FROM
      ? nodemailer.createTransport(SMTP_URL)
      : null;
  async function send(id, subject, text) {
    if (await db.get("sent", id)) return;
    if (transport)
      await transport.sendMail({ to: MAIL_TO, from: MAIL_FROM, subject, text });
    else {
      await mkdir("outbox", { recursive: true });
      await writeFile("outbox/" + id + ".txt", subject + "\n" + text);
    }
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
