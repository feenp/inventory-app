export const instant = false;
import { Suspense } from "react";
import ReceivePageClient from "./ReceivePageClient";

export default function ReceivePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-400">กำลังโหลด...</div>}>
      <ReceivePageClient />
    </Suspense>
  );
}
