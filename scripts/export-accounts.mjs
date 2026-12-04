// Moving BioPicker's own accounts into EPerf Accounts, step 1 of 2.
//   node scripts/export-accounts.mjs [biopickerUser=accountsUser ...] > biopicker-accounts.json
// Writes the accounts not yet linked to EPerf Accounts in the form admin's tools/import-users.mjs reads.
// Each "a=b" says BioPicker account a is the same person as Accounts user b (e.g. nkakarla=nkakarla).
// The file holds password hashes: copy it to the Accounts server, import, then delete it.
// Step 2: scripts/link-accounts.mjs with the mapping the import prints.
// Copyright (c) 2026 EPerf
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "../lib/util.js";

const users = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "users.json"), "utf8"));
const link = Object.fromEntries(process.argv.slice(2).map((a) => a.split("=")));
const list = Object.values(users).filter((u) => u.accountsId == null && u.passwordHash);
console.log(JSON.stringify({
  app: "biopicker",
  link,
  users: list.map((u) => ({ local_id: u.id, username: u.username, email: "", name: "", hash_format: "biopicker", hash: u.passwordHash, created_at: u.createdAt })),
}, null, 1));
console.error(`${list.length} account(s) to move${Object.keys(link).length ? `, linking ${Object.keys(link).join(", ")}` : ""}`);
