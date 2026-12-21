"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { Item } from "@/lib/queries";
import { MAX_ITEM_TEXT, MAX_LIST_NAME } from "@/lib/validation";
import { ConfirmDialog } from "./ConfirmDialog";
import { PencilIcon, TrashIcon } from "./ListsView";

type Filter = "all" | "open" | "done";

export function ListView({ initial }: { initial: { id: string; name: string; items: Item[] } }) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [items, setItems] = useState(initial.items);
  const [newText, setNewText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(initial.name);
  const [confirmList, setConfirmList] = useState(false);
  const [deletingList, setDeletingList] = useState(false);

  const openCount = items.filter((i) => !i.done).length;
  const doneCount = items.length - openCount;

  // Open items first, done items sink to the bottom; each group keeps creation order.
  const visible = useMemo(() => {
    const filtered = items.filter((i) => (filter === "all" ? true : filter === "open" ? !i.done : i.done));
    return [...filtered].sort((a, b) => Number(a.done) - Number(b.done));
  }, [items, filter]);

  const fail = (err: unknown) => setError((err as Error).message);
  const replace = (item: Item) => setItems((xs) => xs.map((x) => (x.id === item.id ? item : x)));

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!newText.trim()) return setError("Type something to add.");
    setAdding(true);
    try {
      const { item } = await api<{ item: Item }>(`/api/lists/${initial.id}/items`, "POST", { text: newText });
      setItems((xs) => [...xs, item]);
      setNewText("");
      if (filter === "done") setFilter("all");
    } catch (err) {
      fail(err);
    } finally {
      setAdding(false);
    }
  }

  async function toggle(item: Item) {
    setError(null);
    replace({ ...item, done: !item.done }); // optimistic
    try {
      const res = await api<{ item: Item }>(`/api/items/${item.id}`, "PATCH", { done: !item.done });
      replace(res.item);
    } catch (err) {
      replace(item);
      fail(err);
    }
  }

  async function saveText(item: Item, text: string) {
    setError(null);
    const res = await api<{ item: Item }>(`/api/items/${item.id}`, "PATCH", { text });
    replace(res.item);
  }

  async function removeItem(item: Item) {
    setError(null);
    const snapshot = items;
    setItems((xs) => xs.filter((x) => x.id !== item.id));
    try {
      await api(`/api/items/${item.id}`, "DELETE");
    } catch (err) {
      setItems(snapshot);
      fail(err);
    }
  }

  async function clearCompleted() {
    setError(null);
    const done = items.filter((i) => i.done);
    setItems((xs) => xs.filter((x) => !x.done));
    const results = await Promise.allSettled(done.map((i) => api(`/api/items/${i.id}`, "DELETE")));
    const failedIds = new Set(done.filter((_, idx) => results[idx].status === "rejected").map((i) => i.id));
    if (failedIds.size) {
      // Put back only the ones that failed, in their original positions.
      setItems((xs) => {
        const kept = new Set(xs.map((x) => x.id));
        return items.filter((i) => kept.has(i.id) || failedIds.has(i.id));
      });
      setError("Some items couldn't be deleted. Please try again.");
    }
  }

  async function rename(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nameDraft.trim()) return setError("Give the list a name.");
    try {
      const { list } = await api<{ list: { name: string } }>(`/api/lists/${initial.id}`, "PATCH", { name: nameDraft });
      setName(list.name);
      setRenaming(false);
    } catch (err) {
      fail(err);
    }
  }

  async function deleteList() {
    setDeletingList(true);
    try {
      await api(`/api/lists/${initial.id}`, "DELETE");
      router.replace("/lists");
      router.refresh();
    } catch (err) {
      fail(err);
      setDeletingList(false);
      setConfirmList(false);
    }
  }

  return (
    <>
      <Link href="/lists" className="back-link">← All lists</Link>

      <div className="page-head">
        {renaming ? (
          <form onSubmit={rename} className="rename-form" noValidate>
            <label htmlFor="list-name" className="sr-only">List name</label>
            <input
              id="list-name"
              value={nameDraft}
              maxLength={MAX_LIST_NAME}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setRenaming(false);
                  setNameDraft(name);
                }
              }}
              autoFocus
            />
            <button type="submit" className="btn btn-primary">Save</button>
            <button type="button" className="btn btn-ghost" onClick={() => { setRenaming(false); setNameDraft(name); }}>
              Cancel
            </button>
          </form>
        ) : (
          <>
            <h1 className="list-title">{name}</h1>
            <div className="head-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setNameDraft(name); setRenaming(true); }}>
                <PencilIcon /> Rename
              </button>
              <button type="button" className="btn btn-ghost btn-sm danger" onClick={() => setConfirmList(true)}>
                <TrashIcon /> Delete list
              </button>
            </div>
          </>
        )}
      </div>

      <p className="counts" aria-live="polite">
        <span className={`badge ${openCount === 0 ? "badge-done" : ""}`}>{openCount} open</span>
        <span className="muted small">{doneCount} done · {items.length} total</span>
      </p>

      <form onSubmit={addItem} className="add-row" noValidate>
        <label htmlFor="new-item" className="sr-only">New item</label>
        <input
          id="new-item"
          placeholder="Add an item…"
          value={newText}
          maxLength={MAX_ITEM_TEXT}
          onChange={(e) => setNewText(e.target.value)}
          autoFocus
        />
        <button type="submit" className="btn btn-primary" disabled={adding}>
          {adding ? "Adding…" : "Add"}
        </button>
      </form>
      {error ? <div className="alert" role="alert">{error}</div> : null}

      {items.length > 0 ? (
        <div className="toolbar">
          <div className="filters" role="group" aria-label="Show items">
            {(["all", "open", "done"] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={`chip ${filter === f ? "chip-active" : ""}`}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f === "all" ? "All" : f === "open" ? "Open" : "Done"}
              </button>
            ))}
          </div>
          {doneCount > 0 ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearCompleted}>
              Clear completed
            </button>
          ) : null}
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="empty-state">
          <p className="muted">This list is empty. Add your first item above.</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="empty-state">
          <p className="muted">No {filter} items.</p>
        </div>
      ) : (
        <ul className="items">
          {visible.map((item) => (
            <ItemRow key={item.id} item={item} onToggle={toggle} onSave={saveText} onDelete={removeItem} />
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={confirmList}
        title="Delete this list?"
        message={
          <>
            <strong>{name}</strong> and its {items.length} {items.length === 1 ? "item" : "items"} will be permanently
            deleted.
          </>
        }
        confirmLabel="Delete list"
        busy={deletingList}
        onConfirm={deleteList}
        onCancel={() => setConfirmList(false)}
      />
    </>
  );
}

function ItemRow({
  item,
  onToggle,
  onSave,
  onDelete,
}: {
  item: Item;
  onToggle: (i: Item) => void;
  onSave: (i: Item, text: string) => Promise<void>;
  onDelete: (i: Item) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.text);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    if (draft.trim() === item.text) return setEditing(false);
    if (!draft.trim()) return setErr("Item text can't be empty.");
    setSaving(true);
    try {
      await onSave(item, draft);
      setEditing(false);
      setErr(null);
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const checkboxId = `item-${item.id}`;
  return (
    <li className={`item ${item.done ? "item-done" : ""}`}>
      <input
        id={checkboxId}
        type="checkbox"
        className="check"
        checked={item.done}
        onChange={() => onToggle(item)}
        aria-label={item.done ? `Mark "${item.text}" as not done` : `Mark "${item.text}" as done`}
      />
      {editing ? (
        <form onSubmit={save} className="item-edit" noValidate>
          <label htmlFor={`edit-${item.id}`} className="sr-only">Edit item</label>
          <input
            id={`edit-${item.id}`}
            value={draft}
            maxLength={MAX_ITEM_TEXT}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setDraft(item.text);
                setEditing(false);
                setErr(null);
              }
            }}
            autoFocus
            aria-invalid={err ? true : undefined}
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>Save</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDraft(item.text); setEditing(false); setErr(null); }}>
            Cancel
          </button>
          {err ? <span className="field-error" role="alert">{err}</span> : null}
        </form>
      ) : (
        <>
          <span className="item-text" onDoubleClick={() => { setDraft(item.text); setEditing(true); }}>
            {item.text}
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Edit "${item.text}"`}
            title="Edit"
            onClick={() => { setDraft(item.text); setEditing(true); }}
          >
            <PencilIcon />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            aria-label={`Delete "${item.text}"`}
            title="Delete"
            onClick={() => onDelete(item)}
          >
            <TrashIcon />
          </button>
        </>
      )}
    </li>
  );
}
