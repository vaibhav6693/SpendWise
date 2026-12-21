import { createRoot } from "react-dom/client";
import { useEffect, useState, useRef } from "react";
import "./style.css";
createRoot(document.getElementById("root")).render(<App />);
import Chart from "chart.js/auto";
import {
  Wallet,
  Plus,
  Download,
  Trash2,
  Repeat,
  Mail,
  SlidersHorizontal,
} from "lucide-react";
import { categories, money, today, totals, due, validate } from "./ledger.js";
const colors = [
  "#0f846b",
  "#efac57",
  "#8592eb",
  "#ec7991",
  "#74c8d1",
  "#9baaaf",
];
function Graph({ type, labels, data }) {
  const ref = useRef();
  useEffect(() => {
    const circular = type === "pie";
    const chart = new Chart(ref.current, {
      type,
      data: {
        labels,
        datasets: [
          {
            data: data.map((n) => n / 100),
            backgroundColor: circular
              ? colors
              : type === "line"
                ? "#0f846b16"
                : "#8796ec",
            fill: true,
            borderRadius: 6,
            borderColor: circular ? "white" : "#10836c",
            tension: 0.3,
          },
        ],
      },
      options: {
        animation: false,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: circular,
            position: "right",
            labels: { usePointStyle: true, boxWidth: 8, padding: 14 },
          },
        },
        scales: circular
          ? {}
          : {
              x: { grid: { display: false } },
              y: { beginAtZero: true, grid: { color: "#eef1f1" } },
            },
      },
    });
    return () => chart.destroy();
  }, [type, JSON.stringify(data), labels.join()]);
  return (
    <div className="plot">
      <canvas ref={ref} aria-label={type + " chart in rupees"} />
    </div>
  );
}
function App() {
  const [db, set] = useState({ rows: [], budgets: [], mail: [] }),
    [month, setMonth] = useState(today().slice(0, 7)),
    [view, setView] = useState("line"),
    [modal, setModal] = useState(""),
    [q, setQuery] = useState(""),
    [error, setError] = useState("");
  const dialog = useRef();
  async function request(path = "", method = "GET", body) {
    try {
      setError("");
      if (PUBLIC_DEMO) {
        const key = "ledger-demo-v1";
        const saved = sessionStorage.getItem(key);
        const state = saved
          ? JSON.parse(saved)
          : await (await fetch("/api")).json();
        if (method === "POST") {
          if (!validate(body)) throw Error();
          const row = {
            ...body,
            id: crypto.randomUUID(),
            recurring: body.recurring && body.category !== "Income",
          };
          state.rows.push(row);
          if (due(row, today()))
            state.mail.push({
              id: row.id,
              subject: "Payment due · " + row.title,
              text: money(row.amount) + " due today",
              mode: "Preview",
            });
        } else if (method === "DELETE") {
          state.rows = state.rows.filter((r) => r.id !== path.split("/").pop());
        } else if (method === "PUT") {
          state.budgets = [
            ...state.budgets.filter((b) => b.month !== body.month),
            body,
          ];
        }
        sessionStorage.setItem(key, JSON.stringify(state));
        set(state);
        dialog.current.close();
        return;
      }
      const res = await fetch("/api" + path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw Error();
      if (method === "GET") set(await res.json());
      else {
        dialog.current.close();
        await request();
      }
    } catch {
      setError("Could not save or load data. Check the values and connection.");
    }
  }
  useEffect(() => {
    request();
  }, []);
  const { income, spent, net, byCategory } = totals(db.rows, month),
    budget = db.budgets.find((b) => b.month === month)?.amount || 4000000;
  const months = Array.from({ length: 6 }, (_, i) =>
    new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 6 + i, 1))
      .toISOString()
      .slice(0, 7),
  );
  const rows = db.rows
    .filter(
      (r) =>
        r.date.startsWith(month) &&
        (r.title + " " + r.category).toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  function open(name) {
    setModal(name);
    dialog.current.showModal();
  }
  function submit(e) {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.target));
    b.amount = Math.round(b.amount * 100);
    if (modal === "Budget")
      request("/budget", "PUT", { month, amount: b.amount });
    else request("/transactions", "POST", { ...b, recurring: !!b.recurring });
  }
  return (
    <main>
      {PUBLIC_DEMO && (
        <small>
          Demo · Sample finances. Changes stay in this tab. Emails are previews
          only.
        </small>
      )}
      <header>
        <div className="logo">
          <Wallet />
          SpendWise
        </div>
        <div className="group">
          <button onClick={() => open("Outbox")}>
            <Mail />
            Outbox
          </button>
          <span className="avatar">VC</span>
        </div>
      </header>
      <div className="row">
        <h1>Financial overview</h1>
        <div className="group">
          <input
            aria-label="Month"
            type="month"
            min="2000-01"
            max="2099-12"
            value={month}
            onChange={(e) =>
              /^20\d\d-\d\d$/.test(e.target.value) && setMonth(e.target.value)
            }
          />
          <button className="primary" onClick={() => open("New transaction")}>
            <Plus />
            Add transaction
          </button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="cards">
        {[
          ["Net savings", net],
          ["Income", income],
          ["Expenses", spent],
        ].map(([label, value]) => (
          <section key={label}>
            <div>{label}</div>
            <strong>{money(value)}</strong>
          </section>
        ))}
        <section>
          <div className="row">
            Monthly budget
            <button aria-label="Edit budget" onClick={() => open("Budget")}>
              <SlidersHorizontal />
            </button>
          </div>
          <progress max={budget} value={spent} />
          <small>
            {money(Math.abs(budget - spent))}{" "}
            {budget >= spent ? "left" : "over"} of {money(budget)}
          </small>
        </section>
      </div>
      <div className="charts">
        <section>
          <div className="row">
            <h2>Spending trend</h2>
            <div className="group">
              {["line", "bar"].map((v) => (
                <button
                  key={v}
                  className={view === v ? "active" : ""}
                  onClick={() => setView(v)}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <Graph
            type={view}
            labels={months.map((m) =>
              new Date(m + "-01").toLocaleString("en", {
                month: "short",
                timeZone: "UTC",
              }),
            )}
            data={months.map((m) => totals(db.rows, m).spent)}
          />
        </section>
        <section>
          <h2>Expense breakdown</h2>
          {spent ? (
            <Graph
              type="pie"
              labels={categories.slice(0, -1)}
              data={byCategory}
            />
          ) : (
            <p>No expenses this month.</p>
          )}
        </section>
      </div>
      <section>
        <div className="row">
          <h2>Transactions · {rows.length}</h2>
          <div className="group">
            <input
              type="search"
              placeholder="Search transactions"
              value={q}
              onChange={(e) => setQuery(e.target.value)}
            />
            <a
              download={month + ".json"}
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(JSON.stringify(rows, null, 2))
              }
              aria-label="Export filtered transactions"
            >
              <Download />
            </a>
          </div>
        </div>
        {rows.map((r) => (
          <div className="item" key={r.id}>
            <b>
              {r.title} {r.recurring && <Repeat size={14} />}
            </b>
            <small>{r.date}</small>
            <small>{r.category}</small>
            <b style={{ color: r.category === "Income" ? "#087962" : "" }}>
              {r.category === "Income" ? "+" : "−"}
              {money(r.amount)}
            </b>
            <button
              aria-label={"Delete " + r.title}
              onClick={() =>
                confirm("Delete " + r.title + "?") &&
                request("/transactions/" + r.id, "DELETE")
              }
            >
              <Trash2 />
            </button>
          </div>
        ))}
      </section>
      <dialog ref={dialog} onClose={() => setModal("")}>
        <div className="row">
          <h2>{modal}</h2>
          <button onClick={() => dialog.current.close()}>×</button>
        </div>
        {modal === "Outbox"
          ? db.mail.map((m) => (
              <article key={m.id}>
                <h3>{m.subject}</h3>
                <small>{m.mode}</small>
                <p style={{ whiteSpace: "pre-line" }}>{m.text}</p>
              </article>
            ))
          : modal && (
              <form key={modal} onSubmit={submit}>
                {modal !== "Budget" && (
                  <>
                    <label>
                      Description
                      <input
                        required
                        name="title"
                        maxLength="65"
                        pattern=".*\S.*"
                      />
                    </label>
                    <label>
                      Category
                      <select name="category">
                        {categories.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Date
                      <input
                        name="date"
                        type="date"
                        required
                        defaultValue={
                          today().startsWith(month) ? today() : month + "-01"
                        }
                      />
                    </label>
                    <div>
                      <input type="checkbox" id="rec" name="recurring" />{" "}
                      Monthly expense reminder
                    </div>
                  </>
                )}
                <label>
                  Amount (₹)
                  <input
                    required
                    name="amount"
                    type="number"
                    step=".01"
                    min=".01"
                    max="1000000000"
                    defaultValue={modal === "Budget" ? budget / 100 : ""}
                  />
                </label>
                <button className="primary">Save</button>
                {error}
              </form>
            )}
      </dialog>
    </main>
  );
}
