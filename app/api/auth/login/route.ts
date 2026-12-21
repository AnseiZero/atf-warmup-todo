import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { error, json, readJson, str } from "@/lib/http";

// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const DUMMY_HASH = "$2b$12$TbnGJekC/Rwy1grNNckb7OAziesqAIpXxjRHycUU8S7PGxHQ4zMEy";

export async function POST(req: Request) {
  const body = await readJson(req);
  const email = str(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  if (!email && !password) return error("Enter your email and password.", 400);
  if (!email) return error("Enter your email.", 400);
  if (!password) return error("Enter your password.", 400);

  const rows = await db()<{ id: string; email: string; password_hash: string }[]>`
    SELECT id, email, password_hash FROM users WHERE lower(email) = ${email}`;
  const user = rows[0];
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok) return error("Incorrect email or password.", 401);

  await createSession(user.id);
  return json({ user: { id: user.id, email: user.email } });
}
