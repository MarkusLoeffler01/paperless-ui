"use client";

import FingerprintRoundedIcon from "@mui/icons-material/FingerprintRounded";
import LoginRoundedIcon from "@mui/icons-material/LoginRounded";
import PersonAddRoundedIcon from "@mui/icons-material/PersonAddRounded";
import ShieldRoundedIcon from "@mui/icons-material/ShieldRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import type { FormEvent } from "react";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

type Mode = "sign-in" | "sign-up";

function getAuthErrorMessage(error: unknown) {
  if (!error) {
    return "Authentifizierung fehlgeschlagen.";
  }

  if (typeof error === "string") {
    return error;
  }

  if (typeof error === "object" && "message" in error && typeof error.message === "string") {
    return error.message;
  }

  return "Authentifizierung fehlgeschlagen.";
}

export function AuthScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [isPending, setIsPending] = useState(false);
  const [isPasskeyReady, setIsPasskeyReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function preloadPasskey() {
      try {
        if (
          typeof window === "undefined" ||
          !("PublicKeyCredential" in window) ||
          typeof PublicKeyCredential.isConditionalMediationAvailable !== "function"
        ) {
          return;
        }

        const available = await PublicKeyCredential.isConditionalMediationAvailable();
        setIsPasskeyReady(available);

        if (available) {
          void authClient.signIn.passkey({ autoFill: true });
        }
      } catch {
        setIsPasskeyReady(false);
      }
    }

    void preloadPasskey();
  }, []);

  async function handleEmailAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setError(null);

    try {
      const formData = new FormData(event.currentTarget);
      const name = String(formData.get("name") ?? "").trim();
      const email = String(formData.get("email") ?? "").trim();
      const password = String(formData.get("password") ?? "");

      if (!email || !password || (mode === "sign-up" && !name)) {
        setError("Bitte alle Pflichtfelder ausfuellen.");
        return;
      }

      if (mode === "sign-up") {
        const result = await authClient.signUp.email({
          name,
          email,
          password
        });

        if (result.error) {
          setError(getAuthErrorMessage(result.error));
          return;
        }
      } else {
        const result = await authClient.signIn.email({
          email,
          password
        });

        if (result.error) {
          setError(getAuthErrorMessage(result.error));
          return;
        }
      }

      router.push("/app");
      router.refresh();
    } finally {
      setIsPending(false);
    }
  }

  async function handlePasskeySignIn() {
    setIsPending(true);
    setError(null);

    try {
      const result = await authClient.signIn.passkey({
        autoFill: true
      });

      if (result.error) {
        setError(getAuthErrorMessage(result.error));
        return;
      }

      router.push("/app");
      router.refresh();
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Box
      sx={{
        minHeight: "100dvh",
        position: "relative",
        overflow: "hidden",
        py: { xs: 4, md: 6 }
      }}
    >
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(circle at 20% 18%, rgba(22, 119, 255, 0.18), transparent 28%), radial-gradient(circle at 80% 0%, rgba(255, 255, 255, 0.9), transparent 26%), radial-gradient(circle at 50% 100%, rgba(155, 188, 255, 0.22), transparent 34%)"
        }}
      />
      <Container maxWidth="md" sx={{ position: "relative" }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={{ xs: 3, md: 4 }}
          alignItems="stretch"
        >
          <Card
            elevation={0}
            sx={{
              flex: 1.1,
              borderRadius: { xs: "32px", md: "40px" },
              p: { xs: 0.5, md: 1 },
              animation: "rise-up 420ms ease both"
            }}
          >
            <CardContent sx={{ p: { xs: 3, md: 4.5 } }}>
              <Stack spacing={3.5} justifyContent="space-between" sx={{ minHeight: "100%" }}>
                <Stack spacing={2.5}>
                  <Chip
                    icon={<ShieldRoundedIcon />}
                    label="Private Dokumentenzentrale"
                    color="primary"
                    sx={{ alignSelf: "flex-start", px: 0.75 }}
                  />
                  <Stack spacing={1.5}>
                    <Typography variant="h2">
                      Paperless, aber deutlich naeher an einer mobilen One-UI-App.
                    </Typography>
                    <Typography color="text.secondary" sx={{ maxWidth: 480 }}>
                      Scans erfassen, sortieren und fuer den Export vorbereiten. Die Oberflaeche
                      ist fuer schnelle Fingerwege, grosse Headlines und ruhige Karten aufgebaut.
                    </Typography>
                  </Stack>
                </Stack>

                <Stack spacing={1.5}>
                  {[
                    "Grosszuegige Touch-Flaechen fuer Mobilgeraete",
                    "Passkeys direkt nach der ersten Anmeldung nutzbar",
                    "Klare Trennung zwischen Scan, Ablage und Export"
                  ].map((item) => (
                    <Box
                      key={item}
                      sx={{
                        px: 2.25,
                        py: 1.75,
                        borderRadius: "24px",
                        backgroundColor: "rgba(248, 251, 255, 0.96)",
                        border: "1px solid rgba(255, 255, 255, 0.88)"
                      }}
                    >
                      <Typography variant="subtitle1">{item}</Typography>
                    </Box>
                  ))}
                </Stack>
              </Stack>
            </CardContent>
          </Card>

          <Card
            elevation={0}
            sx={{
              flex: 0.95,
              borderRadius: { xs: "32px", md: "40px" },
              animation: "rise-up 520ms ease both"
            }}
          >
            <CardContent sx={{ p: { xs: 3, md: 4 } }}>
              <Stack
                component="form"
                spacing={2.5}
                noValidate
                onSubmit={(event: FormEvent<HTMLFormElement>) => void handleEmailAuth(event)}
              >
                <Stack spacing={1}>
                  <Typography variant="h4">
                    {mode === "sign-up" ? "Konto anlegen" : "Anmelden"}
                  </Typography>
                  <Typography color="text.secondary">
                    {mode === "sign-up"
                      ? "E-Mail und Passwort genuegen fuer den ersten Einstieg."
                      : "Nach der ersten Anmeldung kann ein Passkey hinterlegt werden."}
                  </Typography>
                </Stack>

                <Stack
                  direction="row"
                  spacing={1}
                  sx={{
                    p: 0.75,
                    borderRadius: 999,
                    backgroundColor: "rgba(243, 247, 252, 0.98)"
                  }}
                >
                  <Button
                    variant={mode === "sign-in" ? "contained" : "text"}
                    startIcon={<LoginRoundedIcon />}
                    type="button"
                    onClick={() => setMode("sign-in")}
                    fullWidth
                  >
                    Anmelden
                  </Button>
                  <Button
                    variant={mode === "sign-up" ? "contained" : "text"}
                    startIcon={<PersonAddRoundedIcon />}
                    type="button"
                    onClick={() => setMode("sign-up")}
                    fullWidth
                  >
                    Registrieren
                  </Button>
                </Stack>

                {mode === "sign-up" ? (
                  <TextField
                    id="sign-up-name"
                    name="name"
                    label="Name"
                    autoComplete="name"
                    required={mode === "sign-up"}
                    fullWidth
                  />
                ) : null}

                <TextField
                  id="auth-email"
                  name="email"
                  label="E-Mail"
                  type="email"
                  autoComplete="username webauthn"
                  required
                  fullWidth
                  slotProps={{
                    htmlInput: {
                      autoComplete: "username webauthn",
                      inputMode: "email",
                      enterKeyHint: "next"
                    }
                  }}
                />

                <TextField
                  id="auth-password"
                  name="password"
                  label="Passwort"
                  type="password"
                  autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
                  required
                  fullWidth
                  helperText={
                    mode === "sign-up"
                      ? "Mindestens 8 Zeichen. Anschliessend kann ein Passkey gespeichert werden."
                      : "Der Passkey steht nach der ersten erfolgreichen Anmeldung bereit."
                  }
                  slotProps={{
                    htmlInput: {
                      autoComplete: mode === "sign-up" ? "new-password" : "current-password webauthn",
                      enterKeyHint: "go"
                    }
                  }}
                />

                {error ? (
                  <Box
                    sx={{
                      px: 2,
                      py: 1.5,
                      borderRadius: "20px",
                      backgroundColor: "rgba(255, 233, 235, 0.98)",
                      color: "#b42318"
                    }}
                  >
                    <Typography variant="body2">{error}</Typography>
                  </Box>
                ) : null}

                <Button
                  variant="contained"
                  type="submit"
                  disabled={isPending}
                  sx={{ minHeight: 56 }}
                >
                  {mode === "sign-up" ? "Konto erstellen" : "Mit Passwort anmelden"}
                </Button>

                <Divider sx={{ color: "text.secondary" }}>oder</Divider>

                <Button
                  variant="outlined"
                  startIcon={<FingerprintRoundedIcon />}
                  type="button"
                  onClick={() => void handlePasskeySignIn()}
                  disabled={isPending || !isPasskeyReady}
                  sx={{
                    borderColor: "rgba(22, 119, 255, 0.18)",
                    backgroundColor: "rgba(248, 251, 255, 0.8)"
                  }}
                >
                  Mit Passkey anmelden
                </Button>

                <Typography variant="body2" color="text.secondary">
                  {isPasskeyReady
                    ? "Passkey kann auf diesem Geraet sofort verwendet werden."
                    : "WebAuthn ist auf diesem Browser oder Geraet noch nicht verfuegbar."}
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Stack>
      </Container>
    </Box>
  );
}
