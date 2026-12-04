"use client";

import AppLayout from "@/components/layouts/AppLayout";
import ReportSubscriptionsPanel from "@/components/reports/ReportSubscriptionsPanel";

export default function SubscriptionsPage() {
  return (
    <AppLayout
      title="Rapports & Emails Automatiques"
      subtitle="Configurez la réception automatique par email de vos bilans et alertes de stock"
      backUrl="/dashboard"
    >
      <div className="max-w-5xl mx-auto pb-12">
        <ReportSubscriptionsPanel />
      </div>
    </AppLayout>
  );
}
