import { notFound } from 'next/navigation';
import { pages } from '../../lib/i18n';
import { ToolPage } from '../../components/Pages';

export function generateStaticParams() {
  return pages.slice(1).map((section) => ({ section }));
}

export default async function Page({ params }) {
  const { section } = await params;
  if (!pages.slice(1).includes(section)) notFound();
  return <ToolPage section={section} />;
}
