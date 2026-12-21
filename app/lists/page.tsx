import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getLists } from "@/lib/queries";
import { ListsView } from "@/components/ListsView";

export const metadata: Metadata = { title: "Your lists — Ticked" };
export const dynamic = "force-dynamic";

export default async function ListsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const lists = await getLists(user.id);
  return <ListsView initialLists={lists} />;
}
