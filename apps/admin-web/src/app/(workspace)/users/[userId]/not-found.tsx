import Link from 'next/link';

import { UserRoundX } from 'lucide-react';

export default function UserNotFound() {
  return (
    <section className="admin-panel mx-auto max-w-xl py-12 text-center">
      <UserRoundX size={40} className="mx-auto mb-5 text-muted" />

      <h1 className="text-xl font-bold text-heading">User not found</h1>

      <p className="mt-3 text-sm text-muted">
        This account does not exist or is not available to you.
      </p>

      <Link href="/" className="admin-secondary-button mt-6 inline-flex">
        Return to overview
      </Link>
    </section>
  );
}
