import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/AdminDashboard";
import { getCurrentAdmin } from "@/lib/auth";
import { getDashboardStats, listItems, listRecords } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/login");
  }

  const items = listItems();
  const stats = getDashboardStats();
  const records = listRecords({ limit: 200 });

  return (
    <AdminDashboard
      admin={admin}
      initialItems={items}
      initialStats={stats}
      initialRecords={records}
    />
  );
}
