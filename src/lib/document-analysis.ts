import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { createWorker } from "tesseract.js";
import type { DocumentCategory, UploadInspection, UploadPayload } from "@/types/documents";

const require = createRequire(import.meta.url);
const deuData = require("@tesseract.js-data/deu") as {
  code: string;
  gzip: boolean;
  langPath: string;
};
const tesseractCacheDir = join(process.cwd(), ".cache", "tesseract");
const workerPath = require.resolve("tesseract.js/src/worker-script/node/index.js");
const corePath = require.resolve("tesseract.js-core/tesseract-core.wasm.js");

const categoryKeywords: Array<{ category: DocumentCategory; patterns: RegExp[] }> = [
  {
    category: "steuer",
    patterns: [/finanzamt/i, /steuer/i, /elster/i, /einkommensteuer/i, /ust/i]
  },
  {
    category: "rechnung",
    patterns: [/rechnung/i, /invoice/i, /zahlbar/i, /gesamtbetrag/i]
  },
  {
    category: "bescheid",
    patterns: [/bescheid/i, /bewilligung/i, /entscheidung/i]
  },
  {
    category: "vertrag",
    patterns: [/vertrag/i, /kuendigung/i, /laufzeit/i, /bedingungen/i]
  },
  {
    category: "gesundheit",
    patterns: [/arzt/i, /praxis/i, /apotheke/i, /krankenhaus/i, /gesund/i]
  }
];

function normalizeText(text: string) {
  return text
    .replace(/\r/g, "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function getUsefulLines(text: string) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length >= 3);
}

function parseGermanAmount(raw: string) {
  const normalized = raw.replace(/\s/g, "").replace(/\.(?=\d{3}(?:[.,]|$))/g, "").replace(",", ".");
  const value = Number(normalized);

  return Number.isFinite(value) ? value : null;
}

function extractAmount(text: string) {
  const patterns = [
    /(?:gesamtbetrag|gesamt|summe|betrag|zu zahlen|zahlbetrag|brutto)[^0-9]{0,20}(\d{1,3}(?:\.\d{3})*,\d{2})/i,
    /(\d{1,3}(?:\.\d{3})*,\d{2})\s?(?:eur|€)/i,
    /(?:eur|€)\s?(\d{1,3}(?:\.\d{3})*,\d{2})/i
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);

    if (match?.[1]) {
      return parseGermanAmount(match[1]);
    }
  }

  return null;
}

function formatDate(year: string, month: string, day: string) {
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function extractDocumentDate(text: string) {
  const europeanDate = text.match(/\b(\d{1,2})[.\-/](\d{1,2})[.\-/](20\d{2})\b/);

  if (europeanDate) {
    return formatDate(europeanDate[3], europeanDate[2], europeanDate[1]);
  }

  const isoDate = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);

  if (isoDate) {
    return formatDate(isoDate[1], isoDate[2], isoDate[3]);
  }

  return "";
}

function detectCategory(text: string): DocumentCategory {
  for (const entry of categoryKeywords) {
    if (entry.patterns.some((pattern) => pattern.test(text))) {
      return entry.category;
    }
  }

  return "sonstiges";
}

function extractTaxYear(text: string, documentDate: string) {
  const explicitTaxYear = text.match(/\b(?:steuerjahr|veranlagungsjahr|jahr)\s*:?\s*(20\d{2})\b/i)?.[1];

  if (explicitTaxYear) {
    return explicitTaxYear;
  }

  return documentDate ? documentDate.slice(0, 4) : "";
}

function isUsefulIssuerLine(line: string) {
  if (line.length < 3 || line.length > 60) {
    return false;
  }

  if (!/[A-Za-z]/.test(line)) {
    return false;
  }

  if (/\b(rechnung|invoice|betrag|summe|datum|kunde|seite|page|gesamt|steuer)\b/i.test(line)) {
    return false;
  }

  const digitCount = line.replace(/\D/g, "").length;
  return digitCount < Math.max(5, Math.floor(line.length / 3));
}

function extractIssuer(text: string) {
  const lines = getUsefulLines(text);
  return lines.find(isUsefulIssuerLine) ?? "";
}

function categoryLabel(category: DocumentCategory) {
  switch (category) {
    case "rechnung":
      return "Rechnung";
    case "steuer":
      return "Steuer";
    case "bescheid":
      return "Bescheid";
    case "vertrag":
      return "Vertrag";
    case "gesundheit":
      return "Gesundheit";
    case "sonstiges":
      return "Dokument";
  }
}

function cleanFileStem(fileName: string) {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTitle(text: string, fileName: string, category: DocumentCategory, issuer: string) {
  const lines = getUsefulLines(text);
  const firstStrongLine = lines.find(
    (line) =>
      line.length >= 5 &&
      line.length <= 80 &&
      !/\b(?:datum|betrag|summe|rechnung nr|kundennummer|seite)\b/i.test(line)
  );

  if (firstStrongLine) {
    return firstStrongLine;
  }

  if (issuer) {
    return `${categoryLabel(category)} ${issuer}`.trim();
  }

  return cleanFileStem(fileName) || categoryLabel(category);
}

function buildSuggestions(text: string, fileName: string): Partial<UploadPayload> {
  const category = detectCategory(text);
  const documentDate = extractDocumentDate(text);
  const issuer = extractIssuer(text);
  const title = extractTitle(text, fileName, category, issuer);
  const amount = extractAmount(text);
  const taxYear = extractTaxYear(text, documentDate);

  return {
    title,
    category,
    issuer,
    amount,
    taxYear,
    documentDate
  };
}

function countFilledFields(suggestions: Partial<UploadPayload>) {
  return Object.values(suggestions).filter((value) => {
    if (typeof value === "number") {
      return true;
    }

    return Boolean(value);
  }).length;
}

export function analyzeDocumentText(text: string, fileName: string): UploadInspection {
  const normalizedText = normalizeText(text);
  const suggestions = buildSuggestions(normalizedText, fileName);
  const filledCount = countFilledFields(suggestions);

  return {
    source: normalizedText ? "ocr" : fileName ? "filename" : "none",
    extractedText: normalizedText,
    confidence: null,
    summary:
      filledCount > 0
        ? `${filledCount} Felder automatisch erkannt.`
        : "Keine belastbaren Vorschlaege erkannt.",
    suggestions
  };
}

async function recognizeImage(file: File) {
  if (!file.type.startsWith("image/")) {
    return { text: "", confidence: null };
  }

  await mkdir(tesseractCacheDir, { recursive: true });
  const worker = await createWorker(deuData.code, 1, {
    cachePath: tesseractCacheDir,
    corePath,
    gzip: deuData.gzip,
    langPath: deuData.langPath,
    workerPath,
    errorHandler: () => undefined
  });

  try {
    const imageBuffer = Buffer.from(await file.arrayBuffer());
    const result = await worker.recognize(imageBuffer);

    return {
      text: result.data.text ?? "",
      confidence: typeof result.data.confidence === "number" ? result.data.confidence : null
    };
  } finally {
    await worker.terminate();
  }
}

export async function inspectUpload(file: File): Promise<UploadInspection> {
  const fileNameText = cleanFileStem(file.name);

  try {
    const recognized = await recognizeImage(file);
    const inspection = analyzeDocumentText(recognized.text || fileNameText, file.name);

    return {
      ...inspection,
      source: recognized.text.trim() ? "ocr" : inspection.source,
      confidence: recognized.confidence,
      summary: recognized.text.trim()
        ? inspection.summary
        : "Kein OCR-Text erkannt, Dateiname als Vorschlag verwendet."
    };
  } catch {
    const inspection = analyzeDocumentText(fileNameText, file.name);

    return {
      ...inspection,
      source: inspection.extractedText ? "filename" : "none",
      summary: inspection.extractedText
        ? "OCR nicht verfuegbar, Vorschlaege aus dem Dateinamen erstellt."
        : "Keine Vorschlaege erkannt."
    };
  }
}
