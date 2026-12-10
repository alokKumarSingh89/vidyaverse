import Link from 'next/link';

export default function Page() {
  return (
    <main className="vv-marketing-container py-16">
      <h1 className="vv-display-heading">Terms</h1>

      <p className="mt-6 max-w-xl leading-relaxed text-muted">
        Terms of use are pending approval. This page is not a published legal agreement.
      </p>

      <Link href="/" className="mt-6 inline-block font-semibold text-primary">
        Return home
      </Link>
    </main>
  );
}
