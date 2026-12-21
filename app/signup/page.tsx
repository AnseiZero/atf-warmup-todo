import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Sign up — Ticked" };

export default async function SignupPage() {
  if (await getSessionUser()) redirect("/lists");
  return <AuthForm mode="signup" />;
}
