# src/v2

- src/v2 is the unpublished REVVIN 2.0 demo: mounted only by the shouldMountV2 gate in src/main.tsx on preview/local hosts, with its own router, scoped .v2 styles, fixtures and in-memory state; never import v1 code, storage, network or tracking into it, or add it to App.tsx, prerender or sitemap. Why: it must stay isolated and fail closed on the published site.
- index.html adds the Google tag through the inline #google-tag-loader, which skips /v2-preview paths, and Discover keeps typed search text in history state, not the URL; never add a markup script src for measurement. Why: demo paths must make no measurement request.
