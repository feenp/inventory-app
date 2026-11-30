import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET() {
  await connection();
  const products = await sql`
    SELECT id, name, standard_price, low_stock_threshold, sort_order
    FROM products
    WHERE deleted_at IS NULL
    ORDER BY sort_order NULLS LAST, name
  `;
  return NextResponse.json({ products });
}

export async function POST(request: Request) {
  await connection();
  const { name, standard_price } = await request.json();
  if (!name?.trim()) return NextResponse.json({ error: "Name required" }, { status: 400 });

  const rows = await sql`
    INSERT INTO products (name, standard_price)
    VALUES (${name.trim()}, ${standard_price ?? null})
    RETURNING id
  `;
  const { id } = rows[0];

  await sql`
    INSERT INTO change_history (user_id, user_email, action, entity_type, entity_id, entity_label, after_data)
    VALUES (null, null, 'create', 'product', ${id}, ${name.trim()},
            ${JSON.stringify({ name: name.trim(), standard_price: standard_price ?? null })})
  `;

  return NextResponse.json({ id });
}
