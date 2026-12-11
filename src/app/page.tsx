import { EmployeeClaimView } from "@/components/EmployeeClaimView";
import { getDashboardStats, listItems } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const items = listItems();
  const stats = getDashboardStats();
  return <EmployeeClaimView initialItems={items} initialStats={stats} />;
}
