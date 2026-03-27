import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/session";
import { listDocuments } from "@/lib/document-store";

export const runtime = "nodejs";

export async function GET() {
  const session = await getServerSession();

  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const result = await listDocuments({
    email: session.user.email
  });

  return NextResponse.json(result);
}
