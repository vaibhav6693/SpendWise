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
import { categories, money, today, totals } from "./ledger.js";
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
  const [data, setData] = useState(null),
    [loading, setLoading] = useState(true),
    [signup, mode] = useState(false),
    [error, notify] = useState(""),
    [busy, wait] = useState(false);
  const headers = {
    "Content-Type": "application/json",
    "X-SpendWise": "1",
    "X-Account": data?.id || "",
  };
  async function refresh() {
    try {
      const res = await fetch("/api", { cache: "no-store" });
      if (res.status === 401) {
        setData(null);
        return;
      }
      if (!res.ok) throw Error();
      setData(await res.json());
    } catch {
      notify("Connection failed. Refresh to try again.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  async function authenticate(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    wait(true);
    notify("");
    try {
      const res = await fetch(signup ? "/api/signup" : "/api/login", {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      if (!res.ok)
        return notify((await res.json()).error || "Please try again.");
      await refresh();
    } catch {
      notify("Unable to connect. Please try again.");
    } finally {
      wait(false);
    }
  }
  async function logout() {
    try {
      const res = await fetch("/api/logout", { method: "POST", headers });
      if (!res.ok && res.status !== 401) throw Error();
      mode(false);
      notify("");
      setData(null);
    } catch {
      alert("Could not sign out. Please try again.");
    }
  }
  if (loading) return <main>Opening SpendWise…</main>;
  if (data)
    return (
      <Dashboard
        key={data.id}
        db={data}
        refresh={refresh}
        headers={headers}
        logout={logout}
      />
    );
  return (
    <main className="auth">
      <section className="access">
        <div className="intro">
          <div className="logo">
            <Wallet />
            SpendWise
          </div>
          <div>
            <h1>
              See where your
              <br />
              money goes.
            </h1>
            <p>
              Track daily expenses, plan monthly budgets and follow your savings
              in rupees.
            </p>
          </div>
          <div className="art" aria-hidden="true">
            {[30, 46, 35, 60, 55, 78, 68, 95].map((h, i) => (
              <i key={i} style={{ height: h + "%" }} />
            ))}
          </div>
        </div>
        <div className="panel">
          <h1>{signup ? "Create account" : "Welcome back"}</h1>
          <p>
            {signup
              ? "Start with a clean ledger and set your own budget."
              : "Sign in to view your transactions and budgets."}
          </p>
          <form key={String(signup)} onSubmit={authenticate}>
            <label>
              Username
              <input
                name="username"
                autoComplete="username"
                required
                pattern="[a-zA-Z0-9_]{3,24}"
                title="3–24 letters, numbers or underscores"
                placeholder="Your username"
              />
            </label>
            <label>
              Password
              <input
                name="password"
                required
                type="password"
                minLength={8}
                maxLength={128}
                autoComplete={signup ? "new-password" : "current-password"}
                placeholder="At least 8 characters"
              />
            </label>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button disabled={busy} className="primary">
              {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
            </button>
          </form>
          <button
            className="switch"
            disabled={busy}
            onClick={() => {
              mode(!signup);
              notify("");
            }}
          >
            {signup
              ? "Already registered? Sign in"
              : "New here? Create account"}
          </button>
          {PUBLIC_DEMO && (
            <small>
              Portfolio demo · Use a unique test password and fictional data.
              Storage may reset on redeploy.
            </small>
          )}
        </div>
      </section>
    </main>
  );
}
function Dashboard({ db, refresh, headers, logout }) {
  const [month, setMonth] = useState(today().slice(0, 7)),
    [view, setView] = useState("line"),
    [modal, setModal] = useState(""),
    [q, setQuery] = useState(""),
    [error, setError] = useState("");
  const dialog = useRef();
  async function request(path = "", method = "GET", body) {
    try {
      setError("");
      const res = await fetch("/api" + path, {
        method,
        headers,
        body: JSON.stringify(body),
      });
      if (res.status === 401 || res.status === 409) {
        await refresh();
        return;
      }
      if (!res.ok) throw Error();
      dialog.current.close();
      if (body?.date) {
        setMonth(body.date.slice(0, 7));
        setQuery("");
      }
      await refresh();
    } catch {
      setError("Could not save or load data. Check the values and connection.");
    }
  }

  const { income, spent, net, byCategory } = totals(db.rows, month),
    budget = db.budgets.find((b) => b.month === month)?.amount;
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
          <b>{db.name}</b>
          <button onClick={logout}>Log out</button>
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
          {budget ? (
            <>
              <progress max={budget} value={spent} />
              <small>
                {money(Math.abs(budget - spent))}{" "}
                {budget >= spent ? "left" : "over"} of {money(budget)}
              </small>
            </>
          ) : (
            <button className="setup" onClick={() => open("Budget")}>
              Set monthly budget
            </button>
          )}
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
        {!rows.length && (
          <p className="empty">
            {q
              ? "No matching transactions."
              : "No transactions this month. Add income or an expense to get started."}
          </p>
        )}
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
        {modal === "Outbox" ? (
          !db.mail.length ? (
            <p className="empty">No reminders or reports yet.</p>
          ) : (
            db.mail.map((m) => (
              <article key={m.id}>
                <h3>{m.subject}</h3>
                <small>{m.mode}</small>
                <p style={{ whiteSpace: "pre-line" }}>{m.text}</p>
              </article>
            ))
          )
        ) : (
          modal && (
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
                    <input type="checkbox" id="rec" name="recurring" /> Monthly
                    expense reminder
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
                  defaultValue={
                    modal === "Budget" && budget ? budget / 100 : ""
                  }
                />
              </label>
              <button className="primary">Save</button>
              {error}
            </form>
          )
        )}
      </dialog>
    </main>
  );
}
