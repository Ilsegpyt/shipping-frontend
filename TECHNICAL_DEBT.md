# ILS Egypt — Technical Debt

Living register of deliberately deferred work. Add a stable ID, priority, status, affected files, reason, risk and acceptance criteria for each item. Keep resolved entries with the resolving commit. Priority is provisional until production data and behavior are verified. Do not store credentials or customer data here.

## Open items

### TD-001 — Audit legacy CMS URL formats (High) — [Backend Review Required]
- **Status:** Open / verification required before production rollout.
- **Scope:** `src/utils/staticLinkPages.js`, `src/utils/mediaUrl.js`, CMS Link and image fields.
- **Reason:** The production database and deployment configuration were not included in the frontend archive. New validation rejects protocol-relative, ambiguous normalized paths, unsupported schemes, URL credentials and backslashes. Do not bulk-rewrite stored URLs or add exceptions without evidence.
- **Risk:** Previously accepted nonstandard URLs may stop working; frontend-only validation cannot establish whether external content is trustworthy.
- **Acceptance:** Read-only inventory of existing URL formats; test legacy and new links/images in local, preview and staging environments; coordinate any necessary data correction with backend owner before deployment.

### TD-002 — Context-specific image preview policy (Medium) — [Backend Review Required]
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

### TD-005 — Server-side URL and upload enforcement (High) — [Backend Review Required]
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

## Operations dashboard — deferred security work

Decision (2026-12-08): Defer Stage 3 and all Operations dashboard-specific changes (FTL, Airport, Ocean Transport, Customs Clearance and related import/export, forms and rendering). Shared utilities must not change Operations behavior without dedicated regression testing. Continue non-Operations security work. Deferred risks remain open; this is not security clearance for production.

### TD-007 — Operations DOM injection (High) — [Backend Review Required]
- **Status:** Deferred by project owner; Stage 3 not completed.
- **Scope:** `ftlEngine.js`, `ftlDashboardEngine.js`, other Operations renderers.
- **Reason:** Avoid changes to tightly coupled rendering and business logic in this workstream.
- **Risk:** Unescaped dynamic dashboard insights, Excel headers, sheet/file names, quality reports and tooltip values may be interpreted as HTML.
- **Acceptance:** Trace untrusted data to sinks; apply context-specific escaping or safe DOM APIs; test malicious and legitimate values, Arabic/English, filters and editable tables.

### TD-008 — Inline event handlers and legacy rendering (High) — [Backend Review Required]
- **Status:** Deferred.
- **Scope:** Operations engines and interactive templates.
- **Reason:** Broad DOMPurify or handler replacement could break existing interactions.
- **Risk:** Dynamic event-handler contexts and legacy HTML templates complicate injection prevention and CSP adoption.
- **Acceptance:** Audit handler inputs, migrate incrementally, test all interactive workflows and CSP compatibility.

### TD-009 — Operations print, email and Excel import/export security (High) — [Backend Review Required]
- **Status:** Deferred / review required.
- **Scope:** Operations report generation, print/email HTML and spreadsheet workflows.
- **Reason:** Preserve existing report formats and business mappings.
- **Risk:** Potential HTML injection, formula injection and unsafe file processing; extent not yet verified.
- **Acceptance:** Review each output context and upload contract; test formulas, filenames, malformed files, legitimate negative numbers and report formatting.

### TD-010 — Legacy Operations backup files (Low)
- **Status:** Deferred.
- **Scope:** Operations `.backup` source files.
- **Reason:** Confirm ownership and usage before removal.
- **Risk:** Stale duplicated code can confuse maintenance and security audits.
- **Acceptance:** Verify no references or deployment dependency; remove in a separate commit if approved.

### TD-011 — Operations integration and regression coverage (High) — [Backend Review Required]
- **Status:** Deferred.
- **Scope:** FTL, Airport, Ocean Transport and Customs Clearance dashboards.
- **Reason:** Dedicated fixtures and workflow tests are needed before security refactoring.
- **Risk:** Changes could disrupt shipments, calculations, data entry, permissions or reporting.
- **Acceptance:** Establish representative test data and cover CRUD, filters, calculations, import/export, permissions and rendering before changes.

### TD-012 — Operations forms, files and authorization review (High) — [Backend Review Required]
- **Status:** Deferred / future dedicated review; not a confirmed vulnerability finding.
- **Scope:** Operations-specific forms, uploads, API interactions and role/permission enforcement.
- **Reason:** Explicit scope exclusion for current security workstream.
- **Risk:** Client-side checks alone cannot enforce authorization or validate untrusted files.
- **Acceptance:** Inventory workflows and server contracts, review validation and authorization with backend owner, test in staging. Record additional concrete findings here as they are discovered.

## Stage 4 — non-Operations forms and uploads

### TD-013 — Confirm server-side upload contracts and content verification (High) — [Backend Review Required]
- **Status:** Open / backend coordination; extends TD-005.
- **Scope:** Recruitment CV and CMS image upload (including cropped images).
- **Reason:** Frontend metadata checks are usability checks, not trustworthy content verification. Backend source/contracts for this revision were not supplied. No new image size limit, format allowlist or SVG prohibition imposed.
- **Risk:** Spoofed MIME/extension, malicious file content, excessive uploads and unsafe serving policies remain possible unless enforced by the server.
- **Acceptance:** Confirm server limits, validate signatures and decoded content, review SVG/active-content handling, storage and serving headers, access control and malware scanning; test direct API requests and valid legacy formats.

### TD-014 — Form validation and submission contract alignment (Medium) — [Backend Review Required]
- **Status:** Deferred / review required.
- **Scope:** Public forms, authentication, customer/user administration outside Operations.
- **Reason:** Preserve current required fields, phone rules, API mappings and password policies until current server DTOs are confirmed. Public quote and agent submit handlers do not visibly guard concurrent submissions.
- **Risk:** Inconsistent client/server constraints, duplicate requests; client-side validation cannot enforce authorization or rate limits.
- **Acceptance:** Review server DTOs, idempotency/rate limits and existing loading behavior; add focused regression tests and avoid shared changes affecting Operations (TD-012).

### TD-015 — Minimize sensitive form error logging (Medium) — [Backend Review Required]
- **Status:** Open / coordinate with authentication and final security review.
- **Scope:** Public recruitment/contact form handlers and API error logging.
- **Reason:** Existing handlers log raw errors and sometimes response data; audit logging consumers before changing diagnostics.
- **Risk:** Error objects may include submitted personal information or request metadata.
- **Acceptance:** Keep user-facing field errors, avoid logging payloads/tokens/PII, use safe diagnostic summaries and test error handling.

## Stage 5 — authentication and token storage

Decision (2026-12-08): Stage 5 is deferred in full. Its code changes were initially stashed (stage5-auth-diagnostics) and HEAD returned to 72b8370. The developer subsequently dropped that stash at the project owner's request. Authentication diagnostics are not retained in that stash or in the working tree. The impersonation loop reproduced on both the pre-Stage-5 branch and the develop baseline, as reported by the developer. Its root cause remains unverified. No authentication, token, permission or Operations code changes are authorized in this workstream.

### TD-016 — Secure impersonation token storage (High) — [Backend Review Required]
- **Status:** Deferred / open.
- **Scope:** AuthContext.jsx, authService.js, impersonation and refresh endpoints.
- **Reason:** Original privileged tokens are stored in sessionStorage; changing storage alone risks breaking impersonation restoration.
- **Risk:** JavaScript-accessible privileged credentials may be exposed by same-origin injection.
- **Acceptance:** Agree a server-managed restoration design; verify refresh, reload, expiry, end impersonation, logout and audit records.

### TD-017 — Refresh token queue failure handling (High) — [Backend Review Required]
- **Status:** Deferred / open.
- **Scope:** src/services/api.js.
- **Reason:** Failure clears refreshSubscribers without settling queued promises; shared interceptor changes are deferred to protect Operations.
- **Risk:** Queued requests can remain pending until navigation; retry behavior may vary.
- **Acceptance:** Agree refresh failure semantics with backend; reject all queued promises and test concurrent 401s, failures and logout in all portals.

### TD-018 — 401 and 403 authorization handling (High) — [Backend Review Required]
- **Status:** Deferred / open.
- **Scope:** src/services/api.js and authorization endpoints.
- **Reason:** All 403 responses currently trigger login redirection. Backend deactivation and permission contracts are unverified.
- **Risk:** Valid sessions may be interrupted on permission denial.
- **Acceptance:** Document status/error codes, test forbidden vs deactivated vs expired sessions, and preserve access enforcement.

### TD-019 — Authentication session cleanup (Medium)
- **Status:** Deferred / open.
- **Scope:** src/auth/AuthContext.jsx.
- **Reason:** sessionStorage.clear() removes unrelated keys; ownership of all keys is not established.
- **Risk:** Unrelated portal state may be lost or stale session keys may survive a poorly scoped replacement.
- **Acceptance:** Inventory keys and owners; test logout and impersonation across tabs and all portals before targeted cleanup.

### TD-020 — Refresh cookie security and CSRF review (High) — [Backend Review Required]
- **Status:** Deferred / open.
- **Scope:** Refresh, login and logout backend endpoints; deployment settings.
- **Reason:** Frontend uses credentialed requests; actual server cookie attributes and CSRF controls have not been verified.
- **Risk:** Cookie misuse, CSRF or refresh replay risk depends on server configuration.
- **Acceptance:** Verify HttpOnly, Secure, appropriate SameSite, scope, expiry, rotation/revocation, CORS and CSRF protection in staging.

### TD-021 — Authentication integration tests (High) — [Backend Review Required]
- **Status:** Deferred / open.
- **Scope:** AuthContext.jsx, authService.js, api.js and backend identity endpoints.
- **Reason:** No end-to-end evidence for all roles and failure paths; shared auth changes affect Operations.
- **Risk:** Regressions in session recovery, permissions or impersonation may go undetected.
- **Acceptance:** Test all roles, login failures, refresh concurrency, expiry, logout, impersonation restoration and unauthorized API access in staging.

### TD-022 — Impersonation infinite redirect loop (High) — [Backend Review Required]
- **Status:** Open / deferred by project owner; functional regression reported.
- **Scope:** `src/auth/AuthContext.jsx`, `src/services/api.js`, internal dashboard and backend identity/authorization endpoints.
- **Evidence:** Developer reported repeated login/dashboard navigation after impersonation and a GET `/api/customers/?pageNumber=1&pageSize=1` returning 403. The issue persisted after stashing Stage 5 and on the develop baseline. The interceptor treats all 403 responses as deactivation (TD-018); this is a plausible loop amplifier, not a verified root cause.
- **Risk:** Impersonation may be unusable; repeated requests and session redirects can disrupt work. Do not bypass authorization to resolve the symptom.
- **Acceptance:** Reproduce with the same account/customer and backend revision; inspect the first failed request, session identity, role mapping, and backend policy; distinguish permission denial from deactivation; verify stable customer dashboard, refresh, end impersonation, logout and denial of unauthorized access across portals.

### TD-023 — Dashboard permission and token synchronization (High) — [Backend Review Required]
- **Status:** Open / investigation deferred; linked to TD-022.
- **Scope:** Internal dashboard customer-list request, route guards, impersonation context and backend customer authorization.
- **Reason:** A customer-list request returned 403 during the reported loop. The active identity, route and permission contract at that instant have not been verified.
- **Risk:** Incorrect dashboard selection or stale identity/permission state may lead to forbidden requests or broken navigation.
- **Acceptance:** Trace route selection and request initiation during identity transitions, confirm token identity and permission contracts without recording secrets, verify correct dashboard access and retain server authorization.

### TD-024 — Safe authentication diagnostic logging (High)
- **Status:** Deferred / Stage 5 patch canceled; stash dropped, not applied.
- **Scope:** Login, ForgotPassword, ResetPassword, ActivateAccount, AuthContext and authService; coordinate broader logging policy under TD-015.
- **Risk:** Raw Axios error objects may expose request bodies, credentials, authorization headers or personal data in application logs.
- **Acceptance:** Develop and review any future diagnostic changes in isolation; log operation and status without payloads or tokens; preserve user-facing errors and test authentication flows against a known-good baseline. Browser Network visibility is unaffected.

## Stage 6 — spreadsheet injection review

Decision (2026-12-08): Static inventory of the supplied frontend archive at 72b8370 found spreadsheet generation/import confined to FTL/Airport, Ocean Transport and Customs Clearance (including finance). No spreadsheet workflow was identified outside Operations. Stage 6 is deferred in full under the existing scope exclusion; no source or dependency changes were made. This inventory does not establish safety of spreadsheet files or unprovided backend exports.

### TD-025 — Operations spreadsheet formula and clipboard injection review (High) — [Backend Review Required]
- **Status:** Deferred with Operations; extends TD-009.
- **Scope:** `src/pages/internal/operations/FtlAirport/engine/ftlEngine.js`, `src/pages/internal/operations/OceanTransport/tptEngine.js`, `src/pages/internal/operations/OceanTransport/components/ExportExcelModal.jsx`, `src/pages/internal/customsClearance/lib/exporters.js`, `fclExportHelper.js`, `financeExportHelper.js`; any related backend spreadsheet endpoints.
- **Evidence:** Spreadsheet imports/exports use xlsx, xlsx-js-style and ExcelJS. FTL also writes CSV/plain-text/HTML clipboard formats. Presence of these APIs alone does not prove formula injection.
- **Risk:** Untrusted spreadsheet/clipboard values may be interpreted as formulas in some output formats or consumers; broad escaping could corrupt legitimate numbers, text and intentional formulas.
- **Acceptance:** Inventory output cell types and clipboard/CSV contexts; verify untrusted strings remain text, preserve valid negative numbers and intended formulas, test malformed inputs and representative reports in supported spreadsheet applications; review any server-generated files with backend owner. Do not change shared libraries or Operations workflows without dedicated regression coverage.

## Stage 7 — dependency and secrets review (deferred)

Decision (2026-12-08): No dependency updates, package removals or lockfile changes authorized. The developer's npm audit reported 20 findings (1 critical, 9 high, 10 moderate); npm audit --omit=dev reported 14 (7 high, 7 moderate). These counts are audit findings, not confirmed exploitable application vulnerabilities. Secrets review remains unperformed.

### TD-026 — Dependency security remediation (High; critical audit finding)
- **Status:** Deferred / open.
- **Evidence:** Reported cross-spawn (critical), brace-expansion, follow-redirects, react-router, source-map-js, unzipper, vite, xlsx and zod (high), plus moderate findings including glob, minimatch and uuid. Review actual dependency paths and runtime reachability; Vite may be listed as non-dev despite primarily serving build/development functions.
- **Acceptance:** Review compatible targeted updates and lockfile changes, verify build and regression tests, repeat both audit commands. No forced audit fixes or broad upgrades. Keep spreadsheet dependencies deferred with Operations; the reported forced fix proposes a breaking exceljs@1.7.0 change and xlsx has no fix in the reported registry audit.

### TD-027 — Secrets and environment configuration review (High) — [Backend Review Required]
- **Status:** Deferred / open; no secrets scan completed.
- **Acceptance:** Inventory client-exposed environment variables, tracked configuration and repository history without copying secret values into logs. Coordinate server configuration, secret storage and rotation with backend/deployment owner if exposure is confirmed.

## Stage 8 — final verification

- Local frontend security merge completed at `2593e7e` on `develop`; 61 automated tests and the production build passed. Subsequent GEO merge `c59ce33` on `develop` passed all 95 automated tests (61 existing + 34 SEO/GEO) and the production build. Full production and role-specific integration verification remain open.
- TD-022 impersonation redirect loop remains open and was reported on develop as well; not a security-stage regression in the tested comparison. Do not declare impersonation passed or production readiness established.
- No runtime source-code changes or dependency updates in this documentation step.

## SEO, GEO and AEO — deferred improvements

Decision (2026-12-09): GEO agreed scope merged locally into `develop` at `c59ce33`. AEO was a read-only technical audit of Home, Sea Freight, Container Types and News Details; no runtime source, CMS content, database, API, UI or rendering changes were made. No additional dependencies are authorized. Preserve current business logic, functionality, performance and Operations exclusions. Findings below are local observations or future review items, not proof of production indexing or AI citation behavior.

### TD-028 — Initial HTML content availability / public-page pre-rendering (High) — [Deployment Review Required]
- **Status:** Deferred / study only.
- **Scope:** `index.html`, public React routes, CMS delivery and build/deployment pipeline.
- **Evidence:** Local preview response for `/solutions/sea-freight` contains general company metadata and an empty root; the rendered main content contains 2,188 characters and one JSON-LD script. The application currently uses client-side rendering (CSR).
- **Reason:** Pre-rendering or SSR would change the current rendering/delivery architecture; no such change is authorized.
- **Risk:** Consumers that do not execute JavaScript or cannot retrieve CMS data may miss page content and structured data.
- **Acceptance:** Establish actual production crawler behavior before selecting an approach; evaluate public-only pre-rendering separately if justified; preserve identical visible content, private-route isolation, CMS updates, canonical URLs, caching, security and existing performance. No bot-only content or migration to a new framework without approval.

### TD-029 — Page-specific initial metadata (High) — [Deployment Review Required]
- **Status:** Deferred; related to TD-028.
- **Scope:** `index.html`, `src/seo/Seo.jsx`, `src/seo/seoConfig.js`, `src/seo/seoUtils.js`, public route delivery.
- **Evidence:** Sea Freight has a generic company title/description and social preview in its initial HTML; the page-specific title and production canonical appear after JavaScript execution. The GEO fallback metadata is already implemented.
- **Reason:** Generating route-specific initial metadata requires an additional build or delivery mechanism; preserve the existing SEO logic.
- **Risk:** Non-rendering crawlers and social preview clients may receive generic metadata rather than page-specific information.
- **Acceptance:** Reuse approved page metadata without extra per-visit API requests; verify initial and rendered titles, descriptions, canonical and social tags across representative public routes; preserve private-page noindex behavior and existing asset loading.

### TD-030 — Dynamic sitemap and individual news discovery (Medium) — [Backend Review Required]
- **Status:** Deferred / retain static sitemap.
- **Scope:** `public/sitemap.xml`, `public/robots.txt`, public CMS page and news routes.
- **Evidence:** The reviewed static sitemap contains 32 public URLs matching the existing public SEO configuration; individual news URLs and automatically discovered new CMS pages are absent.
- **Reason:** Automatic sitemap generation requires additional logic and agreement on publication and canonical routing contracts.
- **Risk:** New public content may not be discovered promptly; manually maintained URLs may become stale.
- **Acceptance:** Define published, indexable canonical URLs with the backend/deployment owner; include eligible news and CMS pages, exclude private/draft/duplicate URLs, avoid fabricated lastmod values and additional per-visit API calls; validate XML and actual page resolution before submitting the production sitemap. A manual update remains an option if separately approved.

### TD-031 — Context-aware heading hierarchy (Medium)
- **Status:** Deferred / no rendering changes authorized.
- **Scope:** `StructuredAboutContent.jsx`, dynamic CMS block/card renderers, `.dynamic-block-title`, `.dynamic-card-title` and associated styles.
- **Evidence:** Sea Freight renders one H1, no H2 and four H3 elements inside main; Container Types uses the same dynamic block title class under an existing H2. Home has one H1, five H2 and 21 H3 elements in main; the sampled news article has one H1.
- **Reason:** A global H3-to-H2 replacement could damage valid heading hierarchies. Context-sensitive levels require a rendering decision.
- **Risk:** Skipped or inappropriate heading levels can reduce structural clarity and accessibility; no direct ranking impact has been established.
- **Acceptance:** Audit section/card/block nesting across CMS layouts and news; preserve text, ordering, CSS appearance, editing and API mappings; test heading hierarchy and accessibility without changing unrelated rendering or Operations workflows.

### TD-032 — Long text inside heading elements (Low)
- **Status:** Deferred / CMS content frozen.
- **Scope:** Container Types and dynamic CMS headings.
- **Evidence:** Two H3 elements in the sampled Container Types page contain extended text resembling paragraph content.
- **Reason:** Reclassifying or splitting these strings could change approved CMS content or its presentation.
- **Risk:** Long headings can make navigation and content structure less clear.
- **Acceptance:** Review the original fields and intended semantics with the content owner; only after approval separate headings from descriptive paragraphs where appropriate; preserve wording and appearance unless specifically authorized. No automatic content rewrite.

### TD-033 — Footer heading hierarchy (Low)
- **Status:** Deferred / review only.
- **Scope:** Website footer and shared public layout.
- **Evidence:** Sea Freight contains two H3 elements outside main: Navigation and Contact.
- **Reason:** Footer headings require evaluation in their own landmark and across public pages; no global heading replacement is authorized.
- **Risk:** Potential inconsistency in page-wide heading navigation; the observed H3 elements alone do not establish an accessibility failure.
- **Acceptance:** Review footer semantics and accessible navigation with representative pages and assistive technology; preserve layout, links, styling and behavior if a change is approved.

### TD-034 — Contextual internal linking (Medium)
- **Status:** Deferred / CMS content frozen.
- **Scope:** Public CMS service pages, related services/resources and existing navigation.
- **Evidence:** Sea Freight has only Home and Solutions breadcrumb links inside main; contextual links were not identified in that sample. Existing site-wide navigation is not included in this count.
- **Reason:** Adding contextual links would change approved page content.
- **Risk:** Related information may be less readily discoverable through in-content navigation.
- **Acceptance:** Inventory existing crawlable links and canonical destinations; obtain content-owner approval before adding relevant contextual links; preserve CMS URL validation and avoid duplicate, misleading or broken links.

### TD-035 — Direct answers and FAQ content (Medium)
- **Status:** Deferred / CMS content frozen.
- **Scope:** Public service, resource and company pages.
- **Reason:** AEO content optimization requires content-owner approval; the current audit deliberately did not add, remove or rewrite CMS text.
- **Risk:** Existing content may not directly answer common customer questions; content accuracy and completeness have not been comprehensively assessed.
- **Acceptance:** If approved, inventory real customer questions, verify answers with service owners, use existing CMS fields and semantic structure, and publish only accurate visible content. Do not add hidden answers, unsupported claims or FAQ schema solely for ranking purposes.

### TD-036 — Production search and answer-engine verification (High) — [Deployment Review Required]
- **Status:** Open / post-deployment verification.
- **Scope:** Production public pages, robots/sitemap, metadata, structured data, search indexing and answer-engine citations.
- **Reason:** GEO and AEO checks were performed locally; production crawler access, rendered content and actual search/AI visibility have not been verified. The current wildcard robots rule allows crawling generally; training-crawler policy remains a separate owner decision.
- **Risk:** Deployment, crawler capabilities, indexing directives or content delivery may prevent discovery despite passing local tests.
- **Acceptance:** Verify production HTTP responses, robots/sitemap, canonical URLs, public/private indexability, metadata and structured data; review search-console and crawler evidence where available; establish representative query/citation measurements over time. Confirm any training-crawler policy with the owner. Do not treat robots.txt as access control or guarantee indexing, rankings or AI citations.

### TD-037 — Unauthenticated refresh 401 during public-page audits (Medium) — [Backend Review Required]
- **Status:** Open / observation; deferred with authentication.
- **Scope:** `src/auth/AuthContext.jsx`, `src/services/api.js`, refresh endpoint and public-page session recovery.
- **Evidence:** Logged-out local Lighthouse comparisons reported `/api/auth/refresh` returning 401 on both pre-GEO and GEO builds, with Best Practices score 96. This is not established as a GEO regression or a security defect.
- **Reason:** Session recovery and interceptor changes are outside current scope and may affect shared portal/Operations behavior. Related to TD-017, TD-018, TD-020 and TD-021.
- **Risk:** Expected or unnecessary refresh failures may create console noise or extra work; actual behavior and impact require verification.
- **Acceptance:** Confirm expected unauthenticated refresh contract with backend owner; distinguish absent, expired and invalid sessions; verify logged-in/out behavior, concurrency, permission enforcement and all affected portals before any change. Do not suppress errors merely to improve Lighthouse scores.

## SEO/GEO/AEO local verification record

- GEO commits: `ed094e7` (initial metadata), `b35bfeb` (organization structured data), `26c45cc` (34 SEO/GEO regression tests); merge `c59ce33` into local `develop`.
- Final build at merge: Vite 8.2.2, 2,435 modules, 1.34 s, 95/95 tests passed. Main JS gzip 86.47 kB before GEO and 86.56 kB after (+0.09 kB); main CSS 141.76 kB and hero video 9,504.66 kB unchanged. Existing large-chunk warning remains under TD-006.
- Matched logged-out mobile quick check (one run per page per branch, as reported): Home LCP 3.687 s to 3.622 s; News Details LCP 5.370 s to 5.348 s. No material regression identified in this limited sample. This does not establish field Core Web Vitals or production performance.
- AEO audit: Sea Freight rendered Service and BreadcrumbList nodes, a production canonical and readable main content. Heading hierarchy and contextual-link limitations are recorded above. Presence of schema types is not a complete schema validation.
- No additional AEO code changes or CMS edits; no new runtime dependencies or API requests. No production push/deployment is established by these records. No new GEO/AEO implementation is authorized by this register.

## Backend review index

These entries require backend or deployment-owner coordination; they are review requests, not confirmed backend vulnerabilities. Operations entries remain deferred. See the original IDs for full acceptance criteria.

| ID     | Backend review required                                                              | Scope                         |	Priority |
| ------ | ------------------------------------------------------------------------------------ | ----------------------------- | -------- |
| TD-001 | CMS stored URL inventory and deployment routing                                      | Shared / non-Operations       | High     |
| TD-002 | Upload policy and persisted media contracts                                          | Shared / non-Operations       | Medium   |
| TD-005 | Server URL/upload validation and security headers                                    | Shared / non-Operations       | High     |
| TD-007 | Operations data trust boundaries; deferred with Operations                           | Deferred — Operations         | High     |
| TD-008 | CSP coordination; deferred with Operations                                           | Deferred — Operations         | High     |
| TD-009 | Report/email generation and spreadsheet upload contracts; deferred                   | Deferred — Operations         | High     |
| TD-011 | Operations integration fixtures and API contracts; deferred                          | Deferred — Operations         | High     |
| TD-012 | Operations validation and authorization; deferred                                    | Deferred — Operations         | High     |
| TD-013 | File signatures, size limits, serving and access control                             | Shared / non-Operations       | High     |
| TD-014 | DTO constraints, rate limits and idempotency                                         | Shared / non-Operations       | Medium   |
| TD-015 | Coordinate server logging and PII handling                                           | Shared / non-Operations       | Medium   |
| TD-016 | Impersonation token lifecycle and privileged session restoration                     | Shared / non-Operations       | High     |
| TD-017 | Refresh failure contract; frontend queue fix also needed                             | Shared / non-Operations       | High     |
| TD-018 | Distinguish forbidden, deactivated and expired sessions                              | Shared / non-Operations       | High     |
| TD-020 | Cookie flags, refresh rotation, revocation and CSRF                                  | Shared / non-Operations       | High     |
| TD-021 | Authentication integration and authorization regression tests                        | Shared / non-Operations       | High     |
| TD-022 | Reproduce impersonation loop; verify identity and authorization contract             | Shared authentication         | High     |
| TD-023 | Dashboard route, identity and customer permission synchronization                    | Shared authentication         | High     |
| TD-025 | Spreadsheet/clipboard trust boundaries and any server-side exports/imports           | Deferred — Operations         | High     |
| TD-027 | Server configuration, secret storage and rotation if exposure is confirmed           | Shared / deployment           | High     |
| TD-028 | Public-page pre-rendering feasibility and delivery architecture                      | Public / deployment           | High     |
| TD-029 | Route-specific initial metadata delivery                                             | Public / deployment           | High     |
| TD-030 | Published CMS/news canonical URL inventory and sitemap generation                    | Public / backend / deployment | Medium   |
| TD-036 | Production crawler access, indexing and verification                                 | Public / deployment           | High     |
| TD-037 | Unauthenticated refresh contract and session recovery; deferred with authentication  | Shared authentication         | Medium   |


## Frontend & Content Review Index

These entries primarily require frontend or content-owner review.
Operations and authentication restrictions remain applicable.
CMS content changes require explicit project-owner approval.

| ID     | Frontend review required                   | Scope                   |	Priority |
| ------ | ------------------------------------------ | ----------------------- | -------- |
| TD-003 | Network error fallback for hero images     |   Public / Frontend     | Medium   |
| TD-004 | HTML image normalization                   | 	CMS / Frontend        | Medium   |
| TD-006 | Performance follow-up                      | 	Shared / Frontend     | Medium   |
| TD-010 | Legacy Operations backup files             |   Deferred — Operations | Low      |
| TD-019 | Authentication session cleanup             | 	Shared authentication | Medium   |
| TD-024 | Safe authentication diagnostic logging     | 	Shared authentication | High     |
| TD-026 | Dependency security remediation            | 	Frontend dependencies | High*    |
| TD-031 | Dynamic heading hierarchy                  | 	CMS / Frontend        | Medium   |
| TD-032 | Long text inside heading elements          |   CMS / Content         | Low      |
| TD-033 | Footer heading hierarchy                   | 	Public / Frontend     | Low      |
| TD-034 | Contextual internal linking                | 	CMS / Content         | Medium   |
| TD-035 | Direct answers and FAQ content             | 	CMS / Content         | Medium   |

* TD-026 includes a critical npm audit finding.
  Spreadsheet dependency changes remain deferred with Operations.