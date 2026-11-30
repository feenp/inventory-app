import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET() {
  await connection();
  const customers = await sql`
    SELECT id, name, created_at FROM customers
    WHERE deleted_at IS NULL ORDER BY name
  `;

  const unpaidOrders = await sql`
    SELECT o.customer_id, ol.quantity, ol.unit_price
    FROM orders o
    JOIN order_lines ol ON ol.order_id = o.id
    WHERE o.is_paid = false AND o.deleted_at IS NULL
  `;

  const balances: Record<string, number> = {};
  for (const row of unpaidOrders) {
    const cid = row.customer_id as string;
    balances[cid] = (balances[cid] ?? 0) + Number(row.quantity) * Number(row.unit_price);
  }

  return NextResponse.json({ customers, balances });
}

export async function POST(request: Request) {
  await connection();
  const { name } = await request.json();
  if (!name?.trim()) return NextResponse.json({ error: "Name required" }, { status: 400 });

  const rows = await sql`
    INSERT INTO customers (name) VALUES (${name.trim()}) RETURNING id, name
  `;
  const customer = rows[0];

  await sql`
    INSERT INTO change_history (user_id, user_email, action, entity_type, entity_id, entity_label, after_data)
    VALUES (null, null, 'create', 'customer', ${customer.id}, ${name.trim()}, ${JSON.stringify({ name: name.trim() })})
  `;

  return NextResponse.json(customer);
}
