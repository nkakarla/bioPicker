// End-to-end check of signing in through EPerf Accounts, and of moving BioPicker's own accounts there.
//   node scripts/test-accounts.mjs <path to the admin (EPerf Accounts) code>
// Starts a scratch Accounts server and a scratch BioPicker, each on throwaway data. No email is sent.
// Copyright (c) 2026 EPerf
import { spawn, execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const adminDir = path.resolve(process.argv[2] || "");
assert.ok(fs.existsSync(path.join(adminDir, "server.js")), "usage: test-accounts.mjs <admin code dir>");
const bpDir = path.resolve(fileURLToPath(import.meta.url), "..", "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bp-acct-"));
const A_PORT = 5600 + Math.floor(Math.random() * 300), B_PORT = 5950 + Math.floor(Math.random() * 300);
const A = `http://127.0.0.1:${A_PORT}`, B = `http://127.0.0.1:${B_PORT}`;
const procs = [];
let alog = "", blog = "";
function start(cwd, env, onLog) {
  const p = spawn(process.execPath, ["server.js"], { cwd, env: { ...process.env, ...env } });
  p.stdout.on("data", onLog); p.stderr.on("data", onLog);
  procs.push(p);
  return p;
}
const wait = async (url) => { for (let i = 0; i < 80; i++) { try { if ((await fetch(url)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 150)); } throw new Error("server did not start: " + url); };
class Client {
  constructor(base) { this.base = base; this.jar = {}; }
  async req(method, url, json, headers = {}) {
    const r = await fetch(this.base + url, { method, redirect: "manual", headers: { ...headers, cookie: Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join("; "), ...(json ? { "content-type": "application/json" } : {}) }, body: json ? JSON.stringify(json) : undefined });
    for (const c of r.headers.getSetCookie?.() || []) { const [kv] = c.split(";"); const i = kv.indexOf("="); this.jar[kv.slice(0, i)] = kv.slice(i + 1); }
    let body = null;
    try { body = await r.json(); } catch {}
    return { status: r.status, body };
  }
}
let passed = 0;
const ok = (m) => { passed++; console.log("  ok  " + m); };
// exactly as lib/auth.js hashed passwords before Accounts
const bpHash = (pw) => { const salt = crypto.randomBytes(16); return `scrypt$${salt.toString("base64")}$${crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 << 20 }).toString("base64")}`; };

try {
  // 1. Accounts, with BioPicker registered as an app
  const adata = path.join(tmp, "accounts");
  start(adminDir, { PORT: String(A_PORT), DATA_DIR: adata, BASE_URL: A, SMTP_HOST: "" }, (d) => (alog += d));
  await wait(A + "/healthz");
  const admin = new Client(A);
  const form = await fetch(A + "/login", { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "identifier=nkakarla&password=!!temp11" });
  for (const c of form.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); admin.jar[kv.slice(0, i)] = kv.slice(i + 1); }
  const app = (await admin.req("POST", "/admin/api/apps", { name: "BioPicker", slug: "biopicker", url: "https://biopicker.example.com/", is_private: false })).body;
  assert.ok(app.key, "app key");

  // 2. BioPicker data from before: three accounts with their own passwords
  const bdata = path.join(tmp, "biopicker");
  fs.mkdirSync(bdata, { recursive: true });
  const legacy = {
    u1: { id: "u1", username: "nkakarla", passwordHash: bpHash("old-owner-pw"), createdAt: "2026-11-01T00:00:00Z", devices: [] },
    u2: { id: "u2", username: "dave", passwordHash: bpHash("davepass1"), createdAt: "2026-11-02T00:00:00Z", devices: [], sub: { planId: "plus" } },
    u3: { id: "u3", username: "tester1", passwordHash: bpHash("@Review-pw1"), createdAt: "2026-11-03T00:00:00Z", devices: [] },
  };
  fs.writeFileSync(path.join(bdata, "users.json"), JSON.stringify(legacy));
  const benv = { ...process.env, DATA_DIR: bdata };

  // 3. move them: export, import at Accounts, link back
  const exported = execFileSync(process.execPath, ["scripts/export-accounts.mjs", "nkakarla=nkakarla"], { cwd: bpDir, env: benv, stdio: ["ignore", "pipe", "pipe"] }).toString();
  const xf = path.join(tmp, "bp-accounts.json");
  fs.writeFileSync(xf, exported);
  assert.equal(JSON.parse(exported).users.length, 3); ok("export lists the 3 unlinked accounts");
  const mapping = execFileSync(process.execPath, ["tools/import-users.mjs", xf, "--apply"], { cwd: adminDir, env: { ...process.env, DATA_DIR: adata }, stdio: ["ignore", "pipe", "pipe"] }).toString();
  const mf = path.join(tmp, "mapping.json");
  fs.writeFileSync(mf, mapping);
  const m = Object.fromEntries(JSON.parse(mapping).map((x) => [x.local_id, x]));
  assert.equal(m.u1.accounts_username, "nkakarla"); assert.equal(m.u2.accounts_username, "dave"); ok("import links the owner, creates the others");
  execFileSync(process.execPath, ["scripts/link-accounts.mjs", mf], { cwd: bpDir, env: benv, stdio: "pipe" });
  const linked = JSON.parse(fs.readFileSync(path.join(bdata, "users.json"), "utf8"));
  assert.equal(String(linked.u2.accountsId), String(m.u2.accounts_id)); assert.ok(linked.u2.passwordHash); ok("BioPicker profiles linked; old hash kept until first sign-in");
  assert.equal(execFileSync(process.execPath, ["scripts/export-accounts.mjs"], { cwd: bpDir, env: benv, stdio: ["ignore", "pipe", "pipe"] }).toString().includes('"u2"'), false); ok("a second export skips linked accounts");

  // 4. BioPicker signing in through Accounts
  start(bpDir, { PORT: String(B_PORT), HOST: "127.0.0.1", DATA_DIR: bdata, ACCOUNTS_URL: A, ACCOUNTS_KEY: app.key, ANTHROPIC_API_KEY: "", STRIPE_SECRET_KEY: "" }, (d) => (blog += d));
  await wait(B + "/api/health");
  const health = await (await fetch(B + "/api/health")).json();
  assert.equal(health.accountsUrl, A); ok("health tells the page where Accounts is");
  const dave = new Client(B);
  let r = await dave.req("POST", "/api/auth/login", { username: "dave", password: "wrong-one" });
  assert.equal(r.status, 401); assert.equal(r.body.error, "Wrong username or password."); ok("wrong password: 401, same message as before");
  r = await dave.req("POST", "/api/auth/login", { username: "dave", password: "davepass1" });
  assert.equal(r.status, 200); assert.equal(r.body.user.id, "u2"); assert.equal(r.body.user.needsEmail, true); ok("old password works; same BioPicker profile (biopics, plan) and it needs an email");
  const after = JSON.parse(fs.readFileSync(path.join(bdata, "users.json"), "utf8"));
  assert.equal(after.u2.passwordHash, undefined); assert.deepEqual(after.u2.sub, { planId: "plus" }); ok("local password removed; subscription kept");
  r = await dave.req("GET", "/api/auth/me");
  assert.equal(r.body.user.username, "dave"); ok("session works");
  r = await new Client(B).req("POST", "/api/auth/login", { username: "tester1", password: "@Review-pw1" });
  assert.equal(r.status, 200); assert.equal(r.body.user.id, "u3"); ok("review account signs in with its existing password");
  r = await new Client(B).req("POST", "/api/auth/login", { username: "nkakarla", password: "!!temp11" });
  assert.equal(r.status, 200); assert.equal(r.body.user.id, "u1"); assert.equal(r.body.user.admin, true); ok("owner signs in with the Accounts password, keeps admin");

  // 5. account changes now live at Accounts
  r = await new Client(B).req("POST", "/api/auth/signup", { username: "zed", password: "zedpass123", agree: true });
  assert.equal(r.status, 410); ok("sign-up here points to Accounts");
  r = await dave.req("POST", "/api/account/password", { password: "davepass1", newPassword: "another-pw-9" });
  assert.equal(r.status, 400); ok("password changes point to Accounts");

  // 6. someone who signed up at Accounts gets a BioPicker profile at first sign-in, and can delete it all
  r = await admin.req("POST", "/admin/api/users", { username: "newbie", email: "newbie@example.com", name: "New", password: "newbiepass1", role: "user" });
  assert.ok(r.body.ok || r.body.id, "newbie created");
  const nb = new Client(B);
  r = await nb.req("POST", "/api/auth/login", { username: "newbie@example.com", password: "newbiepass1" });
  assert.equal(r.status, 200); assert.equal(r.body.user.username, "newbie"); assert.equal(r.body.user.needsEmail, false); ok("new Accounts user signs in by email; profile made");
  r = await nb.req("POST", "/api/account/delete", { password: "wrong-pass" });
  assert.equal(r.status, 401); ok("deletion needs the right password");
  r = await nb.req("POST", "/api/account/delete", { password: "newbiepass1" });
  assert.equal(r.status, 200); ok("account deleted in BioPicker");
  r = await new Client(B).req("POST", "/api/auth/login", { username: "newbie", password: "newbiepass1" });
  assert.equal(r.status, 401); ok("the EPerf account was deleted too");
  r = await new Client(B).req("POST", "/api/account/delete", { password: "x" });
  assert.equal(r.status, 401); ok("deletion needs a signed-in session");

  console.log(`\nALL ${passed} ACCOUNTS CHECKS PASSED`);
} catch (e) {
  console.error("\nFAILED:", e.message, "\n", e.stack?.split("\n").slice(1, 3).join("\n"), "\n--- BioPicker log ---\n" + blog.slice(-1500), "\n--- Accounts log ---\n" + alog.slice(-800));
  process.exitCode = 1;
} finally {
  for (const p of procs) p.kill();
  fs.rmSync(tmp, { recursive: true, force: true });
}
