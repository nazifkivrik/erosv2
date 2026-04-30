import { PerformerDetailView } from '@/features/performers/components/performer-detail-view'

export default async function PerformerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<JSX.Element> {
  const { id } = await params
  return <PerformerDetailView performerId={Number(id)} />
}