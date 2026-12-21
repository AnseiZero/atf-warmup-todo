// Creates (or resets) a demo account with one list holding open and done items.
// Usage: SEED_EMAIL=demo@example.com SEED_PASSWORD='...' npm run db:seed
// The password comes from the environment so it never lands in the repository.
import bcrypt from "bcryptjs";
import postgres from "postgres";
import { loadEnv } from "./env.mjs";

loadEnv();
const { DATABASE_URL, SEED_EMAIL, SEED_PASSWORD } = process.env;
if (!DATABASE_URL || !SEED_EMAIL || !SEED_PASSWORD) {
  console.error("Set DATABASE_URL, SEED_EMAIL and SEED_PASSWORD.");
  process.exit(1);
}
if (SEED_PASSWORD.length < 8) {
  console.error("SEED_PASSWORD must be at least 8 characters.");
  process.exit(1);
}

const sql = postgres(DATABASE_URL, { max: 1, onnotice: () => {} });
const email = SEED_EMAIL.trim().toLowerCase();
const hash = await bcrypt.hash(SEED_PASSWORD, 12);

await sql.begin(async (tx) => {
  await tx`DELETE FROM users WHERE lower(email) = ${email}`;
  const [user] = await tx`INSERT INTO users (email, password_hash) VALUES (${email}, ${hash}) RETURNING id`;
  const lists = [
    {
      name: "Groceries",
      items: [["Milk", true], ["Eggs", false], ["Bread", true], ["Coffee beans", false], ["Spinach", false]],
    },
    {
      name: "Launch checklist",
      items: [["Write README", true], ["Deploy to Vercel", true], ["Share test account with judges", false]],
    },
  ];
  // now() is fixed for the whole transaction, so offset timestamps to keep a stable order.
  for (const [n, l] of lists.entries()) {
    const [list] = await tx`INSERT INTO lists (user_id, name, created_at)
                            VALUES (${user.id}, ${l.name}, now() + (${n}::int * interval '1 second'))
                            RETURNING id`;
    for (const [i, [text, done]] of l.items.entries()) {
      await tx`INSERT INTO items (list_id, text, done, created_at)
               VALUES (${list.id}, ${text}, ${done}, now() + (${i}::int * interval '1 millisecond'))`;
    }
  }
});
await sql.end();
console.log(`Seeded ${email} with 2 lists.`);
