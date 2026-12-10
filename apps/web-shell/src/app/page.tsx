import { PublicHome } from '@/components/marketing/public-home';
import { mockCatalogProvider } from '@/lib/public/mock-catalog';

export default function HomePage() {
  return <PublicHome catalog={mockCatalogProvider.getCatalog()} />;
}
