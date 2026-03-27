import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/session";
import { updateDocument } from "@/lib/document-store";
import type { DocumentCategory, DocumentStatus } from "@/types/documents";

export const runtime = "nodejs";

function isDocumentCategory(value: unknown): value is DocumentCategory {
  return (
    value === "rechnung" ||
    value === "steuer" ||
    value === "bescheid" ||
    value === "vertrag" ||
    value === "gesundheit" ||
    value === "sonstiges"
  );
}

function isDocumentStatus(value: unknown): value is DocumentStatus {
  return value === "neu" || value === "geprueft" || value === "fuer-export";
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();

  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const { id } = await params;

  const document = await updateDocument(id, {
    email: session.user.email
  }, {
    title: typeof body.title === "string" ? body.title : undefined,
    category: isDocumentCategory(body.category) ? body.category : undefined,
    issuer: typeof body.issuer === "string" ? body.issuer : undefined,
    amount: typeof body.amount === "number" ? body.amount : undefined,
    owner: typeof body.owner === "string" ? body.owner : undefined,
    taxYear: typeof body.taxYear === "string" ? body.taxYear : undefined,
    documentDate: typeof body.documentDate === "string" ? body.documentDate : undefined,
    notes: typeof body.notes === "string" ? body.notes : undefined,
    status: isDocumentStatus(body.status) ? body.status : undefined
  });

  if (!document) {
    return NextResponse.json({ error: "Dokument nicht gefunden." }, { status: 404 });
  }

  return NextResponse.json({ document });
}
