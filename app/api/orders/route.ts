import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const customerId = searchParams.get("customer_id");
  const isPaid = searchParams.get("is_paid");
  const dateFrom = searchParams.get("date_from");
  const dateTo = searchParams.get("date_to");
  const limit = parseInt(searchParams.get("limit") ?? "200");

  const orders = await sql`
    SELECT o.id, o.order_number, o.order_date, o.is_paid, o.bill_company, o.bill_cash,
           c.name AS customer_name, pc.name AS payment_channel_name
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN payment_channels pc ON pc.id = o.payment_channel_id
    WHERE o.deleted_at IS NULL
      AND (${customerId}::text IS NULL OR o.customer_id = ${customerId}::uuid)
      AND (${isPaid}::text IS NULL OR o.is_paid = (${isPaid} = 'true'))
      AND (${dateFrom}::text IS NULL OR o.order_date >= ${dateFrom}::date)
      AND (${dateTo}::text IS NULL OR o.order_date <= ${dateTo}::date)
    ORDER BY o.order_date DESC, o.created_at DESC
    LIMIT ${limit}
  `;

  if (!orders.length) return NextResponse.json({ orders: [] });

  const orderIds = orders.map(o => o.id as string);
  const lines = await sql`
    SELECT ol.order_id, ol.quantity, ol.unit_price,
           l.lot_number, p.name AS product_name
    FROM order_lines ol
    JOIN lots l ON l.id = ol.lot_id
    JOIN products p ON p.id = l.product_id
    WHERE ol.order_id = ANY(${orderIds}::uuid[])
  `;

  const linesByOrder: Record<string, { quantity: number; unit_price: number; lot: { product: { name: string } } | null }[]> = {};
  for (const l of lines) {
    const oid = l.order_id as string;
    if (!linesByOrder[oid]) linesByOrder[oid] = [];
    linesByOrder[oid].push({
      quantity: Number(l.quantity),
      unit_price: Number(l.unit_price),
      lot: { product: { name: l.product_name as string } },
    });
  }

  const result = orders.map(o => ({
    id: o.id,
    order_number: o.order_number,
    order_date: o.order_date,
    is_paid: o.is_paid,
    bill_company: o.bill_company,
    bill_cash: o.bill_cash,
    customer: o.customer_name ? { name: o.customer_name } : null,
    payment_channel: o.payment_channel_name ? { name: o.payment_channel_name } : null,
    order_lines: linesByOrder[o.id as string] ?? [],
  }));

  return NextResponse.json({ orders: result });
}

export async function POST(request: Request) {
  await connection();
  try {
    const body = await request.json();
    const {
      order_number, order_date, customer_id, is_paid,
      payment_channel_id, bill_company, bill_cash, note, lines,
    } = body;

    if (!order_number) return NextResponse.json({ error: "order_number required" }, { status: 400 });
    if (!order_date) return NextResponse.json({ error: "order_date required" }, { status: 400 });
    if (!customer_id) return NextResponse.json({ error: "customer_id required" }, { status: 400 });

    const rows = await sql`
      INSERT INTO orders (order_number, order_date, customer_id, is_paid, payment_channel_id, bill_company, bill_cash, note)
      VALUES (${order_number}, ${order_date}, ${customer_id}, ${is_paid},
              ${payment_channel_id ?? null}, ${bill_company ?? false}, ${bill_cash ?? false}, ${note ?? null})
      RETURNING id
    `;
    const orderId = rows[0].id as string;

    if (lines?.length) {
      await Promise.all(lines.map((l: { lot_id: string; quantity: number; unit_price: number; is_price_adjusted: boolean }) =>
        sql`
          INSERT INTO order_lines (order_id, lot_id, quantity, unit_price, is_price_adjusted)
          VALUES (${orderId}, ${l.lot_id}, ${l.quantity}, ${l.unit_price}, ${l.is_price_adjusted ?? false})
        `
      ));
    }

    await sql`
      INSERT INTO change_history (user_id, user_email, action, entity_type, entity_id, entity_label, after_data)
      VALUES (null, null, 'create', 'order', ${orderId}, ${order_number},
              ${JSON.stringify({ order_number, order_date, customer_id, is_paid, lines })})
    `;

    return NextResponse.json({ id: orderId, order_number });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
