export const instant = false;
import { Suspense } from "react";
import StockReportClient from "./StockReportClient";

export default function StockReportPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-400">กำลังโหลด...</div>}>
      <StockReportClient />
    </Suspense>
  );
}
