// End-to-end check of the storyboard-first flow against a running BioPicker (a scratch copy, never production data).
//   node scripts/test-storyboard.mjs http://127.0.0.1:8996 <username> <password> <folder of test .jpg photos> [--film]
// Makes real AI calls (a few cents); --film also writes and renders a short film (counts as one render).
// Copyright (c) 2026 EPerf
import fs from "node:fs";
import path from "node:path";

const [base, user, pass, photoDir] = process.argv.slice(2);
const FILM = process.argv.includes("--film");
let cookie = "";
const ok = (cond, msg) => {
  if (!cond) throw new Error("FAIL: " + msg);
  console.log("  ok  " + msg);
};
async function api(method, url, body, form) {
  const r = await fetch(base + "/" + url, {
    method,
    headers: { cookie, ...(form || !body ? {} : { "Content-Type": "application/json" }) },
    body: form ? body : body ? JSON.stringify(body) : undefined,
  });
  const set = r.headers.get("set-cookie");
  if (set) cookie = set.split(";")[0];
  const ct = r.headers.get("content-type") || "";
  const data = ct.includes("json") ? await r.json() : await r.text();
  if (!r.ok) throw new Error(`${method} ${url} → ${r.status}: ${data?.error || data}`);
  return data;
}
async function waitJob(job, label) {
  const t0 = Date.now();
  for (;;) {
    await new Promise((r) => setTimeout(r, 2000));
    const j = await api("GET", `api/jobs/${job.id}`);
    if (j.status === "done") return console.log(`  ..  ${label}: done in ${Math.round((Date.now() - t0) / 1000)} s`), j;
    if (j.status === "error") throw new Error(`${label} failed: ${j.error}\n${(j.log || []).join("\n")}`);
  }
}
const waitIdle = async (id, type) => {
  for (let i = 0; i < 300; i++) {
    const p = await api("GET", `api/projects/${id}`);
    if (!p.jobs.some((j) => j.type === type)) return p;
    await new Promise((r) => setTimeout(r, 2000));
  }
};

await api("POST", "api/auth/login", { username: user, password: pass });
console.log("signed in");

// 1. a new biopic, its occasion and name
let p = await api("POST", "api/projects", { name: "Walt Test", kind: "biopic" });
p = await api("PATCH", `api/projects/${p.id}`, { occasion: "birthday", person: { name: "Walt Test" } });
ok(p.occasion === "birthday", "occasion saved");
p = await api("PATCH", `api/projects/${p.id}`, { occasion: "nonsense" });
ok(p.occasion === "", "unknown occasion is cleared");
p = await api("PATCH", `api/projects/${p.id}`, { occasion: "birthday" });

// 2. photos (dates and places set by hand, as the test pictures have none)
const files = fs.readdirSync(photoDir).filter((f) => /\.jpe?g$/i.test(f)).slice(0, 12);
const fd = new FormData();
for (const f of files) fd.append("photos", new Blob([fs.readFileSync(path.join(photoDir, f))], { type: "image/jpeg" }), f);
p = (await api("POST", `api/projects/${p.id}/photos`, fd, true)).project;
ok(p.photos.length === files.length, `${files.length} photos uploaded`);
const dated = p.photos.map((ph, i) => ({ id: ph.id, date: String(1950 + i * 6), place: i % 2 ? "Columbus, Ohio" : "Cape May, New Jersey" }));
p = await api("PATCH", `api/projects/${p.id}`, { photos: dated });

// 3. the mood board and a theme
const tiles = await api("GET", "api/moodboard?occasion=birthday");
ok(tiles.length >= 12 && tiles.every((t) => t.file && t.label && t.credit), `mood board gives ${tiles.length} tiles with pictures and credits`);
ok(new Set(tiles.map((t) => t.group)).size >= 5, "mood board spans at least 5 groups");
const more = await api("GET", `api/moodboard?occasion=birthday&round=1&liked=${tiles[0].id},${tiles[1].id}`);
ok(!more.some((t) => t.id === tiles[0].id), "'more like these' brings new pictures");
const img = await fetch(`${base}/moodboard/${tiles[0].file}`);
ok(img.ok && (img.headers.get("content-type") || "").startsWith("image/"), "tile picture is served");
p = await api("POST", `api/projects/${p.id}/theme`, { hearts: tiles.slice(0, 3).map((t) => t.id), words: "warm and a little funny" });
ok(p.theme?.line && ["warm", "sepia", "bw", "bright", "natural"].includes(p.theme.grade) && p.theme.seconds >= 60, `theme: "${p.theme.line}" (${p.theme.grade}, ${p.theme.seconds} s)`);

// 4. the storyboard
await waitIdle(p.id, "photos");
const sbJob = await api("POST", `api/projects/${p.id}/storyboard`);
await waitJob(sbJob, "storyboard");
p = await api("GET", `api/projects/${p.id}`);
const sb = p.storyboard;
ok(sb && sb.scenes.length >= 4, `storyboard "${sb?.title}" with ${sb?.scenes.length} scenes, ${sb?.gaps.length} questions`);
for (const s of sb.scenes) console.log(`      ${s.status.padEnd(7)} ${s.title} (${s.years}) ${s.gapId ? "?" : ""} photos ${s.photoIds.length}`);
for (const g of sb.gaps) console.log(`      Q [${g.kind}] ${g.question} ${g.options.length ? "→ " + g.options.join(" / ") : ""}`);
ok(sb.scenes.every((s) => ["ready", "guessed", "missing"].includes(s.status)), "scene statuses are valid");
const onScenes = sb.scenes.map((s) => s.gapId).filter(Boolean);
ok(onScenes.length === new Set(onScenes).size, "each question is on one scene only");
ok(sb.scenes.every((s) => s.photoIds.every((id) => p.photos.some((ph) => ph.id === id))), "scenes only point at real photos");

// 5. answering, skipping and reopening questions
if (sb.gaps.length) {
  const g = sb.gaps[0];
  p = await api("POST", `api/projects/${p.id}/storyboard/gaps/${g.id}`, { answer: g.options[0] || "He drove a milk truck" });
  ok(p.storyboard.gaps[0].answer && p.storyboard.gaps[0].answeredBy === user, "answer saved with who gave it");
  if (sb.gaps[1]) {
    p = await api("POST", `api/projects/${p.id}/storyboard/gaps/${sb.gaps[1].id}`, { answer: "skip" });
    ok(p.storyboard.gaps[1].answer === "skip", "a question can be skipped");
    p = await api("POST", `api/projects/${p.id}/storyboard/gaps/${sb.gaps[1].id}`, { answer: "" });
    ok(p.storyboard.gaps[1].answer === null, "a question can be opened again");
  }
}

// 6. the one-pager, an edit, and the QR code
p = await api("POST", `api/projects/${p.id}/onepager`, { details: "Saturday, December 12, 2026 at the Elks Lodge, Columbus" });
const o = p.onePager;
ok(o?.headline && o.paragraphs.length >= 2 && o.timeline.length >= 3, `one-pager: "${o?.kicker} / ${o?.headline} / ${o?.subtitle}"`);
ok(o.eventLine.includes("December 12"), `event line: "${o.eventLine}"`);
p = await api("PATCH", `api/projects/${p.id}`, { onePager: { headline: "Walt at Eighty" } });
ok(p.onePager.headline === "Walt at Eighty" && p.onePager.paragraphs.length === o.paragraphs.length, "one-pager edit saved, rest kept");
const qr = await fetch(`${base}/api/projects/${p.id}/qr.svg`, { headers: { cookie } });
ok(qr.ok && (await qr.text()).startsWith("<svg"), "QR code is an SVG");

// 7. straight from the storyboard to a film
if (FILM) {
  const job = await api("POST", `api/projects/${p.id}/storyboard/film`);
  await waitJob(job, "script");
  p = await api("GET", `api/projects/${p.id}`);
  const v = Object.keys(p.scripts)[0];
  ok(v && p.scripts[v].scenes.length, `script "${p.scripts[v].title}" (${v}, ${p.scripts[v].scenes.length} scenes) by voice ${p.settings.voice?.label || "(default)"}`);
  const r = p.jobs.find((j) => j.type === "render");
  ok(r, "render started by itself");
  await waitJob(r, "render");
  p = await api("GET", `api/projects/${p.id}`);
  ok(p.films.length === 1, `film made: ${p.films[0].seconds} s`);
}
console.log(`\nAll checks passed. Project ${p.id}`);
