# Shared content synchronization

Published and editable content is stored in Cloudflare Workers KV. The public
site reads the `content:published` snapshot during server rendering and from
`GET /api/content`; the complete document is returned only to an administrator
who sends the `PN_ADMIN_PASSWORD` secret. DEV mode only opens the editor and
does not authorize writes.

## Cloudflare configuration

`wrangler.jsonc` binds `PN_CONTENT_KV` to the existing namespace
`5d40f6dcd3594aa3855ac7a1c9327d53`. Set `PN_ADMIN_PASSWORD` as a Worker secret
in the Cloudflare environment used for deployment:

```powershell
npm.cmd exec -- wrangler secret put PN_ADMIN_PASSWORD
```

Do not place the production password in Wrangler config, Git, a public
environment variable, or browser storage. No R2 bucket is used.

## Content, revisions, and images

The latest snapshot is stored at `content:published`; successful revisions are
retained at `content:versions:<revision>`. Small images (up to 8 MiB each) are
stored as content-hash-addressed values under `media:<id>:<sha256>`. API
responses disable browser and HTTP intermediary caching, and KV reads omit an
additional cache TTL. KV is eventually consistent, so a recent update can take
time to appear in another location. Saves check the submitted base revision
and verify the visible head before writing; stale revisions are rejected with
HTTP 409 when visible to that Worker.

KV does not provide atomic compare-and-swap. Therefore simultaneous requests
that reach different KV locations before replication cannot be guaranteed a
strict global lock; clients should reload after a conflict and verify the
returned revision after saving.

The admin password authorizes full-document reads and writes. Public snapshots
omit unpublished entries and unreferenced images. The local `pink-noise-content-v1`
and recovery keys are retained for offline draft recovery; they are never
automatically loaded over the shared public content. Use **Recover this PC's
draft** or import/export JSON to explicitly recover and reapply local work.
