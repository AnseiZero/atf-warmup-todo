import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isUuid } from "@/lib/http";
import { getList } from "@/lib/queries";
import { ListView } from "@/components/ListView";

export const metadata: Metadata = { title: "List — Ticked" };
export const dynamic = "force-dynamic";

export default async function ListPage({ params }: { params: Promise<{ listId: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { listId } = await params;
  // Someone else's list (or a made-up id) is indistinguishable from a missing one.
  const list = isUuid(listId) ? await getList(user.id, listId) : null;
  if (!list) notFound();
  return <ListView initial={list} />;
}
