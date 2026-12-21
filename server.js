import { app, start } from "./web.js";
import { openStore } from "./store.js";
import { today, validate, categories } from "./ledger.js";
import { runJobs } from "./mail.js";
const db = await openStore("spendwise");
import { installAuth } from "./auth.js";
installAuth(app, db);
// Account identity always comes from the server session, never a request body.
function ledger(id) {
  const key = (collection) => "u_" + id + "_" + collection;
  return {
    list: (c) => db.list(key(c)),
    get: (c, k) => db.get(key(c), k),
    put: (c, k, v) => db.put(key(c), k, v),
    remove: (c, k) => db.remove(key(c), k),
  };
}
let running = false;
setInterval(async () => {
  if (running) return;
  running = true;
  try {
    for (const user of await db.list("users"))
      await runJobs(ledger(user.id), undefined, user.name);
  } catch (e) {
    console.error(e.message);
  } finally {
    running = false;
  }
}, 60000).unref();
app.use("/api", (req, res, next) => {
  req.ledger = ledger(req.account.id);
  next();
});
app.get("/api", async (req, res) => {
  const { name, id } = req.account;
  const store = req.ledger;
  res.json({
    name,
    id,
    rows: await store.list("transactions"),
    budgets: await store.list("budgets"),
    mail: await store.list("sent"),
  });
});
app.post("/api/transactions", async (req, res) => {
  const b = req.body;
  if (!validate(b)) return res.sendStatus(400);
  const { title, date, amount, category } = b,
    id = crypto.randomUUID();
  await req.ledger.put("transactions", id, {
    title: title.trim(),
    date,
    amount,
    category,
    id,
    recurring: b.recurring === true && category !== "Income",
  });
  await runJobs(req.ledger, undefined, req.account.name).catch((e) =>
    console.error(e.message),
  );
  res.status(201).json({ id });
});
app.delete("/api/transactions/:id", async (req, res) => {
  await req.ledger.remove("transactions", req.params.id);
  res.sendStatus(204);
});
app.put("/api/budget", async (req, res) => {
  const { month, amount } = req.body || {};
  if (
    typeof month !== "string" ||
    !/^20\d\d-(0[1-9]|1[0-2])$/.test(month) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    amount > 1e11
  )
    return res.sendStatus(400);
  await req.ledger.put("budgets", month, { month, amount });
  res.sendStatus(204);
});
await start("SpendWise", 4101);
