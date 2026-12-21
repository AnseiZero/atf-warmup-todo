"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="empty-state">
      <h1>Something went wrong</h1>
      <p className="muted">Please try again in a moment.</p>
      <button className="btn btn-primary" onClick={reset}>Try again</button>
    </section>
  );
}
