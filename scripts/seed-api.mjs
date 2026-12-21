// Seeds a demo account on a running deployment through its public API (no database access needed).
// Usage: BASE_URL=https://your-app.example SEED_EMAIL=demo@example.com SEED_PASSWORD='...' node scripts/seed-api.mjs
// Signs up (or logs in, if the account exists), deletes that account's lists, and recreates sample data.
import { loadEnv } from "./env.mjs";

loadEnv();
const { BASE_URL, SEED_EMAIL, SEED_PASSWORD } = process.env;
if (!BASE_URL || !SEED_EMAIL || !SEED_PASSWORD) {
  console.error("Set BASE_URL, SEED_EMAIL and SEED_PASSWORD.");
  process.exit(1);
}

let cookie = "";
async function call(path, method = "GET", body) {
  const res = await fetch(BASE_URL + path, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  for (const c of res.headers.getSetCookie()) cookie = c.split(";")[0];
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
async function must(path, method, body) {
  const r = await call(path, method, body);
  if (r.status >= 300) throw new Error(`${method} ${path} -> ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}

const creds = { email: SEED_EMAIL, password: SEED_PASSWORD };
const signup = await call("/api/auth/signup", "POST", creds);
if (signup.status === 409) await must("/api/auth/login", "POST", creds);
else if (signup.status !== 201) throw new Error(`signup -> ${signup.status} ${JSON.stringify(signup.data)}`);

for (const l of (await must("/api/lists")).lists) await must(`/api/lists/${l.id}`, "DELETE");

const sample = [
  { name: "Groceries", items: [["Milk", true], ["Eggs", false], ["Bread", true], ["Coffee beans", false], ["Spinach", false]] },
  { name: "Weekend chores", items: [["Vacuum the living room", true], ["Laundry", false], ["Water the plants", false]] },
];
for (const s of sample) {
  const { list } = await must("/api/lists", "POST", { name: s.name });
  for (const [text, done] of s.items) {
    const { item } = await must(`/api/lists/${list.id}/items`, "POST", { text });
    if (done) await must(`/api/items/${item.id}`, "PATCH", { done: true });
  }
}
await must("/api/auth/logout", "POST");
console.log(`Seeded ${SEED_EMAIL} on ${BASE_URL}.`);
