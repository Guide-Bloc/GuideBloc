"use client";

import DashboardLayout from "@/components/layout/DashboardLayout";
import SmartAccountWalletPanel from "@/components/wallet/SmartAccountWalletPanel";

export default function GuideWalletPage() {
  return (
    <DashboardLayout role="guide">
      <SmartAccountWalletPanel roleLabel="Tour Guide" />
    </DashboardLayout>
  );
}
