import { app, start } from "./web.js";
import { openStore } from "./store.js";
import { today, validate, categories } from "./ledger.js";
import { runJobs } from "./mail.js";
const db = await openStore("spendwise");
if (process.env.DEMO !== "false" && (await db.add("settings", "seed", true))) {
  for (let m = 0; m < 6; m++) {
    const date = new Date(today().slice(0, 7) + "-01");
    date.setUTCMonth(date.getUTCMonth() - m);
    for (const [title, cat, amount, day] of [
      ["Salary", 6, 62000, 1],
      ["Apartment rent", 0, 14000, 2],
      ["Fresh produce", 1, 2680, 4],
      ["Metro card", 2, 1200, 6],
      ["Desk lamp", 3, 1499, 8],
      ["Broadband", 4, 899, 10],
      ["Weekend brunch", 1, 1150, 12],
      ["Train tickets", 2, 3250, 14],
      ["Books", 5, 850, 16],
      ["Groceries", 1, 1830, 19],
    ]) {
      const id = crypto.randomUUID();
      await db.put("transactions", id, {
        id,
        title,
        category: categories[cat],
        date: date.toISOString().slice(0, 8) + String(day).padStart(2, "0"),
        amount: 100 * (amount + (m && cat !== 0 ? (day * m * 173) % 2300 : 0)),
        recurring: cat === 4 && !m,
      });
    }
  }
}
let running = false;
async function tick() {
  if (running) return;
  running = true;
  try {
    await runJobs(db);
  } catch (e) {
    console.error(e.message);
  } finally {
    running = false;
  }
}
await tick();
setInterval(tick, 60000);
app.get("/api", async (_, res) =>
  res.json({
    rows: await db.list("transactions"),
    budgets: await db.list("budgets"),
    mail: await db.list("sent"),
  }),
);
if (process.env.PUBLIC_DEMO) app.use("/api", (_, res) => res.sendStatus(405));
app.post("/api/transactions", async ({ body: b }, res) => {
  if (!validate(b)) return res.sendStatus(400);
  const { title, date, amount, category } = b,
    id = crypto.randomUUID();
  await db.put("transactions", id, {
    title: title.trim(),
    date,
    amount,
    category,
    id,
    recurring: b.recurring === true && category !== "Income",
  });
  await tick();
  res.status(201).json({ id });
});
app.delete("/api/transactions/:id", async (req, res) => {
  await db.remove("transactions", req.params.id);
  res.sendStatus(204);
});
app.put("/api/budget", async ({ body: { month, amount } }, res) => {
  if (
    !/^20\d\d-(0[1-9]|1[0-2])$/.test(month) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    amount > 1e11
  )
    return res.sendStatus(400);
  await db.put("budgets", month, { month, amount });
  res.sendStatus(204);
});
await start("SpendWise", 4101);
