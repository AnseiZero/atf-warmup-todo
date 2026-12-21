// End-to-end API tests, run against a running server:
//   BASE_URL=http://localhost:3000 npm run test:e2e
// Creates two throwaway users and checks auth errors, CRUD, and that neither user can
// read or change the other's data by editing ids in URLs or request bodies.
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const rand = () => Math.random().toString(36).slice(2, 10);

/** Minimal cookie-keeping client. */
function client() {
  let cookie = "";
  return async function call(path, method = "GET", body, extraHeaders = {}) {
    const res = await fetch(BASE + path, {
      method,
      redirect: "manual",
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...extraHeaders,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.getSetCookie?.() ?? [];
    for (const c of set) {
      const [pair] = c.split(";");
      cookie = pair.endsWith("=") ? "" : pair; // deletion cookies have an empty value
    }
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, data, headers: res.headers };
  };
}

const password = "correct-horse-" + rand();
const aliceEmail = `alice-${rand()}@example.test`;
const bobEmail = `bob-${rand()}@example.test`;
const alice = client();
const bob = client();
const anon = client();
let aliceList, aliceItem;

test("signup validates empty fields, bad email, short password", async () => {
  for (const [body, re] of [
    [{}, /email and a password/i],
    [{ email: "", password: "x".repeat(10) }, /email/i],
    [{ email: "a@b.co", password: "" }, /password/i],
    [{ email: "not-an-email", password: "x".repeat(10) }, /valid email/i],
    [{ email: "a@b.co", password: "short" }, /at least 8/i],
  ]) {
    const r = await anon("/api/auth/signup", "POST", body);
    assert.equal(r.status, 400);
    assert.match(r.data.error, re);
  }
});

test("signup works and rejects duplicates (case-insensitive)", async () => {
  assert.equal((await alice("/api/auth/signup", "POST", { email: aliceEmail, password })).status, 201);
  assert.equal((await bob("/api/auth/signup", "POST", { email: bobEmail, password })).status, 201);
  const dup = await anon("/api/auth/signup", "POST", { email: aliceEmail.toUpperCase(), password });
  assert.equal(dup.status, 409);
  assert.match(dup.data.error, /already exists/i);
});

test("login shows clear errors", async () => {
  const empty = await anon("/api/auth/login", "POST", { email: "", password: "" });
  assert.equal(empty.status, 400);
  const wrong = await anon("/api/auth/login", "POST", { email: aliceEmail, password: "wrong-password" });
  assert.equal(wrong.status, 401);
  assert.match(wrong.data.error, /incorrect email or password/i);
  const unknown = await anon("/api/auth/login", "POST", { email: `nobody-${rand()}@example.test`, password });
  assert.equal(unknown.status, 401);
  assert.equal(unknown.data.error, wrong.data.error, "unknown email and wrong password look the same");
});

test("signed-out visitors get 401 from the API and are redirected from pages", async () => {
  assert.equal((await anon("/api/lists")).status, 401);
  assert.equal((await anon("/api/lists", "POST", { name: "x" })).status, 401);
  for (const path of ["/lists", "/lists/00000000-0000-0000-0000-000000000000", "/"]) {
    const r = await anon(path);
    assert.ok([302, 303, 307, 308].includes(r.status), `${path} should redirect, got ${r.status}`);
    assert.match(r.headers.get("location") ?? "", /\/login$/);
  }
});

test("lists: create, rename, open counts", async () => {
  assert.equal((await alice("/api/lists", "POST", { name: "   " })).status, 400);
  const c = await alice("/api/lists", "POST", { name: "Alice groceries" });
  assert.equal(c.status, 201);
  aliceList = c.data.list;
  const r = await alice(`/api/lists/${aliceList.id}`, "PATCH", { name: "Alice shopping" });
  assert.equal(r.status, 200);
  assert.equal(r.data.list.name, "Alice shopping");

  const a = await alice(`/api/lists/${aliceList.id}/items`, "POST", { text: "Milk" });
  assert.equal(a.status, 201);
  aliceItem = a.data.item;
  await alice(`/api/lists/${aliceList.id}/items`, "POST", { text: "Eggs" });
  assert.equal((await alice(`/api/items/${aliceItem.id}`, "PATCH", { done: true })).data.item.done, true);

  const lists = (await alice("/api/lists")).data.lists;
  const mine = lists.find((l) => l.id === aliceList.id);
  assert.equal(mine.open_count, 1);
  assert.equal(mine.total_count, 2);
});

test("items: edit text, toggle back, validation", async () => {
  const e = await alice(`/api/items/${aliceItem.id}`, "PATCH", { text: "Oat milk" });
  assert.equal(e.data.item.text, "Oat milk");
  assert.equal(e.data.item.done, true, "editing text keeps done state");
  assert.equal((await alice(`/api/items/${aliceItem.id}`, "PATCH", { done: false })).data.item.done, false);
  assert.equal((await alice(`/api/items/${aliceItem.id}`, "PATCH", { text: "" })).status, 400);
  assert.equal((await alice(`/api/items/${aliceItem.id}`, "PATCH", { done: "yes" })).status, 400);
  assert.equal((await alice(`/api/lists/${aliceList.id}/items`, "POST", { text: "" })).status, 400);
});

test("isolation: Bob cannot see or touch Alice's lists or items", async () => {
  const bobLists = (await bob("/api/lists")).data.lists;
  assert.equal(bobLists.length, 0, "Bob sees none of Alice's lists");

  assert.equal((await bob(`/api/lists/${aliceList.id}`)).status, 404);
  assert.equal((await bob(`/api/lists/${aliceList.id}`, "PATCH", { name: "pwned" })).status, 404);
  assert.equal((await bob(`/api/lists/${aliceList.id}`, "DELETE")).status, 404);
  assert.equal((await bob(`/api/lists/${aliceList.id}/items`, "POST", { text: "injected" })).status, 404);
  assert.equal((await bob(`/api/items/${aliceItem.id}`, "PATCH", { text: "pwned", done: true })).status, 404);
  assert.equal((await bob(`/api/items/${aliceItem.id}`, "DELETE")).status, 404);

  // The list page itself 404s for Bob.
  assert.equal((await bob(`/lists/${aliceList.id}`)).status, 404);

  // Smuggling a user_id / list_id in the body changes nothing.
  const smuggle = await bob("/api/lists", "POST", { name: "Bob list", user_id: "x", id: aliceList.id });
  assert.equal(smuggle.status, 201);
  assert.notEqual(smuggle.data.list.id, aliceList.id);

  // Alice's data is untouched.
  const list = (await alice(`/api/lists/${aliceList.id}`)).data.list;
  assert.equal(list.name, "Alice shopping");
  assert.equal(list.items.length, 2);
  assert.ok(!list.items.some((i) => i.text === "pwned" || i.text === "injected"));
});

test("cross-site mutating requests are rejected", async () => {
  const r = await alice("/api/lists", "POST", { name: "csrf" }, { Origin: "https://evil.example" });
  assert.equal(r.status, 403);
});

test("bad ids return 404, not 500", async () => {
  assert.equal((await alice("/api/lists/not-a-uuid")).status, 404);
  assert.equal((await alice("/api/items/123", "DELETE")).status, 404);
});

test("session persists, logout ends it server-side", async () => {
  assert.equal((await alice("/api/auth/me")).status, 200);
  // A second "device" logging in sees the same data.
  const phone = client();
  assert.equal((await phone("/api/auth/login", "POST", { email: aliceEmail, password })).status, 200);
  assert.ok((await phone("/api/lists")).data.lists.some((l) => l.id === aliceList.id));

  assert.equal((await alice("/api/auth/logout", "POST")).status, 200);
  assert.equal((await alice("/api/auth/me")).status, 401);
  assert.equal((await phone("/api/auth/me")).status, 200, "other device's session is independent");
});

test("delete item and delete list (cascade)", async () => {
  const phone = client();
  await phone("/api/auth/login", "POST", { email: aliceEmail, password });
  assert.equal((await phone(`/api/items/${aliceItem.id}`, "DELETE")).status, 200);
  assert.equal((await phone(`/api/lists/${aliceList.id}`, "DELETE")).status, 200);
  assert.equal((await phone(`/api/lists/${aliceList.id}`)).status, 404);
});
