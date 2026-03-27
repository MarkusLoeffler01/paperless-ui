import { NextResponse } from "next/server";
import { listDocuments } from "@/lib/document-store";
import { getServerSession } from "@/lib/session";

export const runtime = "nodejs";

function escapeCsvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  const session = await getServerSession();

  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const url = new URL(request.url);
  const year = url.searchParams.get("year") ?? "";
  const result = await listDocuments({
    email: session.user.email
  });
  const filtered = year
    ? result.documents.filter((document) => document.taxYear === year)
    : result.documents;

  const header = [
    "Art des Beleges",
    "Kostenart / Art der Gegenstaende oder sonstigen Leistungen",
    "Name/Unternehmen",
    "Betrag",
    "Datum",
    "Zuordnung",
    "Status",
    "Datei"
  ];

  const rows = filtered.map((document) => [
    document.category,
    document.title,
    document.issuer,
    document.amount === null ? "" : document.amount.toFixed(2).replace(".", ","),
    document.documentDate,
    document.owner,
    document.status,
    document.originalName
  ]);

  const csv = [header, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(";"))
    .join("\r\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="elster-export${year ? `-${year}` : ""}.csv"`
    }
  });
}
