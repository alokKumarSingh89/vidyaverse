import { CurriculumContentAuthoringPage } from '@/components/curriculum-content-authoring-page';

interface Props {
  readonly params: Promise<{
    curriculumId: string;
    versionId: string;
    conceptId: string;
  }>;
}

export default async function NewContentPage({
  params,
}: Props) {
  const context = await params;

  return (
    <CurriculumContentAuthoringPage
      kind="objective"
      {...context}
    />
  );
}
