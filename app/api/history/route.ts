import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const entityType = searchParams.get("entity_type");
  const action = searchParams.get("action");
  const dateFrom = searchParams.get("date_from");
  const dateTo = searchParams.get("date_to");
  const limit = parseInt(searchParams.get("limit") ?? "200");

  const history = await sql`
    SELECT id, user_id, user_email, action, entity_type, entity_id, entity_label,
           before_data, after_data, extra, created_at
    FROM change_history
    WHERE (${entityType}::text IS NULL OR entity_type = ${entityType})
      AND (${action}::text IS NULL OR action = ${action})
      AND (${dateFrom}::text IS NULL OR created_at >= ${dateFrom}::timestamptz)
      AND (${dateTo}::text IS NULL OR created_at <= (${dateTo}::date + interval '1 day - 1 second')::timestamptz)
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;

  return NextResponse.json({ history });
}
