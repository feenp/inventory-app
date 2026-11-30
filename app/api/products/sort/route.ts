import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function PUT(request: Request) {
  await connection();
  const { items } = await request.json() as { items: { id: string; sort_order: number }[] };

  await Promise.all(
    items.map(({ id, sort_order }) =>
      sql`UPDATE products SET sort_order = ${sort_order} WHERE id = ${id}`
    )
  );

  return NextResponse.json({ ok: true });
}
