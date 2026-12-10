import MarketingDashboard from '../../../../../features/marketing/dashboard';

export default async function MarketingLeadRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MarketingDashboard leadId={id} />;
}
