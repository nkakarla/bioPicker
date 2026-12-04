// BioPicker — EPerf Accounts (admin.eperf.ai): the one login for every EPerf app.
// Copyright (c) 2026 EPerf
//
// BioPicker keeps its own sign-in form and asks Accounts to check the password ("Option B: your own login form").
// New accounts, forgotten passwords, password changes and the person's email live at Accounts.
// Config: ACCOUNTS_URL (https://admin.eperf.ai) and ACCOUNTS_KEY ("biopicker:<secret>", from Admin > Apps).
// Without them BioPicker falls back to its own passwords (logged as "accounts simulated").

const err = (status, message, extra = {}) => Object.assign(new Error(message), { status, ...extra });
const base = () => String(process.env.ACCOUNTS_URL || "").replace(/\/+$/, "");
export const accountsOn = () => !!(base() && process.env.ACCOUNTS_KEY);
/** The Accounts site, for links people follow (sign-up, forgot password, account settings). */
export const accountsUrl = () => base() || "https://admin.eperf.ai";
if (!accountsOn()) console.warn("[accounts simulated] ACCOUNTS_URL / ACCOUNTS_KEY not set: BioPicker checks its own passwords");

async function call(path, body) {
  let r;
  try {
    r = await fetch(base() + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.ACCOUNTS_KEY}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  } catch (e) {
    console.error("[accounts]", path, e.message);
    throw err(503, "Sign-in is unavailable for a moment. Try again in a minute.");
  }
  const data = await r.json().catch(() => ({}));
  return { status: r.status, data };
}

const MESSAGES = {
  bad_credentials: [401, "Wrong username or password."],
  rate_limited: [429, "Too many attempts. Wait 15 minutes and try again."],
  account_inactive: [403, "This EPerf account isn't active. Finish creating it from the email we sent, or ask support@eperf.com."],
  no_access: [403, "Your EPerf account doesn't have access to BioPicker. Ask support@eperf.com."],
  admin_account: [403, "Administrator accounts can't be deleted from inside an app. Ask the master admin."],
};
function fail(status, data) {
  const [s, m] = MESSAGES[data?.error] || [status >= 500 ? 503 : status, "Sign-in is unavailable for a moment. Try again in a minute."];
  if (!MESSAGES[data?.error]) console.error("[accounts] unexpected answer", status, data?.error);
  throw err(s, m, { accountsError: data?.error || "" });
}

/** Checks a username (or email) and password at Accounts. Returns { id, username, email, needs_email, name, role }. */
export async function authenticate(username, password) {
  const { status, data } = await call("/api/v1/authenticate", { username: String(username || ""), password: String(password || "") });
  if (status === 200 && data.ok) return data.user;
  fail(status, data);
}

/** Deletes the person's EPerf account (they re-enter their password; an app key alone can't delete anyone). */
export async function deleteAccount(username, password) {
  const { status, data } = await call("/api/v1/delete-account", { username, password: String(password || "") });
  if (status === 200 && data.ok) return true;
  fail(status, data);
}
