import Link from "next/link";

export default function NotFound() {
  return (
    <section className="empty-state">
      <h1>Not found</h1>
      <p className="muted">This page doesn&apos;t exist, or it belongs to another account.</p>
      <Link href="/lists" className="btn btn-primary">Back to your lists</Link>
    </section>
  );
}
