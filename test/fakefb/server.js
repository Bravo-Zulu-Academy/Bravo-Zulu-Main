// Test server: serves the website and plays "the cloud" (auth + Firestore with the same rules as firestore.rules).
const http = require("http"), fs = require("fs"), path = require("path");
let ROOT = process.argv[2];
const PORT = Number(process.argv[3] || 8765);
const USERS = { "family@example.com": { password: "flyhigh", uid: "uid-family" }, "other@example.com": { password: "other", uid: "uid-other" } };
const docs = {};
let offline = false;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
const allowed = (uid, p) => !!uid && p.startsWith("families/" + uid + "/pilots/");
function body(req) { return new Promise(r => { let b = ""; req.on("data", c => b += c); req.on("end", () => r(b ? JSON.parse(b) : {})); }); }
function send(res, code, obj) { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); }
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/__offline") { offline = url.searchParams.get("on") === "1"; return send(res, 200, { offline }); }
  if (url.pathname === "/__dump") return send(res, 200, docs);
  // Tests: serve a different folder at the same address (the cloud data stays), like a new deploy.
  if (url.pathname === "/__root") { ROOT = url.searchParams.get("dir"); return send(res, 200, { ROOT }); }
  if (url.pathname === "/__users") return send(res, 200, Object.keys(USERS));
  if (url.pathname.startsWith("/__auth") || url.pathname.startsWith("/__docs") || url.pathname === "/__signup" || url.pathname === "/__deleteuser") {
    if (offline) return send(res, 503, { code: "unavailable" });
    if (url.pathname === "/__auth") {
      const { email, password } = await body(req), u = USERS[String(email).toLowerCase()];
      if (!u || u.password !== password) return send(res, 400, { code: "auth/invalid-credential" });
      return send(res, 200, { uid: u.uid, email });
    }
    if (url.pathname === "/__signup") {
      const { email, password } = await body(req), key = String(email).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(key)) return send(res, 400, { code: "auth/invalid-email" });
      if (USERS[key]) return send(res, 400, { code: "auth/email-already-in-use" });
      if (String(password).length < 6) return send(res, 400, { code: "auth/weak-password" });
      USERS[key] = { password, uid: "uid-" + key.replace(/[^a-z0-9]/g, "") };
      return send(res, 200, { uid: USERS[key].uid, email });
    }
    const uid = req.headers["x-uid"] || "";
    if (url.pathname === "/__deleteuser") {
      for (const k of Object.keys(USERS)) if (USERS[k].uid === uid) delete USERS[k];
      return send(res, 200, { ok: true });
    }
    if (url.pathname === "/__docs/delete") {
      const { path: p } = await body(req);
      if (!allowed(uid, p)) return send(res, 403, { code: "permission-denied" });
      delete docs[p];
      return send(res, 200, { ok: true });
    }
    if (req.method === "GET") {
      const prefix = url.searchParams.get("prefix") || "";
      if (!allowed(uid, prefix + "/x")) return send(res, 403, { code: "permission-denied" });
      return send(res, 200, Object.keys(docs).filter(p => p.startsWith(prefix + "/")).map(p => ({ path: p, data: docs[p] })));
    }
    const { path: p, data } = await body(req);
    if (!allowed(uid, p) || typeof data.name !== "string" || data.name.length > 40 || !Array.isArray(data.log) || data.log.length > 400) return send(res, 403, { code: "permission-denied" });
    docs[p] = data;
    return send(res, 200, { ok: true });
  }
  let file = path.join(ROOT, decodeURIComponent(url.pathname));
  if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(data);
  });
}).listen(PORT, () => console.log("test server on", PORT));
