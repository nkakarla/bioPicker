// Moving BioPicker's own accounts into EPerf Accounts, step 2 of 2.
//   node scripts/link-accounts.mjs mapping.json
// mapping.json is what admin's tools/import-users.mjs printed: [{ local_id, accounts_id, accounts_username }].
// Links each BioPicker profile to its Accounts user, so its biopics, plan, purchases and devices stay with it.
// The old password hash stays until the person's first sign-in through Accounts removes it.
// Stop the server first (it keeps users in memory and would write over the change), then start it again.
// Copyright (c) 2026 EPerf
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "../lib/util.js";

const file = path.join(DATA_DIR, "users.json");
const users = JSON.parse(fs.readFileSync(file, "utf8"));
const mapping = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
fs.copyFileSync(file, `${file}.bak-before-accounts-${Date.now()}`);
let n = 0;
for (const m of mapping) {
  const u = users[m.local_id];
  if (!u) { console.error(`no BioPicker account ${m.local_id}`); continue; }
  u.accountsId = m.accounts_id;
  u.accountsUsername = m.accounts_username;
  n++;
  console.error(`${u.username} -> Accounts ${m.accounts_username} (#${m.accounts_id})`);
}
const tmp = `${file}.${process.pid}.tmp`;
fs.writeFileSync(tmp, JSON.stringify(users, null, 2), { mode: 0o600 });
fs.renameSync(tmp, file);
console.error(`${n} account(s) linked; users.json backed up first`);
