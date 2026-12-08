import Link from 'next/link';

import { ShieldAlert } from 'lucide-react';

export function AccessDenied() {
  return (
    <section className="admin-panel mx-auto max-w-xl py-12 text-center">
      <div className="mx-auto mb-5 flex size-16 items-center justify-center rounded-2xl bg-red-50 text-red-600">
        <ShieldAlert size={30} />
      </div>

      <h1 className="text-xl font-bold text-heading">Access restricted</h1>

      <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted">
        Your account does not have permission to access this resource. Contact your platform
        administrator if you require additional access.
      </p>

      <Link href="/" className="admin-secondary-button mt-6 inline-flex">
        Return to overview
      </Link>
    </section>
  );
}
