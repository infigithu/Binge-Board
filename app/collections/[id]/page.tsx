import { CollectionDetail } from '@/components/CollectionDetail';

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CollectionDetail id={id} />;
}
