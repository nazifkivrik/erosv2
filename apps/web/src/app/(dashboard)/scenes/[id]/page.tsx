import { SceneDetailView } from '@/features/scenes/components/scene-detail-view'

export default async function SceneDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<JSX.Element> {
  const { id } = await params
  return <SceneDetailView sceneId={Number(id)} />
}