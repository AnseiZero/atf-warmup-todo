"use client";

import { useState } from "react";
import { api } from "@/lib/api";

export function LogoutButton() {
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try {
      await api("/api/auth/logout", "POST");
    } finally {
      // Full navigation so no signed-in page stays in the client cache.
      window.location.href = "/login";
    }
  }
  return (
    <button type="button" className="btn btn-ghost btn-sm" onClick={logout} disabled={busy}>
      {busy ? "Logging out…" : "Log out"}
    </button>
  );
}
