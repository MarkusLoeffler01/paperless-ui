import { NextResponse } from "next/server";
import { downloadPaperlessDocument } from "@/lib/document-store";
import { getServerSession } from "@/lib/session";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();

  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const { id } = await params;
  const backendId = Number(id);

  if (Number.isNaN(backendId)) {
    return NextResponse.json({ error: "Ungueltige Dokument-ID." }, { status: 400 });
  }

  const file = await downloadPaperlessDocument(backendId);

  return new NextResponse(file.arrayBuffer, {
    headers: {
      "Content-Type": file.contentType,
      ...(file.contentDisposition
        ? { "Content-Disposition": file.contentDisposition }
        : {})
    }
  });
}
