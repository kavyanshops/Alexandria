# Alexandria design system

Alexandria takes its visual direction from a literary catalogue. The collection uses paper and deep green, expressively set display titles, and book-specific cloth colors. The reader has a simpler layout with adjustable prose and visible controls.

## Foundations

| Token | Value | Usage |
| --- | --- | --- |
| Paper | `#f7f4ec` | Catalogue and default reader surface |
| Ink | `#211f18` | Main text |
| Muted | `#625d4e` | Author, descriptions, counts |
| Line | `#d9d2c2` | Borders and dividers |
| Forest | `#26362d` | Hero, selected navigation and filters |
| Cream | `#f7edda` | Text against forest, primary hero action |
| Accent | `#674737` | Save, read and secondary actions |
| Focus | `#a65e2e`, 3 px outline | Visible keyboard focus |
| Display | Instrument Serif, Georgia fallback | Titles, wordmark, cover lettering |
| Interface | DM Sans, system fallback | Navigation, controls, metadata |
| Prose | Georgia | Reader body at 17, 20, 24, or 30 px |

The centered shell caps at 1296 px. Side gutters are 48 px on desktop, 27 px at 1000 px and below, and 16 px at 640 px and below. The shelf uses five, three, and two columns at those sizes. The reader caps at 720 px.

## Components and states

- **Masthead** shows the two available libraries. The active library is marked with an underline and `aria-current`.
- **Catalogue controls** use a collection directory, labelled search and sort controls, and a live result count. The catalogue reveals 15 books at a time. Empty results offer an action that clears the search or returns to the catalogue.
- **Book cards** show real title and author information. Book-cover graphics are decorative. Read and Save are separate controls and include the title in their accessible names.
- **Reader** moves focus to the heading on entry and to the text on section changes. It offers Paper, Sepia, Dark and High contrast themes with a single text column. The reader offers a labelled section jump and exposes the finish action only at the end. A reader load error offers a retry.
- **Motion** uses a single 420 ms hero entrance and 160 ms control feedback. Reduced-motion preference disables transitions and keyframes.

Tokens live in [index.css](../src/index.css). Component layout and themes live in [App.css](../src/App.css). The library image was generated for Alexandria, and the cover designs are rendered in CSS. A full assistive-technology and contrast audit is pending.

**Personal books.** My Library shows a dedicated EPUB drop area with a labelled native file input, inline progress or failure feedback, and separate reading-data export. Uploaded titles reuse catalogue cards, display a local cover when one is available, and offer download of the original file.

**Reading assistance.** High contrast uses white on black with a gold focus outline. The reading guide marks the leading edge of the text column. Chapter controls and read-aloud sit above the text. Read-aloud offers a Stop control during playback and an availability message when the device has no matching local voice.

**World Library discovery.** A full-bleed photograph with a dark overlay frames the main entry. Reading rooms use named mood controls and contrasting shelf colors. Covers open a native dialog with catalogue metadata, editorial notes where available, and direct reading and save actions. The genre display pairs collection notes and index controls with up to three edition jackets on a walnut shelf. The notes sit behind a translucent, tinted glass surface, with an opaque fallback for browsers without backdrop filtering. Collection headings use the locally hosted Bricolage Grotesque family. The title reveals in the direction of travel, followed by the description and catalogue link. Horizontal drag follows the pointer and changes collection on release, while the arrows and genre index offer direct selection. The genre picker uses cloth-bound tabs with title counts and a high-contrast selected state. The outgoing jackets slide away as the new set arrives from the other side, and swipes carry their release position into that transition. A click or keyboard activation opens the existing edition dialog. Reduced motion removes scroll reveal, drag translation, and cover lift.

**Discovery motion.** Room changes crossfade the shelf color and reveal covers with 32 ms spacing. Cover lift is limited to fine pointers that support hover. Book previews use a short entrance and redraw the jacket when the reader requests another surprise. Reduced motion removes these entrances and transforms. Room arrows and named room buttons provide the same navigation.

**Scroll-led discovery.** The opening uses a short curtain reveal and masked headline lines. A sticky chapter index links to the reading rooms, featured book, collections and catalogue. The opening keeps a fixed library image while the headline moves with the scroll. The featured-book scene stays in view briefly while the browser scroll timeline advances its camera move. Books in flight is a scroll-scrubbed Three.js scene. Three real edition jackets fan out under studio lighting, with a close-up of a cover opening before the books settle. The edition buttons open the shared book preview. The room shelves, collection display, genre picker and footer enter at successive points on the same scroll journey. Scrolling back reverses the effect. The static layout remains usable without timeline support. Reduced motion disables sticky scenes, entrances, scroll effects and smooth scrolling.

## Editorial homepage upgrade

Alexandria keeps its bookish paper, forest and brass palette, Instrument Serif display type and DM Sans interface type. The site serves students, frequent digital readers and personal EPUB readers. The visual brief is a cinematic library that feels welcoming and encourages browsing.

- The opening curtain carries the Alexandria mark. The headline reveal, navigation underline and hover feedback use the shared easing in the editorial stylesheet.
- The room shelf is a native horizontal scroller with swipe, keyboard access and arrow controls when books overflow.
- A lazy-loaded, generated portrait gives the Dorian Gray feature its own visual identity. The text remains available over the image and the full section links to the existing preview flow.
- A large footer wordmark anchors the bottom of the page. Back to top and source links remain visible.
- Motion handles short React view entrances. CSS handles scroll-linked effects and support for reduced motion. The site uses native document scrolling and native anchors.

Tune editorial colors, easing and timing through the custom properties in [editorial.css](../src/editorial.css). View entrance timing lives in [ViewMotion.jsx](../src/ViewMotion.jsx).

**Alexandria mark.** An ivory A incorporates an open book across its crossbar on a forest-green tile. Use the [512 px mark](../public/alexandria-mark-512.png) for app artwork and the [wordmark](../public/alexandria-wordmark.png) on light surfaces. The header pairs the 128 px source with live lettering, and the browser tab uses the 32 px PNG. The wordmark uses spaced Instrument Serif capitals with taller opening and closing A forms. The header, footer and exported lockup share that treatment.

**Accounts and reader controls.** The account button opens a native dialog with persistent labels, password-manager autocomplete and inline errors. Reader controls use native selects with visible labels. The reading guide highlights the active paragraph with a leading rule and tint, and provides readable position feedback. Atkinson Hyperlegible is bundled locally as an alternate reading typeface.

**Profile.** A forest-green identity panel shows the private display name, initials and biography. The adjacent activity and settings panels become a single column on narrow screens. Reading stats use a definition list and the goal uses native progress, with the count repeated in text. The profile form uses persistent labels with separate save and sign-out actions.

**Profile dashboard.** Continue Reading shows up to three covers in recency order and uses the existing reader position. Recent Activity provides an event filter, and each bookmark has a section link. The goal pairs a large percentage with a native progress indicator and a count in text. Profile color updates immediately. Narrow screens stack the book cards and dashboard panels.

**App navigation.** Discover handles editorial browsing. Catalogue is the page for search, genre and sort controls. My Library groups personal shelf filters and keeps import and export together in a disclosure. Profile is the account and reading dashboard. On small screens, the brand and primary links stack in two rows.

**Catalogue artwork.** Every bundled book uses a locally stored WebP. The book jacket keeps a consistent frame and shows the full image. Preview details link to the reading edition and separately identify the artwork. Early title pages, first-edition bindings, and later digital artwork carry distinct labels. Uploaded EPUBs still show their embedded covers when available.

**Physical books.** Covers reuse the edition artwork with a visible spine and page block. Mouse hover adds perspective without changing the hit target. The reader opens with a brief hinged cover when the book enters view, then uses directional page-turn effects. Reading settings expose a single-page layout. Narrow screens and large-text settings also use one column. Reduced motion keeps the same paper layout and removes the animated effects.



**First-person library.** The walk starts at eye level at the entrance. Wood shelves, collection plaques, and a location label orient readers in the aisle. The reticle and pickup action identify the volume in reach. Search guides readers to the right shelf, while the collection selector and book list provide direct access. Reduced motion removes walking bob and makes guided navigation immediate.
