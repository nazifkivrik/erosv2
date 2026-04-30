import { SubscriptionDetailView } from '@/features/subscriptions/components/subscription-detail-view'

export default async function SubscriptionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<JSX.Element> {
  const { id } = await params
  return <SubscriptionDetailView subscriptionId={Number(id)} />
}
