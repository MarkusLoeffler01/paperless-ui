import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  DocumentCategory,
  DocumentRecord,
  DocumentRepositoryStatus,
  UploadPayload
} from "@/types/documents";

const dataDir = join(process.cwd(), "data");
const publicDir = join(process.cwd(), "public");
const uploadDir = join(publicDir, "uploads");
const documentsFile = join(dataDir, "documents.json");
const metadataFile = join(dataDir, "document-metadata.json");

type DocumentOverlay = Partial<
  Pick<
    DocumentRecord,
    "title" | "category" | "issuer" | "amount" | "owner" | "taxYear" | "documentDate" | "notes" | "status"
  >
>;

type PaperlessDocument = {
  id: number;
  title?: string | null;
  correspondent?: number | null;
  correspondent_name?: string | null;
  document_type?: number | null;
  document_type_name?: string | null;
  document_type_title?: string | null;
  created?: string | null;
  added?: string | null;
  original_file_name?: string | null;
  archived_file_name?: string | null;
  mime_type?: string | null;
  size?: number | null;
  notes?: string | null;
  tags?: Array<number | { id?: number; name?: string }>;
};

type PaperlessListResponse = {
  next?: string | null;
  results?: PaperlessDocument[];
};

type PaperlessTask = {
  id?: number | string;
  task_id?: string;
  status?: string;
  related_document?: number | null;
  related_document_id?: number | null;
  result?: unknown;
};

type PaperlessReference = {
  id: number;
  name: string;
};

type ListDocumentsResult = {
  documents: DocumentRecord[];
  status: DocumentRepositoryStatus;
};

type DocumentViewer = {
  email: string;
};

function getPaperlessConfig() {
  const baseUrl = process.env.PAPERLESS_URL?.replace(/\/$/, "");
  const token = process.env.PAPERLESS_TOKEN;

  return {
    configured: Boolean(baseUrl && token),
    baseUrl,
    token
  };
}

async function ensureStorage() {
  await mkdir(dataDir, { recursive: true });
  await mkdir(uploadDir, { recursive: true });

  await Promise.all([
    ensureJsonFile(documentsFile, "[]"),
    ensureJsonFile(metadataFile, "{}")
  ]);
}

async function ensureJsonFile(filePath: string, fallback: string) {
  try {
    await readFile(filePath, "utf8");
  } catch {
    await writeFile(filePath, fallback, "utf8");
  }
}

async function readLocalDocuments() {
  await ensureStorage();
  const raw = await readFile(documentsFile, "utf8");

  return JSON.parse(raw) as DocumentRecord[];
}

function filterLocalDocumentsForUser(
  documents: DocumentRecord[],
  user: DocumentViewer
) {
  return documents.filter((document) => document.uploadedBy === user.email);
}

async function writeLocalDocuments(documents: DocumentRecord[]) {
  await ensureStorage();
  await writeFile(documentsFile, JSON.stringify(documents, null, 2), "utf8");
}

async function readOverlayMap() {
  await ensureStorage();
  const raw = await readFile(metadataFile, "utf8");

  return JSON.parse(raw) as Record<string, DocumentOverlay>;
}

async function writeOverlayMap(map: Record<string, DocumentOverlay>) {
  await ensureStorage();
  await writeFile(metadataFile, JSON.stringify(map, null, 2), "utf8");
}

async function upsertOverlay(id: string, patch: DocumentOverlay) {
  const overlays = await readOverlayMap();
  overlays[id] = { ...overlays[id], ...patch };
  await writeOverlayMap(overlays);
}

function getRepositoryStatus(input: Partial<DocumentRepositoryStatus>): DocumentRepositoryStatus {
  return {
    mode: input.mode ?? "local",
    configured: input.configured ?? false,
    message: input.message
  };
}

function paperlessHeaders() {
  const config = getPaperlessConfig();

  if (!config.baseUrl || !config.token) {
    throw new Error("Paperless ist nicht konfiguriert.");
  }

  return {
    Authorization: `Token ${config.token}`,
    Accept: "application/json"
  };
}

async function paperlessFetch(path: string, init?: RequestInit) {
  const config = getPaperlessConfig();

  if (!config.baseUrl) {
    throw new Error("Paperless ist nicht konfiguriert.");
  }

  const response = await fetch(`${config.baseUrl}${path}`, {
    ...init,
    headers: {
      ...paperlessHeaders(),
      ...(init?.headers ?? {})
    },
    cache: "no-store"
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Paperless API Fehler ${response.status}: ${text}`);
  }

  return response;
}

async function paperlessFetchJson<T>(path: string, init?: RequestInit) {
  const response = await paperlessFetch(path, init);
  return (await response.json()) as T;
}

async function listPaperlessPages<T extends { next?: string | null; results?: unknown[] }>(
  path: string
) {
  let nextPath: string | null = path;
  const results: unknown[] = [];

  while (nextPath) {
    const data: T = await paperlessFetchJson<T>(nextPath);
    results.push(...(data.results ?? []));

    if (!data.next) {
      nextPath = null;
      continue;
    }

    try {
      const url: URL = new URL(data.next);
      nextPath = `${url.pathname}${url.search}`;
    } catch {
      nextPath = data.next;
    }
  }

  return results as T["results"];
}

function normalizeCategory(value: string | null | undefined): DocumentCategory {
  const normalized = value?.toLowerCase() ?? "";

  if (normalized.includes("steuer")) {
    return "steuer";
  }
  if (normalized.includes("bescheid")) {
    return "bescheid";
  }
  if (normalized.includes("vertrag")) {
    return "vertrag";
  }
  if (normalized.includes("gesund")) {
    return "gesundheit";
  }
  if (normalized.includes("rechnung")) {
    return "rechnung";
  }

  return "sonstiges";
}

function normalizeTagsToNames(tags: PaperlessDocument["tags"]) {
  return (tags ?? []).flatMap((entry) => {
    if (typeof entry === "number") {
      return [];
    }

    return entry.name ? [entry.name] : [];
  });
}

function buildPaperlessRecord(
  document: PaperlessDocument,
  overlay: DocumentOverlay | undefined
) {
  const tagNames = normalizeTagsToNames(document.tags);
  const derivedStatus =
    overlay?.status ??
    (tagNames.includes("fuer-export")
      ? "fuer-export"
      : tagNames.includes("geprueft")
        ? "geprueft"
        : "neu");
  const derivedOwner =
    overlay?.owner ??
    tagNames.find((tag) => tag.startsWith("owner:"))?.replace("owner:", "") ??
    "gemeinsam";
  const derivedTaxYear =
    overlay?.taxYear ??
    tagNames.find((tag) => tag.startsWith("tax:"))?.replace("tax:", "") ??
    "";

  return {
    id: `paperless:${document.id}`,
    source: "paperless" as const,
    backendId: document.id,
    title:
      overlay?.title ??
      document.title ??
      document.original_file_name ??
      `Dokument ${document.id}`,
    category:
      overlay?.category ??
      normalizeCategory(document.document_type_title ?? document.document_type_name),
    issuer:
      overlay?.issuer ?? document.correspondent_name ?? "",
    amount: overlay?.amount ?? null,
    owner: derivedOwner,
    taxYear: derivedTaxYear,
    documentDate:
      overlay?.documentDate ??
      document.created?.slice(0, 10) ??
      document.added?.slice(0, 10) ??
      new Date().toISOString().slice(0, 10),
    notes: overlay?.notes ?? document.notes ?? "",
    fileName: document.archived_file_name ?? document.original_file_name ?? `${document.id}`,
    originalName: document.original_file_name ?? `document-${document.id}`,
    mimeType: document.mime_type ?? "application/octet-stream",
    size: document.size ?? 0,
    uploadPath: `/api/documents/paperless/${document.id}/file`,
    createdAt: document.added ?? new Date().toISOString(),
    status: derivedStatus,
    uploadedBy: "paperless"
  } satisfies DocumentRecord;
}

async function fetchPaperlessReferences(path: string) {
  return ((await listPaperlessPages<{ next?: string | null; results?: PaperlessReference[] }>(
    `${path}?page_size=200`
  )) ?? []) as PaperlessReference[];
}

async function createPaperlessReference(
  path: string,
  payload: Record<string, string | number>
) {
  return await paperlessFetchJson<PaperlessReference>(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
}

function findReferenceIdByName(
  references: PaperlessReference[],
  name: string | undefined
) {
  const normalized = name?.trim().toLowerCase();

  if (!normalized) {
    return undefined;
  }

  return references.find((entry) => entry.name.trim().toLowerCase() === normalized)?.id;
}

function getPaperlessTagColor(name: string) {
  if (name === "neu") {
    return "#93c5fd";
  }
  if (name === "geprueft") {
    return "#86efac";
  }
  if (name === "fuer-export") {
    return "#f9a8d4";
  }
  if (name.startsWith("owner:")) {
    return "#c4b5fd";
  }
  if (name.startsWith("tax:")) {
    return "#fdba74";
  }

  return "#cbd5e1";
}

async function ensurePaperlessReference(
  references: PaperlessReference[],
  path: string,
  name: string | undefined,
  buildPayload: (resolvedName: string) => Record<string, string | number>
) {
  const normalized = name?.trim();

  if (!normalized) {
    return undefined;
  }

  const existing = findReferenceIdByName(references, normalized);

  if (typeof existing === "number") {
    return existing;
  }

  const created = await createPaperlessReference(path, buildPayload(normalized));
  references.push(created);

  return created.id;
}

async function listPaperlessDocuments(): Promise<ListDocumentsResult> {
  const overlays = await readOverlayMap();
  const results =
    ((await listPaperlessPages<PaperlessListResponse>(
      "/api/documents/?page_size=200&ordering=-created"
    )) as PaperlessDocument[]) ?? [];
  const documents = results.map((document) =>
    buildPaperlessRecord(document, overlays[`paperless:${document.id}`])
  );

  return {
    documents,
    status: getRepositoryStatus({
      mode: "paperless",
      configured: true,
      message: "Mit Paperless-NGX verbunden."
    })
  };
}

async function waitForPaperlessDocument(taskId: string) {
  for (let index = 0; index < 12; index += 1) {
    const tasks =
      ((await listPaperlessPages<{ next?: string | null; results?: PaperlessTask[] }>(
        `/api/tasks/?task_id=${encodeURIComponent(taskId)}`
      )) as PaperlessTask[]) ?? [];
    const task = tasks[0];
    const relatedDocument =
      task?.related_document ??
      task?.related_document_id ??
      (typeof task?.result === "number" ? task.result : null);

    if (typeof relatedDocument === "number") {
      return relatedDocument;
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  return null;
}

export async function listDocuments(user: DocumentViewer): Promise<ListDocumentsResult> {
  const paperless = getPaperlessConfig();

  if (paperless.configured) {
    try {
      return await listPaperlessDocuments();
    } catch (error) {
      const fallbackDocuments = filterLocalDocumentsForUser(
        await readLocalDocuments(),
        user
      );

      return {
        documents: fallbackDocuments,
        status: getRepositoryStatus({
          mode: "local",
          configured: true,
          message:
            error instanceof Error
              ? `Paperless nicht erreichbar: ${error.message}`
              : "Paperless nicht erreichbar."
        })
      };
    }
  }

  return {
    documents: filterLocalDocumentsForUser(await readLocalDocuments(), user),
    status: getRepositoryStatus({
      mode: "local",
      configured: false,
      message: "Paperless ist nicht konfiguriert. Lokale Ablage aktiv."
    })
  };
}

export async function createDocument(
  payload: UploadPayload & {
    file: File;
    uploadedBy: string;
  }
) {
  const paperless = getPaperlessConfig();

  if (paperless.configured) {
    try {
      const [documentTypes, correspondents, tags] = await Promise.all([
        fetchPaperlessReferences("/api/document_types/"),
        fetchPaperlessReferences("/api/correspondents/"),
        fetchPaperlessReferences("/api/tags/")
      ]);

      const formData = new FormData();
      formData.set("document", payload.file);
      formData.set("title", payload.title);
      formData.set("created", payload.documentDate);

      const documentTypeId = await ensurePaperlessReference(
        documentTypes,
        "/api/document_types/",
        payload.category,
        (name) => ({ name })
      );
      const correspondentId = await ensurePaperlessReference(
        correspondents,
        "/api/correspondents/",
        payload.issuer,
        (name) => ({ name })
      );
      const ownerTag = await ensurePaperlessReference(
        tags,
        "/api/tags/",
        `owner:${payload.owner}`,
        (name) => ({
          name,
          color: getPaperlessTagColor(name)
        })
      );
      const taxTag = await ensurePaperlessReference(
        tags,
        "/api/tags/",
        payload.taxYear ? `tax:${payload.taxYear}` : "",
        (name) => ({
          name,
          color: getPaperlessTagColor(name)
        })
      );
      const statusTag = await ensurePaperlessReference(
        tags,
        "/api/tags/",
        "neu",
        (name) => ({
          name,
          color: getPaperlessTagColor(name)
        })
      );

      if (typeof documentTypeId === "number") {
        formData.set("document_type", String(documentTypeId));
      }

      if (typeof correspondentId === "number") {
        formData.set("correspondent", String(correspondentId));
      }

      const uploadTagIds = [ownerTag, taxTag, statusTag].filter(
        (value): value is number => typeof value === "number"
      );

      for (const tagId of uploadTagIds) {
        formData.append("tags", String(tagId));
      }

      const response = await paperlessFetch("/api/documents/post_document/", {
        method: "POST",
        body: formData,
        headers: {
          Authorization: paperlessHeaders().Authorization
        }
      });
      const taskId = await response.text();
      const paperlessId = await waitForPaperlessDocument(taskId.replaceAll('"', "").trim());

      if (paperlessId !== null) {
        await upsertOverlay(`paperless:${paperlessId}`, {
          title: payload.title,
          category: payload.category,
          issuer: payload.issuer,
          amount: payload.amount,
          owner: payload.owner,
          taxYear: payload.taxYear,
          documentDate: payload.documentDate,
          notes: payload.notes,
          status: "neu"
        });
      }

      const result = await listDocuments({
        email: payload.uploadedBy
      });
      const document =
        (paperlessId !== null
          ? result.documents.find((entry) => entry.id === `paperless:${paperlessId}`)
          : result.documents[0]) ?? null;

      if (!document) {
        throw new Error("Dokument wurde hochgeladen, konnte aber nicht direkt geladen werden.");
      }

      return { document, status: result.status };
    } catch (error) {
      const fallbackDocument = await createLocalDocument(payload);

      return {
        document: fallbackDocument,
        status: getRepositoryStatus({
          mode: "local",
          configured: true,
          message:
            error instanceof Error
              ? `Paperless-Upload fehlgeschlagen, lokal gespeichert: ${error.message}`
              : "Paperless-Upload fehlgeschlagen, lokal gespeichert."
        })
      };
    }
  }

  return {
    document: await createLocalDocument(payload),
    status: getRepositoryStatus({
      mode: "local",
      configured: false,
      message: "Paperless ist nicht konfiguriert. Dokument lokal gespeichert."
    })
  };
}

async function createLocalDocument(
  payload: UploadPayload & {
    file: File;
    uploadedBy: string;
  }
) {
  await ensureStorage();

  const extension = payload.file.name.includes(".")
    ? payload.file.name.slice(payload.file.name.lastIndexOf("."))
    : ".bin";
  const fileBase = sanitizeFileName(payload.file.name.replace(extension, ""));
  const finalName = `${Date.now()}-${crypto.randomUUID()}-${fileBase}${extension}`;
  const relativePath = `/uploads/${finalName}`;
  const outputPath = join(uploadDir, finalName);
  const arrayBuffer = await payload.file.arrayBuffer();

  await writeFile(outputPath, new Uint8Array(arrayBuffer));

  const documents = await readLocalDocuments();
  const record: DocumentRecord = {
    id: crypto.randomUUID(),
    source: "local",
    title: payload.title,
    category: payload.category,
    issuer: payload.issuer,
    amount: payload.amount,
    owner: payload.owner,
    taxYear: payload.taxYear,
    documentDate: payload.documentDate,
    notes: payload.notes,
    fileName: finalName,
    originalName: payload.file.name,
    mimeType: payload.file.type || "application/octet-stream",
    size: payload.file.size,
    uploadPath: relativePath,
    createdAt: new Date().toISOString(),
    status: "neu",
    uploadedBy: payload.uploadedBy
  };

  documents.unshift(record);
  await writeLocalDocuments(documents);

  return record;
}

export async function updateDocument(
  id: string,
  user: DocumentViewer,
  patch: Partial<
    Pick<
      DocumentRecord,
      "title" | "category" | "issuer" | "amount" | "owner" | "taxYear" | "documentDate" | "notes" | "status"
    >
  >
) {
  if (id.startsWith("paperless:")) {
    const backendId = Number(id.replace("paperless:", ""));

    if (Number.isNaN(backendId)) {
      return null;
    }

    await upsertOverlay(id, patch);

    try {
      if (patch.title) {
        await paperlessFetch(`/api/documents/${backendId}/`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            title: patch.title
          })
        });
      }
    } catch {
      // Local overlay remains the source for app-specific metadata.
    }

    const result = await listDocuments(user);
    return result.documents.find((document) => document.id === id) ?? null;
  }

  const documents = await readLocalDocuments();
  const existing = documents.find(
    (document) => document.id === id && document.uploadedBy === user.email
  );

  if (!existing) {
    return null;
  }

  const nextDocuments = documents.map((document) =>
    document.id === id && document.uploadedBy === user.email
      ? { ...document, ...patch }
      : document
  );
  const updated = nextDocuments.find((document) => document.id === id) ?? null;

  await writeLocalDocuments(nextDocuments);

  return updated;
}

export function sanitizeFileName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "-").toLowerCase();
}

export async function downloadPaperlessDocument(id: number) {
  const response = await paperlessFetch(`/api/documents/${id}/download/`);

  return {
    contentType:
      response.headers.get("content-type") ?? "application/octet-stream",
    contentDisposition: response.headers.get("content-disposition"),
    arrayBuffer: await response.arrayBuffer()
  };
}
