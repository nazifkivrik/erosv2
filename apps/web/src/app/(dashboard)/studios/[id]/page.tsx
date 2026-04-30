import { StudioDetailView } from '@/features/studios/components/studio-detail-view'

export default async function StudioDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<JSX.Element> {
  const { id } = await params
  return <StudioDetailView studioId={Number(id)} />
}