import { NextResponse } from "next/server";
import { createDocument } from "@/lib/document-store";
import { getServerSession } from "@/lib/session";
import type { DocumentCategory } from "@/types/documents";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getServerSession();

  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Datei fehlt." }, { status: 400 });
  }

  const category = (formData.get("category") as DocumentCategory | null) ?? "sonstiges";
  const title = (formData.get("title") as string | null)?.trim() || file.name;
  const issuer = (formData.get("issuer") as string | null)?.trim() || "";
  const owner = (formData.get("owner") as string | null)?.trim() || "gemeinsam";
  const taxYear = (formData.get("taxYear") as string | null)?.trim() || "";
  const documentDate =
    (formData.get("documentDate") as string | null)?.trim() ||
    new Date().toISOString().slice(0, 10);
  const notes = (formData.get("notes") as string | null)?.trim() || "";
  const amountInput = (formData.get("amount") as string | null)?.trim() || "";
  const amount = amountInput ? Number(amountInput.replace(",", ".")) : null;
  const result = await createDocument({
    title,
    category,
    issuer,
    amount: Number.isFinite(amount) ? amount : null,
    owner,
    taxYear,
    documentDate,
    notes,
    file,
    uploadedBy: session.user.email
  });

  return NextResponse.json(result);
}
