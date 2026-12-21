import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { error, isUuid, json, readJson, requireUser, str } from "@/lib/http";
import { getList } from "@/lib/queries";
import { MAX_LIST_NAME } from "@/lib/validation";

type Ctx = { params: Promise<{ listId: string }> };
// Lists that don't exist and lists owned by someone else get the same 404, so ids can't be probed.
const NOT_FOUND = "List not found.";

export async function GET(req: Request, { params }: Ctx) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { listId } = await params;
  if (!isUuid(listId)) return error(NOT_FOUND, 404);
  const list = await getList(user.id, listId);
  return list ? json({ list }) : error(NOT_FOUND, 404);
}

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { listId } = await params;
  if (!isUuid(listId)) return error(NOT_FOUND, 404);
  const name = str((await readJson(req)).name);
  if (!name) return error("Give the list a name.", 400);
  if (name.length > MAX_LIST_NAME) return error(`List names can be at most ${MAX_LIST_NAME} characters.`, 400);
  const rows = await db()`
    UPDATE lists SET name = ${name} WHERE id = ${listId} AND user_id = ${user.id} RETURNING id, name`;
  return rows[0] ? json({ list: rows[0] }) : error(NOT_FOUND, 404);
}

export async function DELETE(req: Request, { params }: Ctx) {
  const user = await requireUser(req);
  if (user instanceof NextResponse) return user;
  const { listId } = await params;
  if (!isUuid(listId)) return error(NOT_FOUND, 404);
  const rows = await db()`DELETE FROM lists WHERE id = ${listId} AND user_id = ${user.id} RETURNING id`;
  return rows[0] ? json({ ok: true }) : error(NOT_FOUND, 404);
}
