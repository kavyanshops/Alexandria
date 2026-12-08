# Alexandria architecture

## Current system

Alexandria has a React/Vite frontend and a local Node/SQLite account service. The bundled catalogue and book texts make the reading experience independent of a live book API. The interface uses locally bundled WOFF2 fonts with system fallbacks. Font license notices live beside the font files. The earlier Google Books discovery panel was replaced by the curated catalogue for this release. Existing saved entries remain on My Library.

```mermaid
flowchart LR
    Catalogue["Catalogue metadata"] --> App["Catalogue and My Library"]
    App --> Reader["Reader"]
    Texts["Bundled Gutenberg text"] --> Reader
    Reader --> Sections["Paragraph-based sections"]
    App <--> Storage["Browser localStorage"]
    Reader <--> Storage
```

| Boundary | Responsibility |
| --- | --- |
| `src/App.jsx` | Library navigation, search, sorting, pagination, and shelf and progress state |
| `src/catalogue.js` | Stable Gutenberg edition IDs, title metadata and cover styles |
| `src/collections.js` | Collection labels, descriptions and visual identifiers |
| `src/Reader.jsx` | Fetch same-origin text, set reading preferences, navigate sections, show load status |
| `src/readerPages.js` | Normalize line endings, strip distribution headers and footers from the reading view, split at paragraph boundaries |
| `src/storage.js` | Read and write browser state with graceful fallback |
| `public/books/` | Full source files with their distribution notices retained |

## Data and failure handling

- `alexandria-library` stores saved-book records keyed by ID. The key is retained from the earlier prototype.
- `alexandria-reading-positions` stores zero-based section indexes keyed by edition ID. Keep source editions and section boundaries stable while saved positions use this format.
- `alexandria-finished-books` stores completion independently of whether a book is saved.
- `alexandria-reader-preferences` stores text size, line spacing, and theme.
- State belongs to an origin and browser profile. Clearing site data removes state. If storage fails during a write, the UI keeps in-memory values for the visit and communicates the failure.
- The reader only opens known catalogue editions. It renders plain text through React with no HTML interpretation. Failed book requests can be retried, and pending requests are aborted on navigation.

## Content and deployment

Each book links to its Gutenberg edition. Text files came from Project Gutenberg or GITenberg mirrors of Gutenberg editions. Edition-specific notices remain in the files. Before public deployment, review redistribution terms and territorial rights for the full collection. Vite builds the frontend into `dist/`. Sign-in needs the matching same-origin Node account service. The Vite development and preview servers mount it for local use. Use Node 24 LTS for local development and builds.

```sh
npm ci
npm run dev
npm run lint
npm run build
npm run preview
```

The first release uses fixed text sections. Private EPUBs use IndexedDB and plain-text rendering. Stable edition locators, migrations and conflict resolution become relevant when adding reflowable EPUBs and sync. Social functionality will need a service boundary for identity, permissions and moderation.

## Private EPUB data flow

`EpubImport.jsx` reads a selected or dropped file and uses `epub.js` to validate the archive, extract metadata and text in spine order, and commit the record to IndexedDB. A SHA-256 identifier makes re-importing the same bytes idempotent. Per-archive limits are 20 MiB compressed and 48 MiB across accepted expanded entries. Imported XML stays in detached documents and only extracted text is rendered. Small JPEG, PNG, GIF and WebP covers display via a local object URL. The original file is downloadable. No service receives the imported book.

`alexandria-epubs` stores the original file, metadata, chapter offsets, extracted sections and cover. Reading positions, settings and completion still use the existing browser storage keys. Export emits versioned JSON for reading data and an index of imported titles. Original EPUBs download separately. The export is readable outside Alexandria. A restore flow is a separate feature.

The reader targets reflowable, DRM-free EPUBs with well-formed XHTML. It displays text in spine order and supports chapter anchors generated from document headings. The current renderer omits book styles, embedded illustrations, media and interactive elements. Read-aloud uses local browser voices when available for the book language.

## Accounts and browser profiles

The account service supports username/password registration, sign-in, session restoration and sign-out. It stores salted scrypt password hashes and hashed session tokens in SQLite. The browser holds the session in an HttpOnly, SameSite cookie. Sign-in requests are same-origin, size-limited and rate-limited. The default database is `.alexandria/accounts.sqlite` and can be relocated with `ALEXANDRIA_DB`.

The signed-in account ID scopes localStorage and IndexedDB reads and writes. Guest data keeps its existing keys. Switching profiles remounts the app with the selected profile. Accounts identify separate profiles, while books, bookmarks and settings remain on the same browser and origin. The browser store does not provide protection against someone with administrative access to the browser profile.

Use Node 24 LTS and `npm run dev` or `npm run preview` for local testing. Run `node --test server/accounts.test.mjs` to check the account service. For public hosting, use the production runtime with same-origin HTTPS and secure cookies. The development and preview servers remain local entry points.

## Production runtime and user profile

Run `npm start` after building. The Node server serves the built frontend, handles direct navigation to `/profile`, mounts the account API and exposes `/healthz`. The profile endpoint validates the signed-in session and saves display name, bio and reading goal in SQLite. Existing accounts get defaults until they first save a profile. Reading totals come from the selected browser profile.

See [Deployment](DEPLOYMENT.md) for the Node and container entry points, HTTPS configuration and persistent data requirements.

The browser profile also stores the most recent open and finish timestamps per book under `alexandria-reading-activity`. Reading-data exports include these timestamps. Older saved progress can still appear in Continue Reading. Activity only displays events recorded after this feature shipped. The profile accent is a separate device-local preference under `alexandria-profile-palette`.

## Navigation

Discover is at `/`, search and filters at `/catalogue`, personal shelves at `/library`, and the reading dashboard at `/profile`. The client and production server share the route map in `src/routes.js`. Catalogue links carry the genre in the query string, so collection links keep working when opened in another tab or refreshed.

Book artwork lives in `public/covers/` and maps to each catalogue ID through `src/editionCovers.js`. Per-book metadata preserves the artwork source separately from the bundled reading edition. Most images are from the matching Project Gutenberg edition. The historical overrides link to the source file and attribution on Wikimedia Commons. Review artwork redistribution terms alongside the texts before publishing.


### First-person World Library

`/world-library` lazy-loads a Three.js scene with ten shelf bays, textured geometry, and instanced background books. A clamped camera navigates one continuous aisle. The catalogue binds titles to selectable spines, and raycasting supports click or keyboard pickup. Search guides the camera to a title and exposes a direct pickup action. The HTML shelf stays available without WebGL. The shared Alexandria reader preserves reading progress.

### Scroll-driven book showcase

Discover lazy-loads the Three.js book scene as it approaches the viewport. Motion maps the showcase section’s scroll progress to the camera, book paths, and cover hinge. The scene draws when progress changes or the canvas resizes. Reduced motion and unavailable WebGL use still edition covers. The edition buttons use the same preview dialog as the catalogue.
