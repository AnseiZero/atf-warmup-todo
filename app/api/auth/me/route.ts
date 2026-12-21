import { getSessionUser } from "@/lib/auth";
import { error, json } from "@/lib/http";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return error("You are not signed in.", 401);
  return json({ user });
}
