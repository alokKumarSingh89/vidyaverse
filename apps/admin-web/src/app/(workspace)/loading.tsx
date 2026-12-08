export default function WorkspaceLoading() {
  return (
    <div role="status" aria-label="Loading workspace">
      <div className="h-9 w-64 animate-pulse rounded-lg bg-surface-muted" />

      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div key={item} className="admin-panel h-40 animate-pulse" />
        ))}
      </div>

      <div className="admin-panel mt-8 h-64 animate-pulse" />

      <span className="sr-only">Loading...</span>
    </div>
  );
}
