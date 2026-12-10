import type { PublicCatalog } from '@/lib/public/catalog';
import type { Locale } from '@/lib/i18n/public-messages';
import { EducationLevels } from './education-levels';
import { SubjectDiscovery } from './subject-discovery';

export function CatalogSection({
  catalog,
  locale,
}: Readonly<{ catalog: PublicCatalog; locale: Locale }>) {
  return (
    <section
      id="learning-catalog"
      className="vv-marketing-container vv-marketing-section vv-catalog-section scroll-mt-28"
    >
      <EducationLevels levels={catalog.levels} locale={locale} />
      <SubjectDiscovery subjects={catalog.subjects} locale={locale} />
    </section>
  );
}
