import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { error, isUuid, json, readJson, requireUser, str } from "@/lib/http";
import { MAX_ITEM_TEXT } from "@/lib/validation";

type Ctx = { params: Promise<{ itemId: string }> };
const NOT_FOUND = "Item not found.";

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { itemId } = await params;
  if (!isUuid(itemId)) return error(NOT_FOUND, 404);

  const body = await readJson(req);
  const hasText = "text" in body;
  const hasDone = "done" in body;
  if (!hasText && !hasDone) return error("Nothing to update.", 400);
  const text = str(body.text);
  if (hasText && !text) return error("Item text can't be empty.", 400);
  if (hasText && text.length > MAX_ITEM_TEXT) return error(`Items can be at most ${MAX_ITEM_TEXT} characters.`, 400);
  if (hasDone && typeof body.done !== "boolean") return error("done must be true or false.", 400);

  // The join on lists.user_id means only the owner's items can match.
  const rows = await db()`
    UPDATE items i SET
      text = CASE WHEN ${hasText} THEN ${text} ELSE i.text END,
      done = CASE WHEN ${hasDone} THEN ${hasDone ? (body.done as boolean) : false} ELSE i.done END
    FROM lists l
    WHERE i.id = ${itemId} AND i.list_id = l.id AND l.user_id = ${user.id}
    RETURNING i.id, i.text, i.done`;
  return rows[0] ? json({ item: rows[0] }) : error(NOT_FOUND, 404);
}

export async function DELETE(req: Request, { params }: Ctx) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { itemId } = await params;
  if (!isUuid(itemId)) return error(NOT_FOUND, 404);
  const rows = await db()`
    DELETE FROM items i USING lists l
    WHERE i.id = ${itemId} AND i.list_id = l.id AND l.user_id = ${user.id}
    RETURNING i.id`;
  return rows[0] ? json({ ok: true }) : error(NOT_FOUND, 404);
}
