# lib/

Non-visual helpers shared by features: the API client generated from
`api/openapi.yaml`, money and date formatting, the Supabase client, and
`storage/` (the only code allowed to touch browser storage).

Imports nothing from `features/`, `ds/` or `app/`.
