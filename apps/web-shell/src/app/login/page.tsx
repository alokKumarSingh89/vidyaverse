import Link from 'next/link';

export default function Page() {
  return (
    <main className="vv-marketing-container py-16">
      <h1 className="vv-display-heading">Log in</h1>

      <p className="mt-6 max-w-xl leading-relaxed text-muted">
        Login is not yet available in this public frontend. No demo session will be created.
      </p>

      <Link href="/" className="mt-6 inline-block font-semibold text-primary">
        Return home
      </Link>
    </main>
  );
}
