import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { error, isUuid, json, readJson, requireUser, str } from "@/lib/http";
import { MAX_ITEM_TEXT } from "@/lib/validation";

type Ctx = { params: Promise<{ listId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { listId } = await params;
  if (!isUuid(listId)) return error("List not found.", 404);
  const text = str((await readJson(req)).text);
  if (!text) return error("Type something to add.", 400);
  if (text.length > MAX_ITEM_TEXT) return error(`Items can be at most ${MAX_ITEM_TEXT} characters.`, 400);
  // The INSERT ... SELECT only produces a row if the list belongs to this user.
  const rows = await db()`
    INSERT INTO items (list_id, text)
    SELECT id, ${text} FROM lists WHERE id = ${listId} AND user_id = ${user.id}
    RETURNING id, text, done`;
  return rows[0] ? json({ item: rows[0] }, 201) : error("List not found.", 404);
}
