export const instant = false;
import { Suspense } from "react";
import HistoryPageClient from "./HistoryPageClient";

export default function HistoryPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-400">กำลังโหลด...</div>}>
      <HistoryPageClient />
    </Suspense>
  );
}
