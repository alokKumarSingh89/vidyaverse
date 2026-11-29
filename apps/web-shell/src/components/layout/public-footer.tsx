import { GraduationCap } from 'lucide-react';
import Link from 'next/link';

export function PublicFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between lg:px-10">
        <div>
          <Link href="/" className="inline-flex items-center gap-2 font-bold text-heading">
            <GraduationCap size={23} className="text-primary" />
            VidyaVerse
          </Link>

          <p className="mt-2 text-sm text-muted">Learn. Visualize. Practise. Master.</p>
        </div>

        <p className="text-xs text-muted">VidyaVerse — Learn by Experience</p>
      </div>
    </footer>
  );
}
