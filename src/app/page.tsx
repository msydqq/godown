import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/AdminDashboard";
import { getCurrentAdmin } from "@/lib/auth";
import {
  getDashboardStats,
  getRecordSummary,
  listItems,
  listRecords,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/login");
  }

  const items = listItems();
  const stats = getDashboardStats();
  const records = listRecords({ limit: 300 });
  const recordSummary = getRecordSummary();

  return (
    <AdminDashboard
      admin={admin}
      initialItems={items}
      initialStats={stats}
      initialRecords={records}
      initialRecordSummary={recordSummary}
    />
  );
}
