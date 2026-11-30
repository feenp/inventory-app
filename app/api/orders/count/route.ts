import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const pattern = searchParams.get("pattern") ?? "";

  const rows = await sql`
    SELECT COUNT(*)::int AS count FROM orders WHERE order_number LIKE ${pattern}
  `;
  return NextResponse.json({ count: rows[0].count ?? 0 });
}
