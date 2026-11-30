export const instant = false;
import { Suspense } from "react";
import CustomersPageClient from "./CustomersPageClient";

export default function CustomersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-400">กำลังโหลด...</div>}>
      <CustomersPageClient />
    </Suspense>
  );
}
