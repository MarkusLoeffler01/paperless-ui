export type DocumentCategory =
  | "rechnung"
  | "steuer"
  | "bescheid"
  | "vertrag"
  | "gesundheit"
  | "sonstiges";

export type DocumentStatus = "neu" | "geprueft" | "fuer-export";
export type DocumentSource = "local" | "paperless";

export type DocumentRecord = {
  id: string;
  source: DocumentSource;
  backendId?: number;
  title: string;
  category: DocumentCategory;
  issuer: string;
  amount: number | null;
  owner: string;
  taxYear: string;
  documentDate: string;
  notes: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadPath: string;
  createdAt: string;
  status: DocumentStatus;
  uploadedBy: string;
};

export type DocumentRepositoryStatus = {
  mode: "local" | "paperless";
  configured: boolean;
  message?: string;
};

export type UploadPayload = {
  title: string;
  category: DocumentCategory;
  issuer: string;
  amount: number | null;
  owner: string;
  taxYear: string;
  documentDate: string;
  notes: string;
};

export type UploadInspection = {
  source: "ocr" | "filename" | "none";
  extractedText: string;
  confidence: number | null;
  summary: string;
  suggestions: Partial<UploadPayload>;
};
