export const instant = false;
import { Suspense } from "react";
import PricesPageClient from "./PricesPageClient";

export default function PricesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-400">กำลังโหลด...</div>}>
      <PricesPageClient />
    </Suspense>
  );
}
