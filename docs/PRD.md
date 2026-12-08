# Alexandria product requirements

**Status:** Expanded local release · **Updated:** 7 December 2026

Alexandria brings discovery, personal collections, and accessible reading into one product. The initial audience is university students and frequent digital readers, particularly readers who already move between discovery sites and ebook apps. The fragmentation and willingness-to-pay hypotheses come from the project brief and still need reader research.

## First release

| Priority | Requirement | Acceptance |
| --- | --- | --- |
| P0 | Browse the World Library | 46 editions display across ten collections. Search matches title, author, genre or language. Readers can combine search and collections, sort results, and show more books. |
| P0 | Keep a personal shelf | Save or remove titles. My Library shows saved, in-progress, and finished books after reload in the same browser. Previously saved prototype entries remain visible. |
| P0 | Read a title in Alexandria | Open each catalogue title, step through or jump to a text section, mark the book finished, and access the source edition. Failed loads offer retry. |
| P0 | Adjust and resume reading | Text size, spacing, and theme update in place. Saved preferences and the last section survive reload. |
| P0 | Use core controls with a keyboard | Search, filters, save, open, reader settings, navigation, and return use native controls and visible focus. |

A reader can save a book from discovery, return to it from My Library, and resume at the same section. In this release the shelf is browser-local and the shared reader opens catalogue editions and supported personal EPUBs.

## Pilot and next phases

1. Run the brief’s planned interviews and survey with 40–60 readers. Ask about the last book they actually read. If fewer than half of interviewees used three or more tools, revisit the broad positioning.
2. Observe five initial prototype sessions. Proposed targets are four readers completing find → open → adjust → resume without help, and zero cases of a lost position on a normal reload. Collect reasons for failure and accessibility feedback with participant consent.
3. Pilot private EPUB import with participants’ own reflowable, DRM-free books. Expand lawful catalogue sources after confirming permissions and availability.
4. Explore social discovery and spoiler boundaries after the reading loop shows repeat use. Test demand for sync and paid convenience features before introducing accounts or billing. The brief's ₹99–199 range is a hypothesis.

Open decisions include EPUB size caps and export, which accessibility capabilities need priority after user testing, scope of catalogue rights by territory, and moderation ownership for any social release.

Sources include the supplied *Alexandria The Reading App* brief and the project [README](../README.md). Pilot targets are proposed for this implementation.

## Private EPUB and accessibility release

| Requirement | Acceptance |
| --- | --- |
| Keep personal books private | Select or drop a reflowable EPUB up to 20 MB from My Library. The file, extracted text, metadata and optional cover are stored in this browser. Duplicate file bytes identify the same book. Invalid books leave the shelf intact. |
| Read imported books in the shared reader | Display available title, author and chapter metadata. Open chapters in spine order and resume after reload. |
| Preserve ownership | Download the original uploaded file. Export saved books, reading positions, completion status and reader preferences as versioned JSON. |
| Make accessibility controls available to everyone | Offer a high-contrast theme, a reading guide, and section read-aloud where an on-device voice supports the book language. |

Core accessibility and export are free. Future premium experiments can focus on cloud conveniences such as storage and sync. Funding, market projections and competitor benchmarking remain internal planning material. Social Library remains a later release, starting with spoiler-aware discussion.

## World Library discovery

Readers can browse four hand-picked reading rooms, explore a featured edition, or use Surprise me to draw a title from the catalogue. A book’s details let readers open or save it from the same view. Test whether a reader can find something to read through a room and switch to the searchable catalogue when they have a specific title in mind.

The World Library walkthrough lets readers move at eye level along a continuous 3D aisle with ten genre shelves. Readers can approach a shelf and pick a volume by its spine or search by title, author, or genre to be guided to it. Every catalogue volume can open in the shared reader. Collection browsing stays available with reduced motion or without WebGL.

## Accounts and reading accessibility

- Readers can create an account, sign in and sign out. Guest and account shelves, uploads, progress, bookmarks and reading preferences stay separate in the same browser.
- A reader can choose Atkinson Hyperlegible, larger text, wider letter spacing or a narrower text column. The reading guide highlights one paragraph and offers visible previous and next controls.
- Keyboard arrows work when the book text has focus. Readers can bookmark sections and return from the bookmark menu. Bookmark data is included in the existing export.
- Read-aloud speed ranges from 0.7× to 1.5×. Playback depends on the device having a matching on-device voice.

**Private profile and deployment.** Signed-in readers can open `/profile`, set a display name and short bio, set a reading goal, view local reading activity, export data, and sign out. Profile settings persist on the account service. The production build uses one process for the site and API with a persistent SQLite database.

The profile dashboard lets a reader resume a recent book, open a bookmark directly, filter recent opens and finishes, see progress toward their reading goal, and pick a profile accent color. Bookmarks, activity and the accent follow the selected account within the current browser.

**Interactive reader.** Readers can turn a section using buttons, arrow keys while text is focused, or a horizontal touch swipe. Vertical scrolling, zoom and table-of-contents jumps remain available. The open-book presentation retains bookmarks, reading guides, narration and reading preferences.
