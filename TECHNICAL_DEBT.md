# ILS Egypt — Technical Debt

Living register of deliberately deferred work. Add a stable ID, priority, status, affected files, reason, risk and acceptance criteria for each item. Keep resolved entries with the resolving commit. Priority is provisional until production data and behavior are verified. Do not store credentials or customer data here.

## Open items

### TD-001 — Audit legacy CMS URL formats (High)
- **Status:** Open / verification required before production rollout.
- **Scope:** `src/utils/staticLinkPages.js`, `src/utils/mediaUrl.js`, CMS Link and image fields.
- **Reason:** The production database and deployment configuration were not included in the frontend archive. New validation rejects protocol-relative, ambiguous normalized paths, unsupported schemes, URL credentials and backslashes. Do not bulk-rewrite stored URLs or add exceptions without evidence.
- **Risk:** Previously accepted nonstandard URLs may stop working; frontend-only validation cannot establish whether external content is trustworthy.
- **Acceptance:** Read-only inventory of existing URL formats; test legacy and new links/images in local, preview and staging environments; coordinate any necessary data correction with backend owner before deployment.

### TD-002 — Context-specific image preview policy (Medium)
- **Status:** Deferred.
- **Scope:** `mediaUrl.js`, `RichTextEditor.jsx`, CMS preview/rendering.
- **Reason:** Preserve existing `blob:` and `data:image/*` support; do not restrict image MIME subtypes or require same-origin blob URLs until actual preview workflows and existing stored content are verified. Image-only usage is not a general-purpose URL safety guarantee.
- **Risk:** Broad image URL acceptance permits untrusted remote image requests and potentially oversized inline data; MIME labels do not verify actual bytes.
- **Acceptance:** Inventory preview flows, separate temporary previews from persisted media if justified, validate uploads server-side, and test raster/SVG formats and image cropping without breaking existing CMS pages.

### TD-003 — Network error fallback for hero images (Medium)
- **Status:** Deferred.
- **Scope:** `SharedCmsPageHero.jsx`, `PriorityHeroImage.jsx` and other hero consumers.
- **Reason:** Stage 2 only falls back when a URL is empty or rejected; no changes to image load/error state, skeleton or preload behavior. A global runtime fallback requires visual and performance regression tests.
- **Risk:** Valid URL returning 404, network error or corrupt image can still produce a missing hero.
- **Acceptance:** Test 404, corrupt files, slow requests, route changes, fallback failure and LCP; avoid retry loops and unnecessary requests.

### TD-004 — HTML image normalization (Medium)
- **Status:** Deferred.
- **Scope:** `cleanHtmlImages()` and CMS rendering pipelines.
- **Reason:** Existing regex-based HTML rewriting is retained to avoid changing serialization and layout metadata during URL hardening. It can match non-image src attributes and is not a sanitizer. Stage 1 HTML sanitization remains mandatory at render sinks.
- **Risk:** Inconsistent normalization of unusual HTML or src attributes. Empty rejected image URLs may render broken images.
- **Acceptance:** Review actual stored markup; if needed use a focused inert DOM transformation for image attributes, preserve CMS metadata and re-sanitize final output; verify v1/v2 and news rendering.

### TD-005 — Server-side URL and upload enforcement (High)
- **Status:** Deferred / backend coordination.
- **Scope:** CMS API validation, upload endpoints, production security headers.
- **Reason:** This stage is frontend-only. No changes to backend, database, CSP or permitted external domains without coordinating contracts and deployment.
- **Risk:** Frontend checks can be bypassed by direct API calls; unsafe values may remain in storage or be consumed by other clients.
- **Acceptance:** Agree server-side URL and file policy, review existing content, test API rejection and staging rollout; evaluate CSP in report-only mode first.

### TD-006 — Performance follow-up (Medium)
- **Status:** Deferred to performance workstream.
- **Scope:** CMS hero images, fonts and large dashboard chunks.
- **Reason:** Responsive hero variants, font preload and chunk restructuring are outside security stage 2 and need separate measurements.
- **Acceptance:** Measure identical mobile/desktop routes before and after each isolated change; preserve visual quality, CMS editing, and route behavior.
