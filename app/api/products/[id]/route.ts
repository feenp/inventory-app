import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const body = await request.json();

  const existing = await sql`
    SELECT name, standard_price, low_stock_threshold FROM products WHERE id = ${id} AND deleted_at IS NULL
  `;
  if (!existing.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const prev = existing[0];

  if (body.sort_order !== undefined) {
    await sql`UPDATE products SET sort_order = ${body.sort_order} WHERE id = ${id}`;
  } else {
    const price = body.standard_price !== undefined ? body.standard_price : prev.standard_price;
    const threshold = body.low_stock_threshold !== undefined ? body.low_stock_threshold : prev.low_stock_threshold;
    await sql`
      UPDATE products SET standard_price = ${price ?? null}, low_stock_threshold = ${threshold ?? null}
      WHERE id = ${id}
    `;
    await sql`
      INSERT INTO change_history (user_id, user_email, action, entity_type, entity_id, entity_label, before_data, after_data)
      VALUES (null, null, 'edit', 'product', ${id}, ${prev.name as string},
              ${JSON.stringify({ standard_price: prev.standard_price, low_stock_threshold: prev.low_stock_threshold })},
              ${JSON.stringify({ standard_price: price, low_stock_threshold: threshold })})
    `;
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  const existing = await sql`SELECT name, standard_price FROM products WHERE id = ${id} AND deleted_at IS NULL`;
  if (!existing.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { name, standard_price } = existing[0];

  await sql`UPDATE products SET deleted_at = now() WHERE id = ${id}`;

  await sql`
    INSERT INTO change_history (user_id, user_email, action, entity_type, entity_id, entity_label, before_data)
    VALUES (null, null, 'delete', 'product', ${id}, ${name as string},
            ${JSON.stringify({ name, standard_price })})
  `;

  return NextResponse.json({ ok: true });
}
