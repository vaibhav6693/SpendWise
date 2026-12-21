import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
const ttl = 8 * 3600;
const sessions = new Map();
setInterval(() => {
  for (const [key, session] of sessions)
    if (session.until <= Date.now()) sessions.delete(key);
}, 60000).unref();

export function installAuth(app, db) {
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET" && req.get("X-SpendWise") !== "1")
      return res.sendStatus(403);
    next();
  });
  app.post(["/api/signup", "/api/login"], async (req, res) => {
    const { username, password } = req.body || {};
    if (
      typeof username !== "string" ||
      !/^[a-zA-Z0-9_]{3,24}$/.test(username) ||
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    )
      return res
        .status(400)
        .json({
          error:
            "Use 3–24 letters, numbers or underscores and an 8–128 character password.",
        });
    const name = username.toLowerCase();
    let account = await db.get("users", name);
    const signup = req.path === "/api/signup";
    const salt =
      signup || !account ? randomBytes(16).toString("hex") : account.salt;
    const hash = await derive(password, salt, 64);
    if (signup) {
      account = {
        id: crypto.randomUUID(),
        name,
        salt,
        hash: hash.toString("hex"),
      };
      if (!(await db.add("users", name, account)))
        return res
          .status(409)
          .json({ error: "Username taken. Try another or sign in." });
    } else if (
      !account ||
      !timingSafeEqual(hash, Buffer.from(account.hash, "hex"))
    )
      return res.status(401).json({ error: "Incorrect username or password." });
    const token = randomBytes(32).toString("hex");
    sessions.set(token, {
      id: account.id,
      name,
      until: Date.now() + ttl * 1000,
    });
    res.cookie("sw_session", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: !!process.env.PUBLIC_DEMO,
      maxAge: ttl * 1000,
      path: "/",
    });
    res.json({ name });
  });
  app.use("/api", (req, res, next) => {
    const token = req.headers.cookie?.match(
      /(?:^|; *)sw_session=([a-f0-9]{64})(?:;|$)/,
    )?.[1];
    const user = sessions.get(token);
    if (!user || user.until <= Date.now()) return res.sendStatus(401);
    if (req.method !== "GET" && req.get("X-Account") !== user.id)
      return res.sendStatus(409);
    req.account = user;
    req.token = token;
    next();
  });
  app.post("/api/logout", (req, res) => {
    sessions.delete(req.token);
    res.clearCookie("sw_session", { path: "/" });
    res.sendStatus(204);
  });
}
