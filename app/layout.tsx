import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { LogoutButton } from "@/components/LogoutButton";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ticked — to-do lists",
  description: "Simple to-do lists with your own account.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1115" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <header className="topbar">
          <div className="topbar-inner">
            <Link href={user ? "/lists" : "/login"} className="brand">
              <span className="brand-mark" aria-hidden="true">✓</span> Ticked
            </Link>
            {user ? (
              <div className="topbar-user">
                <span className="user-email" title={user.email}>{user.email}</span>
                <LogoutButton />
              </div>
            ) : null}
          </div>
        </header>
        <main id="main" className="container">{children}</main>
      </body>
    </html>
  );
}
