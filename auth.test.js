import { spawn } from "node:child_process";
import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
import { today } from "./ledger.js";
test(
  "fresh ledgers, protected writes, session invalidation and per-account isolation",
  { timeout: 30000 },
  async (t) => {
    const child = spawn(process.execPath, ["server.js"], {
      env: {
        ...process.env,
        PORT: "0",
        DB_FILE: ":memory:",
        MONGO_URI: "",
        MAIL_OWNER: "",
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    t.after(() => child.kill());
    const url = String((await once(child.stdout, "data"))[0]).trim() + "/api";
    const call = (path, headers = {}, body, method = body ? "POST" : "GET") =>
      fetch(url + path, {
        method,
        headers: {
          "X-SpendWise": "1",
          "Content-Type": "application/json",
          ...headers,
        },
        body: JSON.stringify(body),
      });
    const credentials = { username: "test_a", password: "example-pass-1" };
    const ledger = async (headers) => (await call("", headers)).json();
    async function sign(path, user) {
      const result = await call(path, {}, user);
      assert.equal(result.status, 200);
      const headers = {
        cookie: result.headers.get("set-cookie").split(";")[0],
      };
      headers["X-Account"] = (await ledger(headers)).id;
      return headers;
    }
    assert.equal((await call("")).status, 401);
    const a = await sign("/signup", credentials);
    assert.deepEqual((await ledger(a)).rows, []);
    assert.equal((await call("/signup", {}, credentials)).status, 409);
    const b = await sign("/signup", { ...credentials, username: "test_b" });
    const entry = {
      title: "Coffee",
      category: "Food",
      amount: 12000,
      date: today(),
      recurring: true,
    };
    const { id } = await (await call("/transactions", a, entry)).json();
    assert.equal(
      (
        await call(
          "/budget",
          a,
          { month: today().slice(0, 7), amount: 300000 },
          "PUT",
        )
      ).status,
      204,
    );
    const other = await ledger(b);
    assert.deepEqual([other.rows, other.budgets, other.mail], [[], [], []]);
    assert.equal(
      (
        await call(
          "/transactions",
          { ...b, "X-Account": a["X-Account"] },
          entry,
        )
      ).status,
      409,
    );
    await call("/transactions/" + id, b, undefined, "DELETE");
    assert.equal((await call("/logout", a, {})).status, 204);
    assert.equal((await call("", a)).status, 401);
    assert.equal(
      (await call("/login", {}, { ...credentials, password: "incorrect" }))
        .status,
      401,
    );
    const saved = await ledger(await sign("/login", credentials));
    assert.equal(saved.rows[0].id, id);
    assert.equal(saved.budgets[0].amount, 300000);
    assert.equal(saved.mail.length, 1);
  },
);
