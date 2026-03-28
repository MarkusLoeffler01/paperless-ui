import test from "node:test";
import assert from "node:assert/strict";
import { analyzeDocumentText } from "@/lib/document-analysis";

test("analyzeDocumentText extracts german invoice hints", () => {
  const inspection = analyzeDocumentText(
    [
      "Praxis Dr. Beispiel",
      "Rechnung",
      "Datum 14.02.2026",
      "Gesamtbetrag 123,45 EUR"
    ].join("\n"),
    "scan.png"
  );

  assert.equal(inspection.suggestions.category, "rechnung");
  assert.equal(inspection.suggestions.issuer, "Praxis Dr. Beispiel");
  assert.equal(inspection.suggestions.documentDate, "2026-02-14");
  assert.equal(inspection.suggestions.taxYear, "2026");
  assert.equal(inspection.suggestions.amount, 123.45);
  assert.equal(inspection.suggestions.title, "Praxis Dr. Beispiel");
});

test("analyzeDocumentText detects tax documents and falls back to filename when needed", () => {
  const inspection = analyzeDocumentText("Finanzamt Musterstadt", "steuerbescheid-2025.jpg");

  assert.equal(inspection.suggestions.category, "steuer");
  assert.equal(inspection.suggestions.issuer, "Finanzamt Musterstadt");
  assert.equal(inspection.suggestions.title, "Finanzamt Musterstadt");
});
