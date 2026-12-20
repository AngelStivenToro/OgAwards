"use client";

import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { AdminGate } from "@/components/admin/admin-gate";
import { GalaHeader } from "@/components/gala-header";
import { DEFAULT_ROOM_CODE } from "@/lib/awards-data";

export default function AdminPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader compact />
      <main className="flex flex-1 flex-col">
        <AdminGate>{(email) => <AdminDashboard room={DEFAULT_ROOM_CODE} email={email} />}</AdminGate>
      </main>
    </div>
  );
}
