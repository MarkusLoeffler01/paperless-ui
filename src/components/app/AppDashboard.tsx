"use client";

import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CameraAltRoundedIcon from "@mui/icons-material/CameraAltRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import FingerprintRoundedIcon from "@mui/icons-material/FingerprintRounded";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import PreviewRoundedIcon from "@mui/icons-material/PreviewRounded";
import SavingsRoundedIcon from "@mui/icons-material/SavingsRounded";
import ShieldRoundedIcon from "@mui/icons-material/ShieldRounded";
import Avatar from "@mui/material/Avatar";
import BottomNavigation from "@mui/material/BottomNavigation";
import BottomNavigationAction from "@mui/material/BottomNavigationAction";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import type {
  DocumentCategory,
  DocumentRecord,
  DocumentRepositoryStatus,
  DocumentStatus,
  UploadInspection
} from "@/types/documents";

type AppSection = "scan" | "documents" | "export";

type PasskeyRecord = {
  id: string;
  name?: string | null;
  createdAt?: string | Date | null;
  deviceType?: string | null;
  backedUp?: boolean | null;
};

type SessionUser = {
  email: string;
  name: string;
};

const categories: Array<{ value: DocumentCategory; label: string }> = [
  { value: "rechnung", label: "Rechnung" },
  { value: "steuer", label: "Steuer" },
  { value: "bescheid", label: "Bescheid" },
  { value: "vertrag", label: "Vertrag" },
  { value: "gesundheit", label: "Gesundheit" },
  { value: "sonstiges", label: "Sonstiges" }
];

const statuses: Array<{ value: DocumentStatus; label: string }> = [
  { value: "neu", label: "Neu" },
  { value: "geprueft", label: "Geprueft" },
  { value: "fuer-export", label: "Bereit fuer Export" }
];

const categoryLabels = Object.fromEntries(categories.map((entry) => [entry.value, entry.label])) as Record<
  DocumentCategory,
  string
>;

const statusLabels = Object.fromEntries(statuses.map((entry) => [entry.value, entry.label])) as Record<
  DocumentStatus,
  string
>;

const sectionMeta: Record<
  AppSection,
  {
    eyebrow: string;
    title: string;
    description: string;
  }
> = {
  scan: {
    eyebrow: "Schnellerfassung",
    title: "Neue Unterlagen in einem Zug aufnehmen",
    description: "Kurze Metadaten erfassen, Datei waehlen und direkt sauber einsortieren."
  },
  documents: {
    eyebrow: "Ablage",
    title: "Dokumente ruhiger durchsuchen und pflegen",
    description: "Filter, Suche und Bearbeitung bleiben auf einer klaren mobilen Ebene."
  },
  export: {
    eyebrow: "Steuerjahr",
    title: "Fuer Export und Weitergabe vorbereiten",
    description: "Markierte Belege gesammelt herunterladen und fuer ELSTER vorbereiten."
  }
};

function getAuthErrorMessage(error: unknown) {
  if (!error) {
    return "Aktion fehlgeschlagen.";
  }

  if (typeof error === "string") {
    return error;
  }

  if (typeof error === "object" && "message" in error && typeof error.message === "string") {
    return error.message;
  }

  return "Aktion fehlgeschlagen.";
}

function getStatusTone(status: DocumentStatus) {
  switch (status) {
    case "neu":
      return {
        backgroundColor: "rgba(255, 255, 255, 0.9)",
        color: "#526071"
      };
    case "geprueft":
      return {
        backgroundColor: "rgba(20, 161, 115, 0.14)",
        color: "#0d7a56"
      };
    case "fuer-export":
      return {
        backgroundColor: "rgba(22, 119, 255, 0.14)",
        color: "#0f5bd7"
      };
  }
}

function getCategoryAccent(category: DocumentCategory) {
  switch (category) {
    case "rechnung":
      return "#1677ff";
    case "steuer":
      return "#0d9488";
    case "bescheid":
      return "#7c3aed";
    case "vertrag":
      return "#ea580c";
    case "gesundheit":
      return "#dc2626";
    case "sonstiges":
      return "#64748b";
  }
}

export function AppDashboard({ user }: { user: SessionUser }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [section, setSection] = useState<AppSection>("scan");
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [repositoryStatus, setRepositoryStatus] = useState<DocumentRepositoryStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [inspecting, setInspecting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingDocument, setEditingDocument] = useState<DocumentRecord | null>(null);
  const [passkeys, setPasskeys] = useState<PasskeyRecord[]>([]);
  const [isPasskeyDialogOpen, setIsPasskeyDialogOpen] = useState(false);
  const [isPasskeyLoading, setIsPasskeyLoading] = useState(false);
  const [passkeyName, setPasskeyName] = useState("");
  const [editingPasskeyId, setEditingPasskeyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"alle" | DocumentCategory>("alle");
  const [statusFilter, setStatusFilter] = useState<"alle" | DocumentStatus>("alle");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inspection, setInspection] = useState<UploadInspection | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [uploadState, setUploadState] = useState({
    title: "",
    category: "rechnung" as DocumentCategory,
    issuer: "",
    amount: "",
    owner: "gemeinsam",
    taxYear: String(new Date().getFullYear()),
    documentDate: new Date().toISOString().slice(0, 10),
    notes: ""
  });

  async function loadDocuments() {
    setLoading(true);

    try {
      const response = await fetch("/api/documents");
      const data = (await response.json()) as {
        documents?: DocumentRecord[];
        status?: DocumentRepositoryStatus;
      };
      setDocuments(data.documents ?? []);
      setRepositoryStatus(data.status ?? null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDocuments();
  }, []);

  async function loadPasskeys() {
    setIsPasskeyLoading(true);

    try {
      const result = await authClient.passkey.listUserPasskeys();

      if (result.error) {
        setMessage(getAuthErrorMessage(result.error));
        return;
      }

      setPasskeys((result.data ?? []) as PasskeyRecord[]);
    } finally {
      setIsPasskeyLoading(false);
    }
  }

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  }

  async function handleAddPasskey() {
    const result = await authClient.passkey.addPasskey({
      name:
        passkeyName.trim() ||
        `${user.name || user.email} (${new Date().toLocaleDateString("de-DE")})`
    });

    if (result.error) {
      setMessage(getAuthErrorMessage(result.error));
      return;
    }

    setPasskeyName("");
    await loadPasskeys();
    setMessage("Passkey wurde erfolgreich hinterlegt.");
  }

  async function handleDeletePasskey(id: string) {
    const result = await authClient.passkey.deletePasskey({ id });

    if (result.error) {
      setMessage(getAuthErrorMessage(result.error));
      return;
    }

    await loadPasskeys();
    setMessage("Passkey wurde entfernt.");
  }

  async function handleRenamePasskey(passkey: PasskeyRecord) {
    if (!passkey.name?.trim()) {
      return;
    }

    const result = await authClient.passkey.updatePasskey({
      id: passkey.id,
      name: passkey.name
    });

    if (result.error) {
      setMessage(getAuthErrorMessage(result.error));
      return;
    }

    setEditingPasskeyId(null);
    await loadPasskeys();
    setMessage("Passkey wurde umbenannt.");
  }

  async function handleFileSelected(file: File | null) {
    if (!file) {
      return;
    }

    setInspecting(true);
    setMessage(null);
    setSelectedFile(file);
    setInspection(null);

    try {
      const formData = new FormData();
      formData.set("file", file);
      const response = await fetch("/api/uploads/inspect", {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error ?? "Upload fehlgeschlagen.");
      }

      const data = (await response.json()) as {
        inspection?: UploadInspection;
      };
      const nextInspection = data.inspection ?? null;
      setInspection(nextInspection);
      setUploadState((current) => ({
        ...current,
        title: nextInspection?.suggestions.title || cleanFileName(file.name),
        category: nextInspection?.suggestions.category ?? current.category,
        issuer: nextInspection?.suggestions.issuer ?? "",
        amount:
          typeof nextInspection?.suggestions.amount === "number"
            ? String(nextInspection.suggestions.amount)
            : "",
        taxYear: nextInspection?.suggestions.taxYear ?? "",
        documentDate:
          nextInspection?.suggestions.documentDate || new Date().toISOString().slice(0, 10)
      }));
      setMessage(nextInspection?.summary ?? "Analyse abgeschlossen.");
    } catch (error) {
      setSelectedFile(null);
      setInspection(null);
      setMessage(error instanceof Error ? error.message : "Upload fehlgeschlagen.");
    } finally {
      setInspecting(false);
    }
  }

  async function handleUploadSelected() {
    if (!selectedFile) {
      return;
    }

    setUploading(true);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.set("file", selectedFile);
      formData.set("title", uploadState.title || selectedFile.name);
      formData.set("category", uploadState.category);
      formData.set("issuer", uploadState.issuer);
      formData.set("amount", uploadState.amount);
      formData.set("owner", uploadState.owner);
      formData.set("taxYear", uploadState.taxYear);
      formData.set("documentDate", uploadState.documentDate);
      formData.set("notes", uploadState.notes);

      const response = await fetch("/api/uploads", {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error ?? "Upload fehlgeschlagen.");
      }

      const data = (await response.json()) as {
        document?: DocumentRecord;
        status?: DocumentRepositoryStatus;
      };
      setRepositoryStatus(data.status ?? null);
      await loadDocuments();
      setSelectedFile(null);
      setInspection(null);
      setUploadState((current) => ({
        ...current,
        title: "",
        issuer: "",
        amount: "",
        notes: ""
      }));
      setMessage("Beleg wurde gespeichert.");
      setSection("documents");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload fehlgeschlagen.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function saveDocumentChanges() {
    if (!editingDocument) {
      return;
    }

    const response = await fetch(`/api/documents/${editingDocument.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(editingDocument)
    });

    if (response.ok) {
      await loadDocuments();
      setEditingDocument(null);
      setMessage("Dokument wurde aktualisiert.");
    }
  }

  const totalAmount = documents.reduce((sum, document) => sum + (document.amount ?? 0), 0);
  const exportReadyCount = documents.filter((document) => document.status === "fuer-export").length;
  const filteredDocuments = documents.filter((document) => {
    const searchValue = search.trim().toLowerCase();
    const matchesSearch =
      !searchValue ||
      document.title.toLowerCase().includes(searchValue) ||
      document.issuer.toLowerCase().includes(searchValue) ||
      document.notes.toLowerCase().includes(searchValue);
    const matchesCategory = categoryFilter === "alle" || document.category === categoryFilter;
    const matchesStatus = statusFilter === "alle" || document.status === statusFilter;

    return matchesSearch && matchesCategory && matchesStatus;
  });

  const meta = sectionMeta[section];

  return (
    <Box sx={{ pb: 13 }}>
      <Stack spacing={2.5}>
        <Card
          elevation={0}
          sx={{ borderRadius: { xs: "32px", md: "40px" }, overflow: "hidden" }}
        >
          <CardContent sx={{ p: { xs: 3, md: 4 } }}>
            <Stack spacing={3}>
              <Stack
                direction={{ xs: "column", md: "row" }}
                justifyContent="space-between"
                spacing={2}
                alignItems={{ xs: "flex-start", md: "center" }}
              >
                <Stack spacing={1.25}>
                  <Chip
                    icon={<ShieldRoundedIcon />}
                    label={meta.eyebrow}
                    color="primary"
                    sx={{ alignSelf: "flex-start", px: 0.75 }}
                  />
                  <Box>
                    <Typography variant="h3" sx={{ mb: 0.75 }}>
                      Hallo {user.name || user.email}
                    </Typography>
                    <Typography variant="h5" sx={{ mb: 1 }}>
                      {meta.title}
                    </Typography>
                    <Typography color="text.secondary" sx={{ maxWidth: 620 }}>
                      {meta.description}
                    </Typography>
                  </Box>
                </Stack>

                <Avatar
                  sx={{
                    width: 64,
                    height: 64,
                    bgcolor: "rgba(22, 119, 255, 0.12)",
                    color: "primary.main"
                  }}
                >
                  <FolderRoundedIcon sx={{ fontSize: 30 }} />
                </Avatar>
              </Stack>

              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                <Box
                  sx={{
                    flex: 1,
                    p: 2.25,
                    borderRadius: "24px",
                    background:
                      "linear-gradient(135deg, rgba(22, 119, 255, 0.12), rgba(255, 255, 255, 0.96))"
                  }}
                >
                  <Typography variant="body2" color="text.secondary">
                    Dokumente gesamt
                  </Typography>
                  <Typography variant="h4">{documents.length}</Typography>
                </Box>
                <Box
                  sx={{
                    flex: 1,
                    p: 2.25,
                    borderRadius: "24px",
                    background:
                      "linear-gradient(135deg, rgba(20, 161, 115, 0.12), rgba(255, 255, 255, 0.96))"
                  }}
                >
                  <Typography variant="body2" color="text.secondary">
                    Exportbereit
                  </Typography>
                  <Typography variant="h4">{exportReadyCount}</Typography>
                </Box>
                <Box
                  sx={{
                    flex: 1,
                    p: 2.25,
                    borderRadius: "24px",
                    background:
                      "linear-gradient(135deg, rgba(106, 127, 162, 0.14), rgba(255, 255, 255, 0.96))"
                  }}
                >
                  <Typography variant="body2" color="text.secondary">
                    Summierte Betraege
                  </Typography>
                  <Typography variant="h4">{totalAmount.toFixed(2)} EUR</Typography>
                </Box>
              </Stack>

              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                <Button
                  variant="outlined"
                  startIcon={<FingerprintRoundedIcon />}
                  onClick={async () => {
                    setIsPasskeyDialogOpen(true);
                    await loadPasskeys();
                  }}
                >
                  Passkeys verwalten
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<LogoutRoundedIcon />}
                  onClick={handleSignOut}
                >
                  Abmelden
                </Button>
              </Stack>

              {message ? (
                <Box
                  sx={{
                    px: 2,
                    py: 1.5,
                    borderRadius: "20px",
                    backgroundColor: "rgba(248, 251, 255, 0.98)",
                    border: "1px solid rgba(22, 119, 255, 0.1)"
                  }}
                >
                  <Typography variant="body2">{message}</Typography>
                </Box>
              ) : null}

              {repositoryStatus ? (
                <Chip
                  size="small"
                  color={repositoryStatus.mode === "paperless" ? "primary" : "default"}
                  label={
                    repositoryStatus.message ??
                    (repositoryStatus.mode === "paperless"
                      ? "Paperless verbunden"
                      : "Lokale Ablage aktiv")
                  }
                  sx={{ alignSelf: "flex-start" }}
                />
              ) : null}
            </Stack>
          </CardContent>
        </Card>

        {section === "scan" ? (
          <Card elevation={0} sx={{ borderRadius: { xs: "32px", md: "40px" } }}>
            <CardContent sx={{ p: { xs: 3, md: 4 } }}>
              <Stack spacing={2.5}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Avatar
                    sx={{
                      bgcolor: "rgba(22, 119, 255, 0.12)",
                      color: "primary.main",
                      width: 52,
                      height: 52
                    }}
                  >
                    <CameraAltRoundedIcon />
                  </Avatar>
                  <Box>
                    <Typography variant="h5">Neuen Scan anlegen</Typography>
                    <Typography color="text.secondary">
                      Bild erst analysieren, Felder pruefen und dann erst speichern.
                    </Typography>
                  </Box>
                </Stack>

                {selectedFile ? (
                  <Box
                    sx={{
                      px: 2,
                      py: 1.5,
                      borderRadius: "20px",
                      backgroundColor: "rgba(248, 251, 255, 0.98)",
                      border: "1px solid rgba(22, 119, 255, 0.1)"
                    }}
                  >
                    <Stack spacing={1}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        Ausgewaehlte Datei: {selectedFile.name}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {inspection?.summary ??
                          (inspecting
                            ? "Inhalt wird analysiert..."
                            : "Du kannst die vorgeschlagenen Felder jetzt pruefen.")}
                      </Typography>
                      {inspection?.extractedText ? (
                        <Typography variant="caption" color="text.secondary">
                          OCR-Auszug: {inspection.extractedText.slice(0, 180)}
                          {inspection.extractedText.length > 180 ? "..." : ""}
                        </Typography>
                      ) : null}
                    </Stack>
                  </Box>
                ) : null}

                <TextField
                  id="scan-title"
                  name="title"
                  label="Titel"
                  value={uploadState.title}
                  onChange={(event) =>
                    setUploadState((current) => ({ ...current, title: event.target.value }))
                  }
                  fullWidth
                />

                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                  <TextField
                    id="scan-category"
                    name="category"
                    select
                    label="Kategorie"
                    value={uploadState.category}
                    onChange={(event) =>
                      setUploadState((current) => ({
                        ...current,
                        category: event.target.value as DocumentCategory
                      }))
                    }
                    fullWidth
                  >
                    {categories.map((category) => (
                      <MenuItem key={category.value} value={category.value}>
                        {category.label}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    id="scan-issuer"
                    name="issuer"
                    label="Absender oder Firma"
                    value={uploadState.issuer}
                    onChange={(event) =>
                      setUploadState((current) => ({ ...current, issuer: event.target.value }))
                    }
                    fullWidth
                  />
                </Stack>

                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                  <TextField
                    id="scan-amount"
                    name="amount"
                    label="Betrag"
                    value={uploadState.amount}
                    onChange={(event) =>
                      setUploadState((current) => ({ ...current, amount: event.target.value }))
                    }
                    fullWidth
                  />
                  <TextField
                    id="scan-tax-year"
                    name="taxYear"
                    label="Steuerjahr"
                    value={uploadState.taxYear}
                    onChange={(event) =>
                      setUploadState((current) => ({ ...current, taxYear: event.target.value }))
                    }
                    fullWidth
                  />
                </Stack>

                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                  <TextField
                    id="scan-owner"
                    name="owner"
                    label="Gehoert zu"
                    value={uploadState.owner}
                    onChange={(event) =>
                      setUploadState((current) => ({ ...current, owner: event.target.value }))
                    }
                    fullWidth
                  />
                  <TextField
                    id="scan-document-date"
                    name="documentDate"
                    type="date"
                    label="Belegdatum"
                    value={uploadState.documentDate}
                    onChange={(event) =>
                      setUploadState((current) => ({
                        ...current,
                        documentDate: event.target.value
                      }))
                    }
                    fullWidth
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                </Stack>

                <TextField
                  id="scan-notes"
                  name="notes"
                  label="Notizen"
                  value={uploadState.notes}
                  onChange={(event) =>
                    setUploadState((current) => ({ ...current, notes: event.target.value }))
                  }
                  multiline
                  minRows={3}
                  fullWidth
                />

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  capture="environment"
                  hidden
                  onChange={(event) => void handleFileSelected(event.target.files?.[0] ?? null)}
                />

                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                  <Button
                    variant="contained"
                    startIcon={<CameraAltRoundedIcon />}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={inspecting || uploading}
                    fullWidth
                    sx={{ minHeight: 58 }}
                  >
                    {inspecting
                      ? "Bild wird analysiert..."
                      : uploading
                        ? "Wird gespeichert..."
                        : selectedFile
                          ? "Anderes Bild waehlen"
                          : "Mit Kamera oder Datei aufnehmen"}
                  </Button>
                  <Button
                    variant="outlined"
                    startIcon={<AddRoundedIcon />}
                    onClick={() => void handleUploadSelected()}
                    disabled={!selectedFile || inspecting || uploading}
                    fullWidth
                  >
                    Jetzt speichern
                  </Button>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        ) : null}

        {section === "documents" ? (
          <Stack spacing={2}>
            <Card elevation={0} sx={{ borderRadius: { xs: "32px", md: "40px" } }}>
              <CardContent sx={{ p: { xs: 3, md: 4 } }}>
                <Stack spacing={2}>
                  <Stack
                    direction={{ xs: "column", md: "row" }}
                    justifyContent="space-between"
                    alignItems={{ xs: "flex-start", md: "center" }}
                    spacing={1.5}
                  >
                    <Box>
                      <Typography variant="h5">Dokumentenverwaltung</Typography>
                      <Typography color="text.secondary">
                        {documents.length} Belege gespeichert, davon {exportReadyCount} exportbereit.
                      </Typography>
                    </Box>
                    {loading ? <CircularProgress size={24} /> : null}
                  </Stack>

                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                    <TextField
                      id="document-search"
                      name="search"
                      label="Suchen"
                      placeholder="Titel, Absender oder Notiz"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      fullWidth
                    />
                    <TextField
                      id="document-category-filter"
                      name="categoryFilter"
                      select
                      label="Kategorie"
                      value={categoryFilter}
                      onChange={(event) =>
                        setCategoryFilter(event.target.value as "alle" | DocumentCategory)
                      }
                      fullWidth
                    >
                      <MenuItem value="alle">Alle Kategorien</MenuItem>
                      {categories.map((category) => (
                        <MenuItem key={category.value} value={category.value}>
                          {category.label}
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      id="document-status-filter"
                      name="statusFilter"
                      select
                      label="Status"
                      value={statusFilter}
                      onChange={(event) =>
                        setStatusFilter(event.target.value as "alle" | DocumentStatus)
                      }
                      fullWidth
                    >
                      <MenuItem value="alle">Alle Stati</MenuItem>
                      {statuses.map((status) => (
                        <MenuItem key={status.value} value={status.value}>
                          {status.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>

            <Stack spacing={1.5}>
              {filteredDocuments.map((document) => (
                <Card
                  key={document.id}
                  elevation={0}
                  sx={{
                    borderRadius: "28px",
                    overflow: "hidden",
                    position: "relative"
                  }}
                >
                  <Box
                    sx={{
                      position: "absolute",
                      left: 0,
                      top: 18,
                      bottom: 18,
                      width: 5,
                      borderRadius: 999,
                      backgroundColor: getCategoryAccent(document.category)
                    }}
                  />
                  <CardContent sx={{ p: 3, pl: 4 }}>
                    <Stack spacing={1.5}>
                      <Stack
                        direction={{ xs: "column", md: "row" }}
                        justifyContent="space-between"
                        spacing={1.5}
                      >
                        <Box>
                          <Typography variant="h6">{document.title}</Typography>
                          <Typography color="text.secondary" variant="body2">
                            {document.issuer || "Ohne Absender"} · {document.documentDate}
                          </Typography>
                        </Box>
                        <Chip
                          label={statusLabels[document.status]}
                          size="small"
                          sx={getStatusTone(document.status)}
                        />
                      </Stack>

                      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                        <Chip size="small" label={categoryLabels[document.category]} />
                        <Chip size="small" label={document.owner} />
                        {document.amount !== null ? (
                          <Chip
                            size="small"
                            label={`${document.amount.toFixed(2)} EUR`}
                            icon={<SavingsRoundedIcon />}
                          />
                        ) : null}
                      </Stack>

                      <Typography color="text.secondary" variant="body2">
                        {document.notes || "Keine zusaetzlichen Notizen hinterlegt."}
                      </Typography>

                      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} useFlexGap>
                        <Button
                          size="small"
                          startIcon={<PreviewRoundedIcon />}
                          component="a"
                          href={document.uploadPath}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Datei ansehen
                        </Button>
                        <Button
                          size="small"
                          startIcon={<EditRoundedIcon />}
                          onClick={() => setEditingDocument(document)}
                        >
                          Bearbeiten
                        </Button>
                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>
              ))}

              {!loading && filteredDocuments.length === 0 ? (
                <Card elevation={0} sx={{ borderRadius: "28px" }}>
                  <CardContent sx={{ p: 3 }}>
                    <Typography variant="h6">
                      {documents.length === 0 ? "Noch keine Dokumente" : "Keine Treffer"}
                    </Typography>
                    <Typography color="text.secondary">
                      {documents.length === 0
                        ? "Der erste Scan landet direkt hier."
                        : "Mit den aktuellen Filtern wurde nichts gefunden."}
                    </Typography>
                  </CardContent>
                </Card>
              ) : null}
            </Stack>
          </Stack>
        ) : null}

        {section === "export" ? (
          <Card elevation={0} sx={{ borderRadius: { xs: "32px", md: "40px" } }}>
            <CardContent sx={{ p: { xs: 3, md: 4 } }}>
              <Stack spacing={2.5}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Avatar
                    sx={{
                      bgcolor: "rgba(22, 119, 255, 0.12)",
                      color: "primary.main",
                      width: 52,
                      height: 52
                    }}
                  >
                    <DownloadRoundedIcon />
                  </Avatar>
                  <Box>
                    <Typography variant="h5">ELSTER-Vorbereitung</Typography>
                    <Typography color="text.secondary">
                      CSV-Export mit Belegliste fuer die weitere Aufbereitung und Ablage.
                    </Typography>
                  </Box>
                </Stack>

                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                  <Box
                    sx={{
                      flex: 1,
                      p: 2.5,
                      borderRadius: "24px",
                      backgroundColor: "rgba(247, 250, 255, 0.98)"
                    }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      Belege gesamt
                    </Typography>
                    <Typography variant="h4">{documents.length}</Typography>
                  </Box>
                  <Box
                    sx={{
                      flex: 1,
                      p: 2.5,
                      borderRadius: "24px",
                      backgroundColor: "rgba(247, 250, 255, 0.98)"
                    }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      Summe markierter Betraege
                    </Typography>
                    <Typography variant="h4">{totalAmount.toFixed(2)} EUR</Typography>
                  </Box>
                </Stack>

                <Button
                  component="a"
                  href={`/api/export/elster?year=${new Date().getFullYear()}`}
                  variant="contained"
                  startIcon={<DownloadRoundedIcon />}
                  sx={{ alignSelf: "flex-start", minHeight: 56 }}
                >
                  CSV fuer aktuelles Steuerjahr herunterladen
                </Button>

                <Typography variant="body2" color="text.secondary">
                  Der Export erzeugt eine einfache CSV-Belegliste fuer die ELSTER-Vorbereitung.
                  PDF- oder Bilddateien bleiben parallel in eurer Ablage verfuegbar.
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        ) : null}
      </Stack>

      <BottomNavigation
        showLabels
        value={section}
        onChange={(_, value) => setSection(value)}
        sx={{
          position: "fixed",
          left: { xs: 12, sm: "50%" },
          right: { xs: 12, sm: "auto" },
          bottom: 12,
          transform: { sm: "translateX(-50%)" },
          width: { xs: "auto", sm: "min(100%, 720px)" },
          borderRadius: 999,
          border: "1px solid rgba(255, 255, 255, 0.75)",
          bgcolor: "rgba(248, 251, 255, 0.86)",
          backdropFilter: "blur(24px)",
          boxShadow: "0 24px 50px rgba(15, 23, 42, 0.14)"
        }}
      >
        <BottomNavigationAction value="scan" label="Scannen" icon={<CameraAltRoundedIcon />} />
        <BottomNavigationAction
          value="documents"
          label="Dokumente"
          icon={<DescriptionRoundedIcon />}
        />
        <BottomNavigationAction value="export" label="Export" icon={<DownloadRoundedIcon />} />
      </BottomNavigation>

      <Dialog
        open={Boolean(editingDocument)}
        onClose={() => setEditingDocument(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Dokument bearbeiten</DialogTitle>
        <DialogContent>
          {editingDocument ? (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                id="edit-document-title"
                name="editTitle"
                label="Titel"
                value={editingDocument.title}
                onChange={(event) =>
                  setEditingDocument({ ...editingDocument, title: event.target.value })
                }
                fullWidth
              />
              <TextField
                id="edit-document-category"
                name="editCategory"
                select
                label="Kategorie"
                value={editingDocument.category}
                onChange={(event) =>
                  setEditingDocument({
                    ...editingDocument,
                    category: event.target.value as DocumentCategory
                  })
                }
                fullWidth
              >
                {categories.map((category) => (
                  <MenuItem key={category.value} value={category.value}>
                    {category.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                id="edit-document-status"
                name="editStatus"
                select
                label="Status"
                value={editingDocument.status}
                onChange={(event) =>
                  setEditingDocument({
                    ...editingDocument,
                    status: event.target.value as DocumentStatus
                  })
                }
                fullWidth
              >
                {statuses.map((status) => (
                  <MenuItem key={status.value} value={status.value}>
                    {status.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                id="edit-document-notes"
                name="editNotes"
                label="Notizen"
                value={editingDocument.notes}
                onChange={(event) =>
                  setEditingDocument({ ...editingDocument, notes: event.target.value })
                }
                multiline
                minRows={3}
                fullWidth
              />
            </Stack>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setEditingDocument(null)}>Abbrechen</Button>
          <Button variant="contained" onClick={() => void saveDocumentChanges()}>
            Speichern
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={isPasskeyDialogOpen}
        onClose={() => setIsPasskeyDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Passkeys verwalten</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              id="new-passkey-name"
              name="newPasskeyName"
              label="Neuer Passkey-Name"
              placeholder="Zum Beispiel: MacBook von Lena"
              value={passkeyName}
              onChange={(event) => setPasskeyName(event.target.value)}
              fullWidth
            />
            <Button
              variant="contained"
              startIcon={<FingerprintRoundedIcon />}
              onClick={() => void handleAddPasskey()}
              sx={{ alignSelf: "flex-start" }}
            >
              Passkey registrieren
            </Button>

            <Typography variant="subtitle1">Vorhandene Passkeys</Typography>

            {isPasskeyLoading ? <CircularProgress size={24} /> : null}

            {!isPasskeyLoading && passkeys.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Noch kein Passkey hinterlegt.
              </Typography>
            ) : null}

            <List disablePadding sx={{ display: "grid", gap: 1.25 }}>
              {passkeys.map((passkey) => (
                <ListItem
                  key={passkey.id}
                  sx={{
                    display: "block",
                    p: 2,
                    borderRadius: "24px",
                    backgroundColor: "rgba(247, 250, 255, 0.98)"
                  }}
                >
                  <Stack spacing={1.25}>
                    {editingPasskeyId === passkey.id ? (
                      <TextField
                        id={`passkey-name-${passkey.id}`}
                        name={`passkeyName-${passkey.id}`}
                        value={passkey.name ?? ""}
                        onChange={(event) =>
                          setPasskeys((current) =>
                            current.map((entry) =>
                              entry.id === passkey.id
                                ? { ...entry, name: event.target.value }
                                : entry
                            )
                          )
                        }
                        fullWidth
                      />
                    ) : (
                      <Box>
                        <Typography variant="h6">{passkey.name || "Unbenannter Passkey"}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {passkey.createdAt
                            ? `Angelegt: ${new Date(passkey.createdAt).toLocaleDateString("de-DE")}`
                            : "Passkey gespeichert"}
                        </Typography>
                      </Box>
                    )}

                    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                      {editingPasskeyId === passkey.id ? (
                        <Button size="small" onClick={() => void handleRenamePasskey(passkey)}>
                          Namen speichern
                        </Button>
                      ) : (
                        <Button
                          size="small"
                          startIcon={<EditRoundedIcon />}
                          onClick={() => setEditingPasskeyId(passkey.id)}
                        >
                          Umbenennen
                        </Button>
                      )}
                      <Button
                        size="small"
                        color="error"
                        startIcon={<DeleteOutlineRoundedIcon />}
                        onClick={() => void handleDeletePasskey(passkey.id)}
                      >
                        Entfernen
                      </Button>
                    </Stack>
                  </Stack>
                </ListItem>
              ))}
            </List>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setIsPasskeyDialogOpen(false)}>Schliessen</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function cleanFileName(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
}
