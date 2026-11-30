import { connection } from "next/server";
import { sql } from "@/lib/db";
import { notFound } from "next/navigation";
import NewOrderForm from "../../new/NewOrderForm";

export default async function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  const [orders, customers, paymentChannels, lotRemainingRows] = await Promise.all([
    sql`
      SELECT o.id, o.order_number, o.order_date, o.customer_id, o.is_paid,
             o.payment_channel_id, o.bill_company, o.bill_cash, o.note
      FROM orders o
      WHERE o.id = ${id} AND o.deleted_at IS NULL
    `,
    sql`SELECT id, name FROM customers WHERE deleted_at IS NULL ORDER BY name`,
    sql`SELECT id, name FROM payment_channels WHERE deleted_at IS NULL ORDER BY name`,
    sql`SELECT lot_id, remaining_boxes FROM lot_remaining WHERE deleted_at IS NULL`,
  ]);

  if (!orders.length) notFound();
  const o = orders[0];

  const lines = await sql`
    SELECT ol.id, ol.lot_id, ol.quantity, ol.unit_price, ol.is_price_adjusted,
           l.lot_number,
           p.name AS product_name,
           p.standard_price
    FROM order_lines ol
    JOIN lots l ON l.id = ol.lot_id
    JOIN products p ON p.id = l.product_id
    WHERE ol.order_id = ${id}
  `;

  const lotRemainingMap: Record<string, number> = {};
  for (const l of lotRemainingRows) lotRemainingMap[l.lot_id as string] = Number(l.remaining_boxes);

  const editLines = lines.map(l => ({
    lot_id: l.lot_id as string,
    lot_number: l.lot_number as string,
    quantity: Number(l.quantity),
    unit_price: Number(l.unit_price),
    is_price_adjusted: l.is_price_adjusted as boolean,
    product_name: l.product_name as string,
    standard_price: l.standard_price != null ? Number(l.standard_price) : null,
    remaining_boxes: lotRemainingMap[l.lot_id as string] ?? 0,
  }));

  return (
    <NewOrderForm
      customers={customers as { id: string; name: string }[]}
      paymentChannels={paymentChannels as { id: string; name: string }[]}
      editOrder={{
        id: o.id as string,
        order_number: o.order_number as string,
        order_date: o.order_date as string,
        customer_id: o.customer_id as string,
        is_paid: o.is_paid as boolean,
        payment_channel_id: o.payment_channel_id as string | null,
        bill_company: o.bill_company as boolean,
        bill_cash: o.bill_cash as boolean,
        note: o.note as string | null,
        lines: editLines,
      }}
    />
  );
}
