"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { MAX_LIST_NAME } from "@/lib/validation";
import type { ListSummary } from "@/lib/queries";
import { ConfirmDialog } from "./ConfirmDialog";

export function ListsView({ initialLists }: { initialLists: ListSummary[] }) {
  const [lists, setLists] = useState(initialLists);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<ListSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Give the list a name.");
    setBusy(true);
    try {
      const { list } = await api<{ list: ListSummary }>("/api/lists", "POST", { name });
      setLists((ls) => [...ls, list]);
      setName("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/api/lists/${toDelete.id}`, "DELETE");
      setLists((ls) => ls.filter((l) => l.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setError((err as Error).message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Your lists</h1>
      </div>

      <form onSubmit={create} className="add-row" noValidate>
        <label htmlFor="new-list" className="sr-only">New list name</label>
        <input
          id="new-list"
          placeholder="New list name, e.g. Groceries"
          value={name}
          maxLength={MAX_LIST_NAME}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Creating…" : "Create list"}
        </button>
      </form>
      {error ? <div className="alert" role="alert">{error}</div> : null}

      {lists.length === 0 ? (
        <div className="empty-state">
          <p className="muted">No lists yet. Create your first one above.</p>
        </div>
      ) : (
        <ul className="list-cards">
          {lists.map((l) => (
            <li key={l.id} className="list-card">
              <Link href={`/lists/${l.id}`} className="list-card-link">
                <span className="list-card-name">{l.name}</span>
                <span className="list-card-meta">
                  <span className={`badge ${l.open_count === 0 ? "badge-done" : ""}`}>
                    {l.open_count} open
                  </span>
                  <span className="muted small">
                    {l.total_count} {l.total_count === 1 ? "item" : "items"}
                  </span>
                </span>
              </Link>
              <button
                type="button"
                className="icon-btn danger"
                aria-label={`Delete list ${l.name}`}
                title="Delete list"
                onClick={() => setToDelete(l)}
              >
                <TrashIcon />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this list?"
        message={
          <>
            <strong>{toDelete?.name}</strong> and its {toDelete?.total_count ?? 0}{" "}
            {toDelete?.total_count === 1 ? "item" : "items"} will be permanently deleted.
          </>
        }
        confirmLabel="Delete list"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}

export function TrashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
    </svg>
  );
}

export function PencilIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}
