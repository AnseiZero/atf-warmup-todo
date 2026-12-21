import "server-only";
import { db } from "./db";

// Every query here is scoped by the caller's user id. That scoping is what keeps one
// user's data invisible to another, whatever ids are put in the URL or request body.

export type ListSummary = { id: string; name: string; open_count: number; total_count: number };
export type Item = { id: string; text: string; done: boolean };

export async function getLists(userId: string) {
  return db()<ListSummary[]>`
    SELECT l.id, l.name,
           count(i.id) FILTER (WHERE NOT i.done)::int AS open_count,
           count(i.id)::int AS total_count
    FROM lists l LEFT JOIN items i ON i.list_id = l.id
    WHERE l.user_id = ${userId}
    GROUP BY l.id
    ORDER BY l.created_at, l.id`;
}

export async function getList(userId: string, listId: string) {
  const rows = await db()<{ id: string; name: string }[]>`
    SELECT id, name FROM lists WHERE id = ${listId} AND user_id = ${userId}`;
  if (!rows[0]) return null;
  const items = await db()<Item[]>`
    SELECT id, text, done FROM items WHERE list_id = ${listId} ORDER BY created_at, id`;
  return { ...rows[0], items };
}
