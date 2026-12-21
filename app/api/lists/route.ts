import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { error, json, readJson, requireUser, str } from "@/lib/http";
import { getLists } from "@/lib/queries";
import { MAX_LIST_NAME } from "@/lib/validation";

export async function GET(req: Request) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  return json({ lists: await getLists(user.id) });
}

export async function POST(req: Request) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const name = str((await readJson(req)).name);
  if (!name) return error("Give the list a name.", 400);
  if (name.length > MAX_LIST_NAME) return error(`List names can be at most ${MAX_LIST_NAME} characters.`, 400);
  const [list] = await db()`
    INSERT INTO lists (user_id, name) VALUES (${user.id}, ${name})
    RETURNING id, name, 0 AS open_count, 0 AS total_count`;
  return json({ list }, 201);
}
