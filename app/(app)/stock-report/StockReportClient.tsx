"use client";
import { useState, useEffect, useCallback } from "react";
import { formatDateTH } from "@/lib/utils";
import { exportAsTableImage, type TableExportCol } from "@/lib/exportImage";

interface ProductRow {
  product_id: string;
  name: string;
  total_remaining: number;
  low_stock_threshold: number | null;
  opening: number;
  receivedToday: number;
  soldToday: number;
}

function getBangkokToday(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function getBangkokMin7Days(): string {
  const d = new Date(Date.now() + 7 * 60 * 60 * 1000);
  d.setDate(d.getDate() - 6);
  return d.toISOString().slice(0, 10);
}

export default function StockReportClient() {
  const bangkokToday = getBangkokToday();
  const [selectedDate, setSelectedDate] = useState(bangkokToday);
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async (date: string) => {
    setLoading(true);
    const res = await fetch(`/api/stock-report?date=${date}`);
    const { rows: data } = await res.json();
    setRows(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(selectedDate); }, [fetchData, selectedDate]);

  async function handleExport() {
    const d = new Date(selectedDate + "T00:00:00+07:00");
    const beYear = d.getFullYear() + 543;
    const dateLabel = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${beYear}`;

    const cols: TableExportCol[] = [
      { key: "name",      label: "ชื่อสินค้า",   align: "left" },
      { key: "opening",   label: "สต็อคตั้งต้น", align: "right" },
      { key: "received",  label: "รับเข้า",       align: "right" },
      { key: "sold",      label: "ขายออก",        align: "right" },
      { key: "remaining", label: "คงเหลือ",       align: "right" },
    ];

    const exportRows = rows.map(p => ({
      name:      p.name,
      opening:   p.opening > 0 ? p.opening.toLocaleString() : "",
      received:  p.receivedToday > 0 ? p.receivedToday.toLocaleString() : "",
      sold:      p.soldToday > 0 ? p.soldToday.toLocaleString() : "",
      remaining: p.total_remaining.toLocaleString(),
    }));

    await exportAsTableImage({
      title:        `วันที่ ${dateLabel}`,
      columns:      cols,
      rows:         exportRows,
      footer: {
        name:      "รวมทั้งหมด",
        opening:   totalOpening > 0 ? totalOpening.toLocaleString() : "",
        received:  totalReceived > 0 ? totalReceived.toLocaleString() : "",
        sold:      totalSold > 0 ? totalSold.toLocaleString() : "",
        remaining: totalRemaining.toLocaleString(),
      },
      summaryLines: totalSold > 0 ? [`ขายได้ ${totalSold.toLocaleString()} กล่อง`] : [],
      filename:     `รายงานสต็อค_${selectedDate}.png`,
    });
  }

  const totalRemaining = rows.reduce((s, p) => s + p.total_remaining, 0);
  const totalReceived  = rows.reduce((s, p) => s + p.receivedToday, 0);
  const totalSold      = rows.reduce((s, p) => s + p.soldToday, 0);
  const totalOpening   = rows.reduce((s, p) => s + p.opening, 0);
  const isToday        = selectedDate === getBangkokToday();
  const maxDate        = getBangkokToday();
  const minDate        = getBangkokMin7Days();

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">รายงานสต็อค{isToday ? "วันนี้" : ""}</h1>
        <div className="flex items-center gap-2">
          <input type="date" value={selectedDate} min={minDate} max={maxDate} onChange={e => setSelectedDate(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-400" />
          <button onClick={handleExport} data-export-hidden="true"
            className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold rounded-lg transition-colors">
            ดาวน์โหลด
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-10 text-center text-gray-400 font-medium">กำลังโหลด...</div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <div>
              <div className="text-base font-bold text-gray-900">รายงานสต็อค{isToday ? "วันนี้" : ""}</div>
              <div className="text-sm text-gray-500">{formatDateTH(selectedDate)}</div>
            </div>
            <div className="flex gap-4 text-sm">
              <div className="text-center">
                <div className="text-xs text-gray-400 font-medium">รับเข้า</div>
                <div className="font-bold text-green-600 text-base">+{totalReceived.toLocaleString()}</div>
              </div>
              <div className="text-center">
                <div className="text-xs text-gray-400 font-medium">ขายออก</div>
                <div className="font-bold text-red-500 text-base">{totalSold.toLocaleString()}</div>
              </div>
              <div className="text-center">
                <div className="text-xs text-gray-400 font-medium">คงเหลือรวม</div>
                <div className="font-bold text-gray-900 text-base">{totalRemaining.toLocaleString()}</div>
              </div>
            </div>
          </div>

          <table className="w-full">
            <thead className="bg-gray-100">
              <tr>
                <th className="text-left px-4 py-2.5 text-sm font-bold text-gray-700">สินค้า</th>
                <th className="text-right px-3 py-2.5 text-sm font-bold text-gray-700">สต็อคตั้งต้น</th>
                <th className="text-right px-3 py-2.5 text-sm font-bold text-green-700">รับเข้า{isToday ? "วันนี้" : "วันนั้น"}</th>
                <th className="text-right px-3 py-2.5 text-sm font-bold text-red-600">ขายออก{isToday ? "วันนี้" : "วันนั้น"}</th>
                <th className="text-right px-4 py-2.5 text-sm font-bold text-gray-700">คงเหลือ</th>
                <th className="text-center px-3 py-2.5 text-sm font-bold text-gray-700">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p, i) => {
                const isEmpty = p.total_remaining <= 0;
                const isLow = !isEmpty && p.low_stock_threshold != null && p.total_remaining <= p.low_stock_threshold;
                return (
                  <tr key={p.product_id} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                    <td className="px-4 py-2 text-base font-semibold text-gray-900">{p.name}</td>
                    <td className="px-3 py-2 text-right text-base font-medium text-gray-600">{p.opening.toLocaleString()}</td>
                    <td className="px-3 py-2 text-right text-base font-semibold text-green-700">
                      {p.receivedToday > 0 ? `+${p.receivedToday.toLocaleString()}` : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-3 py-2 text-right text-base font-semibold text-red-600">
                      {p.soldToday > 0 ? p.soldToday.toLocaleString() : <span className="text-gray-300">—</span>}
                    </td>
                    <td className={`px-4 py-2 text-right text-base font-bold ${isEmpty ? "text-red-600" : isLow ? "text-orange-600" : "text-gray-900"}`}>
                      {p.total_remaining.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {isEmpty ? (
                        <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-semibold">หมดแล้ว</span>
                      ) : isLow ? (
                        <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full font-semibold">ใกล้หมด</span>
                      ) : (
                        <span className="text-xs text-gray-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-gray-100 border-t-2 border-gray-200">
              <tr>
                <td className="px-4 py-2 text-sm font-bold text-gray-700">รวมทั้งหมด</td>
                <td className="px-3 py-2 text-right text-sm font-bold text-gray-700">{totalOpening.toLocaleString()}</td>
                <td className="px-3 py-2 text-right text-sm font-bold text-green-700">{totalReceived > 0 ? `+${totalReceived.toLocaleString()}` : "—"}</td>
                <td className="px-3 py-2 text-right text-sm font-bold text-red-600">{totalSold > 0 ? totalSold.toLocaleString() : "—"}</td>
                <td className="px-4 py-2 text-right text-sm font-bold text-gray-900">{totalRemaining.toLocaleString()}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
