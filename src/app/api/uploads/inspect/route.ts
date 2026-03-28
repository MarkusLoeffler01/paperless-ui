import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/session";

export const runtime = "nodejs";
const execFileAsync = promisify(execFile);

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

  const tempDir = await mkdtemp(join(tmpdir(), "paperless-inspect-"));
  const tempPath = join(tempDir, file.name);

  try {
    await writeFile(tempPath, new Uint8Array(await file.arrayBuffer()));

    const { stdout } = await execFileAsync(process.execPath, [
      join(process.cwd(), "scripts", "inspect-upload.mjs"),
      tempPath,
      file.name,
      file.type || "application/octet-stream"
    ]);
    const inspection = JSON.parse(stdout);

    return NextResponse.json({ inspection });
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}
