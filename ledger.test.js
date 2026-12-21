import test from "node:test";
import assert from "node:assert/strict";
import { totals, due, validate } from "./ledger.js";
const rent = {
  date: "2024-01-31",
  title: "Rent",
  category: "Housing",
  recurring: true,
  amount: 120050,
};
test("uses exact paise and month boundaries", () => {
  const t = totals(
    [
      rent,
      { ...rent, category: "Income", amount: 140060 },
      { ...rent, date: "2024-02-01" },
    ],
    "2024-01",
  );
  assert.equal(t.net, 20010);
  assert.equal(t.byCategory[0], 120050);
});
test("clamps recurring dates to month end", () => {
  assert.ok(due(rent, "2024-02-29"));
  assert.ok(!due(rent, "2024-02-28"));
  assert.ok(due(rent, "2025-02-28"));
});
test("rejects invalid dates and fractional paise", () => {
  assert.ok(validate(rent));
  assert.ok(!validate({ ...rent, date: "2025-02-29" }));
  assert.ok(!validate({ ...rent, amount: 0.01 }));
});
