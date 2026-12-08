import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

export function AdminAccessDenied() {
  return (
    <section className="admin-panel mx-auto max-w-xl p-10 text-center">
      <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
        <ShieldAlert size={28} />
      </div>

      <h1 className="text-xl font-bold text-heading">Access restricted</h1>

      <p className="mt-3 text-sm text-muted">
        Your account does not have the required permissions to access this administration feature.
      </p>

      <Link href="/" className="admin-secondary-button mt-6 inline-flex">
        Return to overview
      </Link>
    </section>
  );
}
