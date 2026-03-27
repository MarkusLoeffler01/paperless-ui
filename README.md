# Paperless Mobile

Paperless Mobile is a mobile-first document capture UI built with Next.js, MUI, and Better Auth. It is designed for fast upload, lightweight metadata entry, and optional integration with Paperless-NGX.

## Status

This project is still early-stage. The current focus is a usable first version for local testing:

- mobile-oriented upload flow
- local document storage
- user authentication with email/password and passkeys
- optional Paperless-NGX upload and listing
- CSV export for ELSTER preparation

## Features

- Mobile-first UI inspired by modern phone settings and utility apps
- Authentication via Better Auth
- Local auth database with SQLite
- Local document file storage in `public/uploads`
- Local metadata storage in `data/documents.json`
- Per-user isolation for locally stored documents
- Optional Paperless-NGX backend support
- Automatic creation of missing Paperless correspondents, document types, and tags on upload
- ELSTER-oriented CSV export

## How Storage Works

### Authentication

Authentication data is stored in:

- `data/auth.sqlite`

### Local document storage

When Paperless is not configured, uploaded documents are stored locally:

- files: `public/uploads`
- metadata: `data/documents.json`

Additional local overlay metadata for Paperless-backed documents is stored in:

- `data/document-metadata.json`

### Paperless mode

If `PAPERLESS_URL` and `PAPERLESS_TOKEN` are configured, the app uploads documents to Paperless-NGX instead of relying only on local storage.

On upload, the app tries to:

- assign the selected document type
- assign the selected correspondent
- attach tags such as `owner:<value>`, `tax:<year>`, and `neu`
- create those Paperless references automatically if they do not exist yet

## OCR and Automatic Recognition

There is currently no local OCR pipeline and no AI-based metadata extraction inside this app.

What exists today:

- user-entered metadata is stored reliably
- Paperless-NGX can provide OCR and search indexing on its side once documents are uploaded there
- the app can derive some metadata back from Paperless document type, tags, and correspondent fields

What does not exist yet:

- automatic extraction of amount, issuer, or date from file contents
- automatic local category classification from OCR text
- inbox review workflow for uncertain detections

## Tech Stack

- Next.js 16
- React 19
- MUI 7
- Better Auth
- SQLite
- TypeScript

## Getting Started

### Prerequisites

- Node.js 25 or newer recommended
- npm

### Install

```bash
npm install
```

### Configure environment

Copy the example environment file and adjust values as needed:

```bash
cp .env.example .env.local
```

Available variables:

```env
BETTER_AUTH_SECRET=change-me-to-a-long-random-secret
BETTER_AUTH_URL=http://localhost:3000
PAPERLESS_URL=http://localhost:8000
PAPERLESS_TOKEN=replace-with-paperless-token
```

Notes:

- If `PAPERLESS_URL` and `PAPERLESS_TOKEN` are omitted, the app runs in local mode.
- For anything beyond local testing, replace `BETTER_AUTH_SECRET` with a long random secret.

### Run in development

```bash
npm run dev
```

Open:

- `http://localhost:3000/sign-in`

## Available Scripts

- `npm run dev` starts the development server
- `npm run build` creates a production build
- `npm run start` starts the production server
- `npm run lint` runs ESLint
- `npm run lint:fix` runs ESLint with autofix
- `npm test` runs the regression tests

## Testing

The project currently includes regression tests for document storage behavior:

- per-user isolation in local mode
- preventing updates to another user's local document
- metadata persistence on upload
- filename sanitization

Run tests with:

```bash
npm test
```

## Project Structure

```text
src/
  app/
    api/
  components/
  lib/
  theme/
data/
public/uploads/
tests/
```

Important files:

- `src/lib/auth.ts`
- `src/lib/session.ts`
- `src/lib/document-store.ts`
- `src/app/api/uploads/route.ts`
- `src/app/api/documents/route.ts`
- `src/app/api/export/elster/route.ts`
- `src/components/auth/AuthScreen.tsx`
- `src/components/app/AppDashboard.tsx`

## Current Limitations

- No local OCR or AI-based extraction yet
- No background job system
- No admin UI for managing users or storage
- Paperless-backed documents are currently treated as a shared Paperless source; the per-user isolation fix currently applies to local storage
- Some local verification artifacts may still exist in `data/auth.sqlite` or `public/uploads`

## Recommended Next Steps

Before calling this a stable first release, the next useful improvements would be:

1. Add an inbox/review state for newly uploaded documents.
2. Add local OCR or external extraction for automatic metadata suggestions.
3. Improve Paperless synchronization and ownership semantics.
4. Add route-level integration tests for auth and uploads.
5. Add delete/archive flows for local documents and uploaded files.

## Development Notes

This repository currently favors low-friction local development:

- SQLite for auth instead of a separate database service
- JSON files for local document metadata
- direct filesystem storage for uploaded files

That makes the project simple to run locally, but it also means some parts should eventually be replaced if the app grows into a multi-user production system.
