import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { inspectUpload } from "../src/lib/document-analysis.ts";

const [filePath, fileNameArg, mimeTypeArg] = process.argv.slice(2);

if (!filePath) {
  process.stderr.write("Dateipfad fehlt.\n");
  process.exit(1);
}

const buffer = await readFile(filePath);
const fileName = fileNameArg || basename(filePath);
const mimeType = mimeTypeArg || "application/octet-stream";
const file = new File([buffer], fileName, { type: mimeType });
const inspection = await inspectUpload(file);

process.stdout.write(JSON.stringify(inspection));
