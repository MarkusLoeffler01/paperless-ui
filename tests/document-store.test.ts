import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  createDocument,
  listDocuments,
  sanitizeFileName,
  updateDocument
} from "@/lib/document-store";

const dataDir = join(process.cwd(), "data");
const publicUploadsDir = join(process.cwd(), "public", "uploads");
const documentsFile = join(dataDir, "documents.json");
const metadataFile = join(dataDir, "document-metadata.json");

async function ensureTestDirs() {
  await mkdir(dataDir, { recursive: true });
  await mkdir(publicUploadsDir, { recursive: true });
}

async function readFixture(path: string, fallback: string) {
  try {
    return await readFile(path, "utf8");
  } catch {
    return fallback;
  }
}

test.beforeEach(async (context) => {
  await ensureTestDirs();

  const originalDocuments = await readFixture(documentsFile, "[]");
  const originalMetadata = await readFixture(metadataFile, "{}");
  const originalUploadFiles = new Set(await readdir(publicUploadsDir));

  context.after(async () => {
    await writeFile(documentsFile, originalDocuments, "utf8");
    await writeFile(metadataFile, originalMetadata, "utf8");

    const currentUploadFiles = await readdir(publicUploadsDir);
    await Promise.all(
      currentUploadFiles
        .filter((fileName) => !originalUploadFiles.has(fileName))
        .map((fileName) => unlink(join(publicUploadsDir, fileName)))
    );
  });

  await writeFile(documentsFile, "[]", "utf8");
  await writeFile(metadataFile, "{}", "utf8");
});

function buildFile(name: string, content: string, type = "text/plain") {
  return new File([content], name, { type });
}

test("listDocuments returns only local documents for the current user", async () => {
  await createDocument({
    title: "Rechnung Anna",
    category: "rechnung",
    issuer: "Stadtwerke",
    amount: 19.99,
    owner: "anna",
    taxYear: "2026",
    documentDate: "2026-03-27",
    notes: "Nur fuer Anna",
    file: buildFile("anna.txt", "anna"),
    uploadedBy: "anna@example.com"
  });

  await createDocument({
    title: "Vertrag Ben",
    category: "vertrag",
    issuer: "Versicherung",
    amount: null,
    owner: "ben",
    taxYear: "2026",
    documentDate: "2026-03-27",
    notes: "Nur fuer Ben",
    file: buildFile("ben.txt", "ben"),
    uploadedBy: "ben@example.com"
  });

  const annaDocuments = await listDocuments({ email: "anna@example.com" });
  const benDocuments = await listDocuments({ email: "ben@example.com" });

  assert.equal(annaDocuments.documents.length, 1);
  assert.equal(annaDocuments.documents[0]?.title, "Rechnung Anna");
  assert.equal(annaDocuments.documents[0]?.uploadedBy, "anna@example.com");

  assert.equal(benDocuments.documents.length, 1);
  assert.equal(benDocuments.documents[0]?.title, "Vertrag Ben");
  assert.equal(benDocuments.documents[0]?.uploadedBy, "ben@example.com");
});

test("updateDocument cannot modify another users local document", async () => {
  const created = await createDocument({
    title: "Steuerbescheid",
    category: "steuer",
    issuer: "Finanzamt",
    amount: null,
    owner: "anna",
    taxYear: "2025",
    documentDate: "2026-03-27",
    notes: "Original",
    file: buildFile("steuer.pdf", "steuer", "application/pdf"),
    uploadedBy: "anna@example.com"
  });

  const denied = await updateDocument(
    created.document.id,
    { email: "ben@example.com" },
    { notes: "Manipuliert" }
  );

  assert.equal(denied, null);

  const annaDocuments = await listDocuments({ email: "anna@example.com" });
  assert.equal(annaDocuments.documents[0]?.notes, "Original");
});

test("createDocument preserves submitted metadata in local mode", async () => {
  const created = await createDocument({
    title: "Arzt Rechnung",
    category: "gesundheit",
    issuer: "Praxis Dr. Test",
    amount: 42.5,
    owner: "anna",
    taxYear: "2024",
    documentDate: "2024-11-03",
    notes: "Rueckerstattung pruefen",
    file: buildFile("Arzt Rechnung 2024.png", "scan-content", "image/png"),
    uploadedBy: "anna@example.com"
  });

  assert.equal(created.document.title, "Arzt Rechnung");
  assert.equal(created.document.category, "gesundheit");
  assert.equal(created.document.issuer, "Praxis Dr. Test");
  assert.equal(created.document.amount, 42.5);
  assert.equal(created.document.owner, "anna");
  assert.equal(created.document.taxYear, "2024");
  assert.equal(created.document.documentDate, "2024-11-03");
  assert.equal(created.document.notes, "Rueckerstattung pruefen");
  assert.equal(created.document.mimeType, "image/png");
  assert.match(created.document.fileName, /^[0-9]+-[0-9a-f-]+-arzt-rechnung-2024\.png$/);
});

test("sanitizeFileName normalizes unsupported characters", () => {
  assert.equal(sanitizeFileName("Rechnung März 2026.pdf"), "rechnung-m-rz-2026.pdf");
});
