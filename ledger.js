export const categories = [
  "Housing",
  "Food",
  "Travel",
  "Shopping",
  "Bills",
  "Other",
  "Income",
];
export const money = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n / 100);
export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export function validate(row) {
  return (
    typeof row?.title === "string" &&
    row.title.trim() &&
    row.title.length <= 65 &&
    categories.includes(row.category) &&
    Number.isSafeInteger(row.amount) &&
    row.amount > 0 &&
    row.amount <= 1e11 &&
    /^20\d\d-\d\d-\d\d$/.test(row.date) &&
    Number.isFinite(Date.parse(row.date)) &&
    new Date(row.date).toISOString().startsWith(row.date)
  );
}
export function totals(rows, month) {
  const byCategory = categories.map((c) =>
    rows.reduce(
      (s, r) =>
        s + (r.date.startsWith(month) && r.category === c ? r.amount : 0),
      0,
    ),
  );
  const income = byCategory.pop(),
    spent = byCategory.reduce((s, v) => s + v, 0);
  return { income, spent, net: income - spent, byCategory };
}
export function due(row, day) {
  const last = new Date(
    Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0),
  ).getUTCDate();
  return (
    row.recurring &&
    row.date <= day &&
    Math.min(+row.date.slice(-2), last) === +day.slice(-2)
  );
}
