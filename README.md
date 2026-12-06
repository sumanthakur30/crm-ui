# crm-ui

Minimal Angular 16 UI for SugamFlow CRM (Phase 2).

## Run

```bash
cd D:\sugamFlow\crm-ui
npm start
```

Opens on **http://localhost:4500** and proxies `/api` → `http://localhost:8095`.

## Features

- Set `X-Tenant-Id` (persisted in localStorage)
- Bootstrap workspace with industry template (GENERIC / EDUCATION / RETAIL / MEDICAL_DISTRIBUTOR)
- **Leads** — create, import CSV/XLSX, Kanban/list, assign, notes, convert to deal
- **Deals** — opportunities on the OPPORTUNITY pipeline with stage moves
- **Quotes** — GST quotation (CGST+SGST vs IGST), share text, mark sent / accept

Requires `crm-service` on port 8095 (profile `local`).

## CI

GitHub Actions (`.github/workflows/ci.yml`) on push/PR:

```bash
npm ci
npm run build
npm test -- --browsers=ChromeHeadless --watch=false
```

After `crm-service` is running locally, optional API smoke (status + workspace bootstrap):

```bash
curl -sS http://localhost:8095/api/v1/crm/status | jq .
curl -sS -X POST http://localhost:8095/api/v1/crm/workspaces/bootstrap \
  -H 'Content-Type: application/json' -H 'X-Tenant-Id: demo-crm' \
  -d '{"name":"Smoke workspace","templateCode":"GENERIC"}' | jq .
```

Full retail pilot flow: `crm-service/scripts/pilot-smoke.ps1` (PowerShell).
