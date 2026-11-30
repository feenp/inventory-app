import { connection } from "next/server";
import { sql } from "@/lib/db";
import { notFound } from "next/navigation";
import OrderDetail from "./OrderDetail";

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  const [orders, paymentChannels, customers] = await Promise.all([
    sql`
      SELECT o.*,
        c.id AS customer_id, c.name AS customer_name,
        pc.name AS payment_channel_name
      FROM orders o
      JOIN customers c ON c.id = o.customer_id
      LEFT JOIN payment_channels pc ON pc.id = o.payment_channel_id
      WHERE o.id = ${id} AND o.deleted_at IS NULL
    `,
    sql`SELECT id, name FROM payment_channels WHERE deleted_at IS NULL ORDER BY name`,
    sql`SELECT id, name FROM customers WHERE deleted_at IS NULL ORDER BY name`,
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

  const order = {
    id: o.id as string,
    order_number: o.order_number as string,
    order_date: o.order_date as string,
    is_paid: o.is_paid as boolean,
    payment_channel_id: o.payment_channel_id as string | null,
    bill_company: o.bill_company as boolean,
    bill_cash: o.bill_cash as boolean,
    note: o.note as string | null,
    customer: { id: o.customer_id as string, name: o.customer_name as string },
    payment_channel: o.payment_channel_name ? { name: o.payment_channel_name as string } : null,
    order_lines: lines.map(l => ({
      id: l.id as string,
      lot_id: l.lot_id as string,
      quantity: Number(l.quantity),
      unit_price: Number(l.unit_price),
      is_price_adjusted: l.is_price_adjusted as boolean,
      lot: {
        lot_number: l.lot_number as string,
        product: { name: l.product_name as string, standard_price: l.standard_price != null ? Number(l.standard_price) : null },
      },
    })),
  };

  return (
    <OrderDetail
      order={order}
      paymentChannels={paymentChannels as { id: string; name: string }[]}
      customers={customers as { id: string; name: string }[]}
    />
  );
}
