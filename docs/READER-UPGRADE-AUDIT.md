# Alexandria reader upgrade

## Project details from the repository

| Prompt field | Alexandria |
| --- | --- |
| Tech stack | React 19 and JavaScript with Vite 8, CSS, Motion and Three.js. The EPUB importer uses fflate. The production server uses Node 24+, `sirv` and `node:sqlite`. |
| Book formats | 46 bundled Project Gutenberg plain-text editions and personal reflowable EPUBs. The current EPUB importer extracts plain text, chapter labels, metadata and an optional cover. It retains the original EPUB in IndexedDB. The archive limit is 20 MiB and the expanded-content limit is 48 MiB. |
| Backend, database and login | Same-origin Node account API with username and password, scrypt password hashing and HttpOnly session cookies. SQLite stores users, sessions and profiles. Reading data is device-local and scoped to the active browser profile. |
| Current reader files | `src/Reader.jsx`, `src/readerPages.js`, `src/ReadAloud.jsx`, `src/BookCover.jsx`, `src/epub.js`, `src/EpubImport.jsx`, `src/storage.js`, `src/App.jsx`, `src/ProfileReading.jsx`, `src/profileActivity.js`, and reader styles in `src/App.css` and `src/editorial.css`. |
| Target devices | Desktop Chrome, Edge, Firefox and Safari, plus iOS and Android browsers in portrait and landscape. Offer keyboard, screen-reader, touch, zoom and reduced-motion access. Use a representative mid-range phone for the 60 fps page-turn target. |

## Current routes and components

| Entry point | Reader behavior |
| --- | --- |
| Discover at `/` | Reading-room, featured-book, genre-display and flying-book previews use the shared edition dialog. The dialog opens the reader. |
| World Library at `/world-library` | The simulated shelf opens the same reader from its book pickup. |
| Catalogue at `/catalogue` | Book cards and the edition dialog open a new book or resume a saved section. The route can filter by genre. |
| My Library at `/library` | Browse saved, in-progress, finished and uploaded books. Import a personal EPUB, download its original file or export reading data as JSON. |
| Profile at `/profile` | Continue recent books, open saved bookmarks, review open and finish activity and track a books-finished goal. |
| Shared reader in `App.jsx` | Reading replaces the main view through React state on the current URL. Back to library restores the originating view. There is no dedicated reader URL. |

**Rendering and navigation.** `Reader.jsx` fetches bundled text with a loading state and retry, or reads cached EPUB sections. `readerPages.js` trims Gutenberg wrappers and groups paragraphs into roughly 3,200-character sections. Text is selectable DOM. Readers can open a section with previous or next controls, keyboard arrows, horizontal touch swipe, a numbered jump field, a bookmark, or an EPUB chapter menu. Long sections scroll. The displayed book spread is a CSS column layout within a single section.

**Book presentation.** The reader shows title, author, language and source attribution. `BookCover.jsx` supplies jacket artwork for the CSS opening animation, with a static fallback when artwork is unavailable. CSS supplies paper edges, cover opening and directional section-turn effects. Reading settings include book or single-page layout, paper, sepia, dark and high-contrast themes, five sizes, line spacing, serif, Atkinson Hyperlegible and sans-serif type, line width and letter spacing. The reading guide moves paragraph by paragraph. Browser reduced-motion styles disable animation.

**Progress and speech.** The reader saves a zero-based section index per book, supports multiple section bookmarks and marks completion from the last section. `ReadAloud.jsx` reads one section using the first matching on-device voice, with play, stop and five speed options. The profile displays activity and the persisted books-finished goal.

**Current gaps.** The code has no PDF import, publisher-faithful EPUB layout, physical calibration, stable word-level locators, WebGL page curl, selected-text tools, full-book search, dictionary, reader sync or service-worker offline mode. The EPUB extractor retains files but flattens the display to text. A saved legacy index identifies a section boundary, so migration can recover that boundary and cannot infer an unread sentence from within the section.

## Current API and storage

| Interface | Current responsibility |
| --- | --- |
| `GET /api/account/session` | Resolve the session and return the user and profile. |
| `POST /api/account/register` and `POST /api/account/sign-in` | Create an account or authenticate and issue a session cookie. |
| `POST /api/account/sign-out` | End the session and clear the cookie. |
| `POST /api/account/profile` | Save the authenticated user’s display name, bio and books-finished goal. |
| `GET /healthz` | Production runtime health check. |
| SQLite `users`, `sessions`, `profiles` | Credentials, hashed sessions and profile fields. There are no reader API endpoints or reading tables. |
| Browser localStorage | Saved shelf, numeric positions, numeric bookmark arrays, completion flags, activity timestamps and reader preferences. Guest and signed-in keys are separate. |
| IndexedDB `alexandria-epubs` and per-profile variants | `books` object store keyed by SHA-256-derived EPUB ID. Records include the original file, extracted sections, chapter map and optional cover. |
| `alexandria-library.json` | Version 1 data export includes shelf, positions, bookmarks, preferences, completion, activity and upload metadata. |

## Proposed architecture and migration

- **Keep** the existing entry points, reader settings and accessibility features, cover previews, profile, download and export paths, account API and guest separation. They are already connected across the site and provide the regression baseline.
- **Extend** the reader behind a device-local **New reader** flag, off by default. Keep the existing reader selectable and use it when the new adapter cannot open an existing book. Keep format loaders, pagination, locators, turning, annotations and storage separate. Leave visual page numbering as a property of the current layout.
- **Use format adapters.** For bundled text, keep the normalized Gutenberg source and assign stable content offsets before layout. Measure reflow after fonts are ready. Compare foliate-js and epub.js with the same EPUB fixtures for publisher styling, fonts, CFI, security, mobile behavior and maintenance. Foliate-js is the first prototype candidate, with its upstream API and release model checked before pinning. Use lazy PDF.js for fixed-layout rendering with a selectable text layer. For scanned PDF pages, surface the absence of selectable text. Any later server OCR should be opt-in and use a defined retention policy. [Foliate-js upstream](https://github.com/johnfactotum/foliate-js) · [epub.js upstream](https://github.com/futurepress/epub.js) · [PDF.js documentation](https://mozilla.github.io/pdf.js/getting_started/)
- **Preserve physical fidelity.** Store device calibration locally in CSS pixels per mm. Offer fit, zoom and calibrated actual size. Use the requested trim presets for reflow and the PDF page dimensions for fixed layout. Paginate for the current viewport and font settings, keep the active content locator, and render one or two pages according to orientation and fit. Respect source front matter and RTL page order.
- **Use Three.js for turns.** A spine-anchored, bendable leaf renders only during a turn. Keep selectable DOM when still. Prepare nearby front and back textures, dispose of them as pages change, and keep keyboard, reduced-motion and WebGL fallback paths. Use StPageFlip as a visual comparison during prototyping. Its documented HTML/canvas rendering differs from the requested WebGL mesh. [StPageFlip upstream](https://github.com/Nodlik/StPageFlip)
- **Version the data locally first.** Use profile and book ID plus source identity. EPUB uses CFI ranges, PDF uses page and text offsets, and bundled text uses normalized source offsets. Include selected quote, prefix and suffix for recovery. Use IndexedDB records for position, bookmarks, highlights, notes, drawings, vocabulary and settings with creation, update and deletion metadata where applicable. Store calibration per device.
- **Migrate on demand once the source is available.** Read version 1 keys and preserve them. Convert legacy positions and bookmarks to the beginning of the corresponding old section, using the same legacy splitter and the original EPUB file when present. Keep a numeric compatibility position for the old reader and profile. If an anchor cannot be resolved, retain the original data and permit reopening in the old reader. Export both legacy and new records with a versioned schema during rollout.
- **Add sync after local correctness.** Use the existing account session for server ownership, assign stable record IDs, and give accepted mutations server revisions. Sync progress by latest accepted edit and preserve conflicting note edits for resolution. Propagate deletes with tombstones. Make guest-to-account merge explicit. Validate inbound records, render notes as text and sandbox imported EPUB content with scripts and external requests blocked.

## Delivery phases and acceptance checks

| Phase | Work and review |
| --- | --- |
| 1. Rendering, sizing and resume | Add the opt-in flag, format adapters, deterministic layout, actual-size calibration, typography, viewport-aware spreads, and copy-forward locator migration. Compare legacy and new resume, test original EPUB files and fixed-layout PDFs, and verify anchor stability after reload, rotation and font changes. |
| 2. Turn physics and book visuals | Add the Three.js curl, rigid cover, real back-of-leaf content, page stacks and riffle, paper and simple-turn modes, with optional sound and haptics. Test slow drag, flick, cancellation, repeated keyboard input, text selection and no-WebGL behavior. Profile a mid-range phone before claiming 60 fps. |
| 3. Annotations and bookmarks | Add selection tools, four marker colors, underline, overlapping and cross-page marks, undo, named bookmarks, dog-ear and ribbon, anchored notes, stylus drawing and Markdown/PDF export. Test stored marks, notes and bookmarks after reflow and reload. |
| 4. Search and language tools | Add worker-backed full-book search, chapter and page navigation, thumbnails, footnotes and image zoom. Evaluate provider terms and language coverage before connecting definitions, translations including Hindi, vocabulary and flashcards. Test keyboard paths and offline or unavailable provider states. |
| 5. Sync, offline and polish | Add account-scoped sync and guest merge, PWA offline access, speech highlighting and voice selection, reading stats, daily goals, focus/fullscreen, warmth and keyboard help. Test ownership, merge conflicts, offline recovery and device rotation across browsers. |

Run unit tests for locator resolution and deterministic pagination and end-to-end tests for page turns, highlights and bookmarks as those phases land. Measure first page under the 2.5-second 4G target with uncached assets and test 1,000-page and 100 MB fixtures before raising current limits or making performance claims. Review WCAG 2.1 AA behavior with keyboard and screen readers before rollout.

## Phase 0 status

Baseline checks passed for lint, production build and the existing account test. Chrome at desktop and mobile widths passed opening, turning, bookmarking, closing and resuming a bundled book. A separate Chrome check passed EPUB import, reload from IndexedDB and chapter navigation. Cross-browser coverage, screen-reader behavior and performance targets remain to be verified in the implementation phases.

The audit is complete. Phases 1 through 3 were approved and implemented in the opt-in reader preview.

## Phase 1 preview

- Enable **New reader (preview)** in Reading settings or in My Library’s import panel. The preference belongs to the current browser profile and defaults off. Classic reader mode keeps the old file access, text controls, numeric positions and bookmarks. The reading guide still uses scrollable text.
- Bundled text uses measured pages within the existing sections and keeps UTF-16 source offsets for the preview. An old position or bookmark opens at its section boundary. When changing viewport, trim or text size, the newly measured page contains the same saved offset. PDF resume uses the file’s fixed page. EPUB resume uses a chapter and character offset in sanitized publisher content, with the old section retained for compatibility. Existing imported EPUBs load publisher chapter metadata from their original file on demand. The browser JSON export includes the additional locators.
- Fit, zoom and calibrated actual size use the selected trim dimensions or the PDF’s original dimensions. Zoom buttons are available in Zoom mode. Calibrate at the browser zoom you intend to use. HTML pages use a responsive single page or spread, and EPUB and PDFs retain their source text. Physical size still depends on that device and browser zoom combination.
- PDF.js is lazy-loaded with a local worker. PDF import checks the file header, keeps the file in the profile’s IndexedDB and caps the file at 100 MB. Pages preserve their aspect ratio and provided labels. The text layer supports selection, and pages without text show an OCR notice. Canvas rendering uses device density with a pixel budget for very large viewports. [PDF.js documentation](https://mozilla.github.io/pdf.js/getting_started/)
- Publisher EPUB layout loads local XHTML, book styles, compatible fonts and raster images into a script-disabled iframe. DOMPurify, bounded archive expansion and a separate content policy enforce the document boundary. Scripts, remote resources and external links are disabled in publisher layout. Readers can switch to text layout. The EPUB adapters from the audit were evaluated as integration candidates. The npm epub.js candidate brought in a deprecated vulnerable XML dependency, so Phase 1 uses Alexandria’s existing EPUB parser with the sandboxed publisher view. [DOMPurify upstream](https://github.com/cure53/DOMPurify) · [epub.js package metadata](https://www.npmjs.com/package/epubjs)
- Run `npm test` for pagination, offset and page-size checks. Run `npx playwright install chromium` once and `npm run test:reader` against the running local site. To use installed Google Chrome, set `PLAYWRIGHT_CHANNEL=chrome`. To target a separate server, set `ALEXANDRIA_TEST_URL`.

**Verification and remaining limits.** Chrome browser checks cover bundled-book reflow and resume, legacy bookmarks, actual-size calibration, PDF selectable text and an image-only-page notice, and EPUB styles, safe loading, page turns and resume. This phase does not introduce new annotation tools, server OCR, PDF link interactions, exact measured page indices across bundled-text sections, or EPUB CFI interoperability. DRM, obfuscated fonts, SVG and some complex publisher CSS may require text mode. Large-file, 4G, physical-device, screen-reader, and other-browser testing are still outstanding.

## Phase 2 page turns

Enable **New reader (preview)** and select **3D curl** in Reading settings. Drag from an outside corner or the outer edge. Pull far enough to finish the turn or flick it forward. Release an early, slow drag to let the leaf return. The existing arrow buttons and keyboard controls also turn pages. Text remains selectable on the resting page.

- The live WebGL leaf bends around a spine-anchored surface. During the turn, it shows the current page and the adjacent page, with faint show-through on the reverse and shading over the lower sheet. The initial cover on bundled titles uses a rigid hinge.
- The paginated text, publisher EPUB and PDF views use the same turn controller. They retain their original page navigation and saved locators. EPUB and PDF stage nearby page images when possible. A transition uses a simple turn when an adjacent page image is still loading or a view cannot supply it.
- White, cream and aged paper are available for reflowed text in the Paper theme. The reader shows page-stack thickness and exposes keyboard-operable riffle controls. Page sound and supported-device haptics are off by default.
- **Simple turn**, reduced motion and unavailable or lost WebGL use direct page navigation. GPU images for the turn are released when it ends. Paged text and PDF keep only nearby textures. EPUB prepares adjacent chapter edges and releases them on navigation.

Run `npm test` for the spine, arc length, pointer tracking and flick threshold tests. Run `npm run test:reader-curl` for Chrome drag, cancel, commit, queued key turns, touch, selectable rest text, simple turn, and fallback checks. Set `ALEXANDRIA_TEST_FORMAT_CURL=1` with `npm run test:reader` to check PDF and EPUB animated turns, including an EPUB chapter boundary.

The browser checks use Chrome and software WebGL. Physical-phone frame rate, audible playback, haptic strength, and the full cross-browser and assistive-technology matrix still need device testing. Phase 3 adds highlights, notes and bookmarks.

## Phase 3 annotations

Enable **New reader (preview)**. Select a passage for four highlight colors, underline, note, copy and quote sharing. On a spread, select across both visible pages. In single-page mode, use **Continue on next page**, then select the second portion and choose the mark. **Notes & marks** searches and filters annotations, jumps to their anchored passage, and supports recoloring, editing, renaming, deletion and undo. Use **Add named bookmark** or the page’s ribbon, and use **Pen** and **Eraser** for freehand annotations.

- Marks are stored locally per profile and book, with record timestamps and deletion markers. The existing section bookmarks keep their earlier positions. The library JSON export includes the new records.
- Bundled text stores a section and source offsets. PDFs store page and text-layer offsets. Publisher EPUBs store chapter offsets and CFI endpoints paired with the quoted text and surrounding context. The app resolves a passage from matching offsets first, then checks quote context if the offsets shift. Drawings store page-relative points and pressure and follow their page anchor after a resize.
- Notes export to Markdown and to the browser’s Print / Save as PDF workflow. The print view includes freehand drawings. Text-only Markdown identifies drawing records by location.
- Verify with `npm test`, `npm run test:reader-annotations` and `ALEXANDRIA_TEST_FORMAT_MARKS=1 npm run test:reader`. Browser coverage in Chrome includes cross-page and overlapping highlights, reflow and reload, note editing, recoloring, undo, bookmarks, drawing, exports, and EPUB and PDF anchors.

Full CFI interchange with other reading apps, hardware stylus pressure, additional browser and screen-reader coverage, and handwriting repositioning against individual words have not been verified. Scanned PDFs need OCR before text annotations are possible. Dictionary, translation and full-book search remain in Phase 4. Account sync remains in Phase 5.
