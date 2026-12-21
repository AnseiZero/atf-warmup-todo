import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { error, json, readJson, str } from "@/lib/http";
import { EMAIL_RE, MAX_PASSWORD, MIN_PASSWORD } from "@/lib/validation";

export async function POST(req: Request) {
  const body = await readJson(req);
  const email = str(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  if (!email && !password) return error("Enter an email and a password.", 400);
  if (!email) return error("Enter your email.", 400);
  if (!password) return error("Enter a password.", 400);
  if (!EMAIL_RE.test(email) || email.length > 254) return error("Enter a valid email address.", 400);
  if (password.length < MIN_PASSWORD) return error(`Password must be at least ${MIN_PASSWORD} characters.`, 400);
  if (Buffer.byteLength(password) > MAX_PASSWORD) return error(`Password must be at most ${MAX_PASSWORD} characters.`, 400);

  const hash = await bcrypt.hash(password, 12);
  const rows = await db()<{ id: string }[]>`
    INSERT INTO users (email, password_hash) VALUES (${email}, ${hash})
    ON CONFLICT (lower(email)) DO NOTHING
    RETURNING id`;
  if (rows.length === 0) return error("An account with this email already exists. Log in instead.", 409);

  await createSession(rows[0].id);
  return json({ user: { id: rows[0].id, email } }, 201);
}
