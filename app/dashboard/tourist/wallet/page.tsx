"use client";

import DashboardLayout from "@/components/layout/DashboardLayout";
import SmartAccountWalletPanel from "@/components/wallet/SmartAccountWalletPanel";

export default function TouristWalletPage() {
  return (
    <DashboardLayout role="tourist">
      <SmartAccountWalletPanel roleLabel="Tourist" />
    </DashboardLayout>
  );
}
