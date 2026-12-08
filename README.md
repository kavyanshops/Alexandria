<!--
DRAFT NOTES — safe to delete before publishing (HTML comments are not rendered by GitHub)

1. This README was drafted from the project brief that summarises Alexandria_Midsem.pptx and
   Alexandria_Milestone_1.pptx. The decks themselves were NOT available while drafting.
   Cross-check against them before publishing.
2. Confirm against the decks: problem-canvas wording, the competitor comparison slide, the AISHE 2023–24
   enrolment figure and its source, the industry-report sources and years, the period behind the audiobook
   CAGR, which accessibility features count as "basic" vs "advanced", what S1–S2 refer to, and the exact
   wording of Meera's goals, frustrations and motivations.
3. No repository files (source code, manifests, license, logo, screenshots) were available, so none are
   referenced and no paths, links, or commands have been invented.
-->

<div align="center">

<h1>Alexandria</h1>

<h3><em>The Ultimate Reading App</em></h3>

<p><strong>Three libraries. One reader.<br/>The book adapts to the reader, not the reader to the book.</strong></p>

![Stage: early-stage concept](https://img.shields.io/badge/stage-early--stage_concept-C9A227?style=flat-square&labelColor=0B1026)
![Implementation: local prototype](https://img.shields.io/badge/implementation-local_prototype-2B826F?style=flat-square&labelColor=0B1026)
![Research: interviews not yet run](https://img.shields.io/badge/research-interviews_not_yet_run-E0A030?style=flat-square&labelColor=0B1026)
![Focus: accessibility-first reading](https://img.shields.io/badge/focus-accessibility--first_reading-2BB3A3?style=flat-square&labelColor=0B1026)
![Model: freemium](https://img.shields.io/badge/model-freemium-5B3FA0?style=flat-square&labelColor=0B1026)
![Structure: 3 libraries + 1 reader](https://img.shields.io/badge/structure-3_libraries_%2B_1_reader-2A1B4D?style=flat-square&labelColor=0B1026)

</div>

&nbsp;

> Alexandria is an accessible digital reading platform that unifies book discovery, legally accessible reading, personal EPUB collections, reading progress, and reader communities in one connected experience.

```text
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│    WORLD     │ │      MY      │ │    SOCIAL    │
│   LIBRARY    │ │   LIBRARY    │ │   LIBRARY    │
│              │ │              │ │              │
│   Discover   │ │   Collect    │ │    Share     │
│   & access   │ │  & organize  │ │  & discuss   │
└──────┬───────┘ └──────┬───────┘ └──────┬───────┘
       └────────────────┼────────────────┘
                        ▼
      ┌───────────────────────────────────┐
      │       ONE ALEXANDRIA READER       │
      │   progress · notes · highlights   │
      │       accessibility settings      │
      └───────────────────────────────────┘
```

- **The World Library** helps readers discover and access legally accessible books.
- **My Library** gives readers a personal digital bookshelf for their own EPUBs.
- **The Social Library** connects reading with friends, reviews, recommendations, and discussion.
- **One reader** sits underneath all three, designed to adapt to each reader's needs.

> [!IMPORTANT]
> **Alexandria is an early-stage concept.** The project materials establish the product concept, a target-audience hypothesis, a business model, market *assumptions*, a planned research study, and an indicative roadmap. They do **not** establish that the product is launched, fully built, production-ready, or in use by customers. The current checkout includes a local prototype. See [Repository and Technology Stack](#repository-and-technology-stack) for what is available to run today.

**Quick navigation:** [Vision](#the-vision) · [Problem](#the-problem) · [Solution](#three-libraries-one-reader) · [Architecture](#product-architecture) · [Accessibility](#accessibility-first-reading) · [Value](#product-value-proposition) · [Persona](#target-customer-meera) · [Business model](#business-model) · [Market](#market-sizing-and-statistics) · [Validation](#validation-and-research-methodology) · [Roadmap](#roadmap-and-funding-stages) · [Status](#current-project-status)

---

## Contents

**The idea** — [The Vision](#the-vision) · [The Problem](#the-problem) · [Three Libraries, One Reader](#three-libraries-one-reader)

**The product** — [Product Architecture](#product-architecture) · [Accessibility-First Reading](#accessibility-first-reading) · [Product Value Proposition](#product-value-proposition)

**The business** — [Target Customer: Meera](#target-customer-meera) · [Business Model](#business-model) · [Market Sizing and Statistics](#market-sizing-and-statistics)

**The evidence** — [Validation and Research Methodology](#validation-and-research-methodology) · [Roadmap and Funding Stages](#roadmap-and-funding-stages)

**The venture** — [Leadership and Operating Principles](#leadership-and-operating-principles) · [Trust, Legality, Privacy, and Reliability](#trust-legality-privacy-and-reliability) · [Current Project Status](#current-project-status) · [Future Directions](#future-directions)

**The project** — [Repository and Technology Stack](#repository-and-technology-stack) · [Contributing, License, and Contact](#contributing-license-and-contact) · [Glossary and Source Notes](#glossary-and-source-notes)

### How to read the labels in this README

Alexandria is a concept in progress, so this document separates what is known from what is hoped. Tables use these labels consistently:

| Label | Meaning |
|---|---|
| **Source-stated** | Stated in the project's presentations |
| **Proposed** | An intended capability; not claimed as implemented |
| **Assumption** | An input to a model; not measured |
| **Calculated** | Arithmetic derived from stated inputs |
| **Projection** | A forward-looking estimate that depends on assumptions |
| **To validate** | A hypothesis awaiting evidence |

---

## The Vision

Alexandria aims to make digital reading feel like **one continuous activity** rather than a chain of separate tools.

The ideal reading journey is a loop, not a line:

```mermaid
flowchart LR
    A["Discover"] --> B["Access"] --> C["Read"] --> D["Track"] --> E["Discuss"]
    E -.->|"next book"| A

    classDef step fill:#0B1026,stroke:#C9A227,color:#F5EFE0,stroke-width:1.5px;
    classDef last fill:#2A1B4D,stroke:#C9A227,color:#F5EFE0,stroke-width:1.5px;
    class A,B,C,D step;
    class E last;
```

| Step | What the reader does | Where it lives |
|---|---|---|
| **Discover** | Finds a book through search, browsing, recommendations, or friends | World Library · Social Library |
| **Access** | Gets a legally accessible copy, or brings their own EPUB | World Library · My Library |
| **Read** | Reads in one adaptable reading interface | Unified reader |
| **Track** | Keeps progress, notes, and highlights attached to the book | My Library |
| **Discuss** | Shares reviews and talks about the book at the right point in it | Social Library |
| **Discover again** | Reviews, friends' activity, and recommendations lead to the next book | All three |

### Why connecting these steps matters

- **Reading continuity.** Progress, notes, and context should follow the reader instead of resetting every time they change tools.
- **Accessibility.** Comfort and access are part of the reading experience itself, not an afterthought bolted onto it.
- **Personal collections.** A reader's own EPUBs deserve the same care as any catalogue book.
- **Community.** Conversation is most useful when it is connected to the book, the chapter, or the page.

### The philosophy

> **The book adapts to the reader, not the reader to the book.**

---

## The Problem

Reading one book digitally can mean touching several unrelated tools. Readers often discover books on one platform, find or download them somewhere else, read them in a separate reader, keep progress in yet another place, and talk about them elsewhere again. Their own EPUBs are often scattered across downloads folders, email, messaging apps, and local directories.

*An illustrative fragmented workflow:*

```mermaid
flowchart LR
    F["Personal EPUBs<br/>downloads, email,<br/>chat apps, local folders"]
    A["Discovery<br/>one platform"] -.->|"search again"| B["Access<br/>another site"]
    B -.->|"download"| C["Reading<br/>a separate app"]
    F -.->|"open manually"| C
    C -.->|"re-enter progress"| D["Progress<br/>another service"]
    D -.->|"post elsewhere"| E["Discussion<br/>detached from the page"]

    classDef pain fill:#3A2A0B,stroke:#E0A030,color:#F5EFE0,stroke-width:1.5px;
    class A,B,C,D,E,F pain;
```

### Who feels this

The target audiences identified for Alexandria are below. The short descriptions of each group's need are framing consistent with the fragmentation problem, not research findings.

| Audience | Why fragmentation matters to them |
|---|---|
| **Students and university readers** | Coursework readings, borrowed classics, and leisure reading compete for attention and live in different places |
| **Frequent readers** | More books means more tools, more lost context, and more manual bookkeeping |
| **Digital-book and EPUB users** | Their files are portable but their organization, progress, and discussion are not |
| **Researchers and academics** | Reading is tied to notes, sources, and return visits to the same text |
| **Readers who need accessible reading experiences** | Rigid interfaces turn every book into a negotiation with the software |
| **People with large personal libraries** | Scale amplifies every organizational gap |

### The human cost

The problem canvas frames the emotional consequences of fragmentation as three things:

- **Frustration** — repeating work that a connected tool should handle.
- **Overwhelm** — too many places to check, too many files to track.
- **Disconnection** — reading, discussion, and discovery feel like separate lives instead of one.

### Existing alternatives

Alexandria does not claim these tools are poor. Each does something well. The point is that **no single one of them connects the whole journey**. The summaries below are high-level and scoped to the fragmentation problem; products change, so verify current capabilities before using this comparison externally.

| Alternative | Role in the reading journey | Where the gap remains (framing) |
|---|---|---|
| **Goodreads** | Discovery, shelves, reviews, and social cataloguing | Centered on tracking and discussing books rather than on being the place where they are read |
| **Internet Archive** | Access to a very large collection of digitized books, including public-domain and lendable titles | Access-oriented; personal organization, reader comfort, and a connected social layer are not its main focus |
| **Kindle and Apple Books** | Polished reading experiences tied to their own stores and ecosystems | Tend to center on their own ecosystems rather than uniting outside sources, personal files, and community discovery |
| **Standalone EPUB readers** | Open and read personal EPUB files | Typically focus on local files; discovery, legally accessible catalogues, and community sit elsewhere |
| **General-purpose search engines** | Finding where a book might be available | No reading, tracking, or organization; results vary widely in quality and legitimacy |

---

## Three Libraries, One Reader

This is the heart of Alexandria. Each library has a distinct purpose, and all three share a single reading experience.

> [!NOTE]
> Every capability in this section is **Proposed** unless stated otherwise. None is claimed as implemented.

### 1. The World Library

**Purpose:** Discover and access legally accessible books.

| Aspect | Detail |
|---|---|
| **Content** | Public-domain and otherwise legally accessible books |
| **Sources** | Legitimate sources such as the Internet Archive and other appropriate collections |
| **Experience** | Searchable and browsable discovery, delivered through a modern reading experience |
| **Guardrails** | Respect for copyright, each source's terms, and any content access restrictions |

**What the World Library is not.** It is not a promise that any book on the internet can be read or redistributed freely. Availability depends on a title's legal status and the terms of each source. Which sources can be integrated, and how, depends on those sources' terms and technical requirements, and has not yet been established.

### 2. My Library

**Purpose:** Create a personal digital bookshelf.

| Capability | Tier per business model | Status |
|---|---|---|
| EPUB uploads | Free | Proposed |
| Automatic metadata extraction (title, author, cover, chapters) | Not specified | Proposed |
| Personal shelves, tags, and collections | Free (core library) | Proposed |
| Reading progress | Free | Proposed |
| Notes and highlights | Not specified | Proposed |
| Personal books alongside legally accessible library books | Free (core library) | Proposed |
| Cross-device synchronization | Premium | Planned premium capability |
| Importing existing shelves (for example from Goodreads) | Not specified | Exploratory; **not** an implemented integration |

### 3. The Social Library

**Purpose:** Connect reading with other people.

| Capability | Tier per business model | Status |
|---|---|---|
| Friends and communities | Not specified | Proposed |
| Book reviews | Free | Proposed |
| Recommendations | Not specified | Proposed |
| Reading lists and shelves | Not specified | Proposed |
| Discussion connected to a book, chapter, or page | Not specified | Proposed |
| Spoiler-aware conversations | Not specified | Proposed |
| Privacy controls for social activity | Not specified | Proposed |

Scoping discussion to a book, chapter, or page is the idea behind spoiler-awareness: readers meet conversation at the right point in the book, not before it.

---

## Product Architecture

The diagram below shows how the three libraries connect to a shared reader and back to discovery.

> [!NOTE]
> This is a **conceptual product architecture**, not a verified software architecture. No programming language, framework, database, API, cloud provider, authentication system, or deployed infrastructure has been established by the project materials.

```mermaid
flowchart TB
    subgraph LIBS["Three libraries"]
        WL["World Library<br/>legally accessible books"]
        ML["My Library<br/>personal EPUBs, shelves,<br/>collections"]
        SL["Social Library<br/>friends, reviews,<br/>discussion"]
    end

    ACC["Accessibility settings<br/>typography, spacing, contrast,<br/>text-to-speech, keyboard, screen reader"]
    R["Unified reading interface<br/>one reader for every book"]

    subgraph STATE["What reading produces"]
        P["Reading progress"]
        N["Notes and highlights"]
    end

    D["Discovery and recommendations"]

    WL -->|"library books"| R
    ML -->|"personal EPUBs"| R
    ACC -.->|"adapts the book to the reader"| R
    R --> P
    R --> N
    P -->|"kept in"| ML
    N -->|"kept in"| ML
    P -->|"shareable, with privacy controls"| SL
    N -->|"shareable, with privacy controls"| SL
    R <-->|"discussion scoped to book, chapter, or page"| SL
    SL -->|"reviews, lists, friends' activity"| D
    D -->|"find and access the next book"| WL
    D -->|"save to a shelf"| ML

    classDef lib fill:#2A1B4D,stroke:#C9A227,color:#F5EFE0,stroke-width:1.5px;
    classDef core fill:#C9A227,stroke:#0B1026,color:#0B1026,stroke-width:2px;
    classDef data fill:#0B1026,stroke:#C9A227,color:#F5EFE0,stroke-width:1.5px;
    classDef access fill:#0F3D3A,stroke:#2BB3A3,color:#F5EFE0,stroke-width:1.5px;
    class WL,ML,SL lib;
    class R core;
    class P,N,D data;
    class ACC access;
```

**Reading the diagram**

- **Two ways in.** Library books and personal EPUBs arrive in the same reader.
- **Accessibility sits on the reader**, so every book benefits from the same adaptable settings.
- **Reading produces state.** Progress, notes, and highlights are kept in My Library and can be shared through the Social Library, subject to privacy controls.
- **The loop closes.** Social activity feeds discovery and recommendations, which lead the reader back to the World Library or onto a personal shelf.

---

## Accessibility-First Reading

Accessibility is a central differentiator for Alexandria, not a minor feature. It should influence product design and testing **from the beginning**, rather than being retrofitted.

| Capability | What it would do for the reader | Status |
|---|---|---|
| **Adjustable typography** | Let readers choose type that suits them | Proposed |
| **Adjustable spacing** | Let readers tune spacing for comfort | Proposed |
| **Contrast controls** | Support different visual needs and lighting conditions | Proposed |
| **Sepia reading mode** | Offer a warmer, softer reading surface | Proposed |
| **Dyslexia-friendly fonts or options** | Reduce friction for readers with dyslexia | Proposed |
| **Text-to-speech** | Let readers listen instead of, or alongside, reading | Proposed (Premium tier) |
| **Keyboard navigation** | Make reading and navigation possible without a pointer | Proposed |
| **Screen-reader support** | Make the reader usable with assistive technology | Proposed |
| **Reflowable text** | Let text adapt to the screen and the reader's settings | Proposed |
| **Small-screen comfort** | Make long-form reading more comfortable on phones | Proposed |

**What this means in practice (proposed framing).** Treating accessibility as a core principle would mean checking each new feature against assistive-technology use, testing keyboard-only and screen-reader flows, and gathering feedback from readers who rely on these tools — from the first build onward.

> [!WARNING]
> **No accessibility standard compliance is claimed.** Alexandria does not currently assert conformance with WCAG or any other standard. Evidence would need to come from testing.

> [!NOTE]
> **Tiering is not fully specified.** The business model places *basic accessibility* in the free tier and *text-to-speech* and *advanced accessibility* in Premium. Which controls count as "basic" versus "advanced" is not defined in the material used for this README and should be confirmed. See the [open question under Business Model](#an-open-question-accessibility-and-the-paywall).

---

## Product Value Proposition

| Reader problem | Proposed Alexandria response |
|---|---|
| Personal EPUBs and library books are separated | Bring them together in one reading environment |
| Reading progress resets between applications | Use a unified reading-progress experience |
| Reading interfaces are uncomfortable | Provide adaptable reading settings |
| Social discussion can spoil books | Scope discussions to a book, chapter, or page |
| Moving between services loses personal organization | Explore shelf import and portable personal collections |
| Discovery is disconnected from reading | Connect recommendations, discovery, and the reader |

**On shelf import.** Importing existing Goodreads shelves is a **proposed feature and migration opportunity**, not an implemented integration. Whether and how it could work has not been established.

---

## Target Customer: Meera

Meera is the persona Alexandria is currently designed around.

> [!CAUTION]
> **Meera is a composite persona to be validated.** She is a hypothesis about a representative early user, not a verified research finding. She does not represent the result of any completed interview or survey.

| Attribute | Detail |
|---|---|
| **Age** | 20 |
| **Occupation** | Undergraduate student |
| **Context** | Campus in a Tier-1 Indian city |
| **Devices** | Android phone and a shared laptop |
| **Reading volume** | Approximately 15–20 books per year, alongside coursework |
| **Discovery** | Finds titles through services such as Goodreads and BookTok |
| **Spending habits** | Pays for music; has not historically paid for a reading subscription |

**Goals**

- Keep course readings, borrowed classics, and personal EPUBs together in one place.
- Have her reading progress persist across her devices.
- Read comfortably, with accessible typography.

**Frustrations** *(implied by her needs)*

- Reading material is spread across different sources and applications.
- Progress does not follow her between a phone and a shared laptop.
- Reading interfaces that are not comfortable for long sessions.

**Motivations**

- Comfort and convenience.
- Accessible typography.
- Discovering books socially, through platforms she already uses.

**Purchasing context**

Meera pays for music but has not paid for a reading subscription. That makes her a useful test case: a premium reading plan has to *feel* worth it to someone who has not yet paid for one. The ₹149 working price is a hypothesis to be tested with a real price, not assumed.

**Design implication (README interpretation).** Because one of her devices is shared, the privacy of a personal library and reading history matters as a design consideration. This is an inference from the persona, not a stated requirement.

**End user and buyer are different people.** Meera is the *end user*. The eventual *institutional buyer* would be a university or library. See [Business Model](#business-model).

---

## Business Model

Alexandria proposes a **freemium** model with a possible institutional layer.

### Individual readers

| | Free tier | Premium tier |
|---|---|---|
| **Positioning** | Everything a reader needs to start | Added convenience, storage, and advanced tools |
| **Library** | Core library | Cloud storage |
| **Personal books** | EPUB uploads | Cross-device synchronization |
| **Reading** | Reading and reading tracking | Text-to-speech |
| **Social** | Reviews | — |
| **Accessibility** | Basic accessibility | Advanced accessibility |
| **Additional tools** | — | AI reading tools |
| **Price** | Free | Proposed range: **₹99–199 per month** |

The financial model uses **₹149 per month** as its working assumption. The price range and working price are **Proposed / Assumption**, not validated.

### Institutional model

The model also anticipates **university and library licensing**, including course reading lists and accessibility-related institutional requirements.

> [!NOTE]
> Institutional revenue is **future potential, not established revenue.** The premium ARR figure in the [market model](#market-sizing-and-statistics) is computed solely from individual premium conversion.

| | End user | Eventual institutional buyer |
|---|---|---|
| **Who** | Readers such as Meera | Universities and libraries |
| **Why they care** | Convenience, comfort, continuity | Course reading lists; accessibility-related requirements |
| **How they might pay** | Premium subscription | Institutional licensing |
| **Status** | To validate | Future opportunity |

### An open question: accessibility and the paywall

*This is a README observation, not a position taken in the project materials.*

Alexandria positions accessibility as a core differentiator, yet the proposed model places text-to-speech and advanced accessibility in the paid tier. That is a legitimate design choice, but it deserves explicit testing: readers who most need these features may be the least able or willing to pay, and the credibility of an "accessibility-first" promise depends on where the line between basic and advanced is drawn. Institutional licensing could be one way to broaden access, and the interviews described below are a natural place to test it.

---

## Market Sizing and Statistics

> [!CAUTION]
> **Every figure in this section is an assumption-driven projection, not verified traction or actual revenue.** Alexandria has no claimed users, subscribers, or revenue.

The Milestone 1 deck builds a **bottom-up model** starting from Indian higher-education enrolment.

### The funnel

```mermaid
flowchart TB
    TAM["TAM<br/>4.50 crore<br/>higher-education enrolment"]
    SAM["SAM<br/>67.5 lakh<br/>digital-first / EPUB-reader share"]
    SOM["SOM<br/>about 2.03 lakh (2,02,500)<br/>Year-3 target capture"]
    PAY["Paying subscribers<br/>12,150"]
    ARR["Premium ARR<br/>about ₹2.17 crore"]

    TAM -->|"× 15%  (assumption)"| SAM
    SAM -->|"× 3% by Year 3  (projection assumption)"| SOM
    SOM -->|"× 6% premium conversion  (assumption)"| PAY
    PAY -->|"× ₹1,788 per year  (₹149 × 12)"| ARR

    classDef cited fill:#0B1026,stroke:#C9A227,color:#F5EFE0,stroke-width:2px;
    classDef calc fill:#0F3D3A,stroke:#2BB3A3,color:#F5EFE0,stroke-width:2px;
    classDef proj fill:#3A2A0B,stroke:#E0A030,color:#F5EFE0,stroke-width:2px;
    class TAM cited;
    class SAM calc;
    class SOM,PAY,ARR proj;
```

*Gold outline: cited figure. Teal outline: calculated from an assumption. Amber outline: projection.*

### The figures

| Metric | Value | Classification |
|---|---:|---|
| Indian higher-education enrolment (**TAM**) | 4.50 crore | Presented as AISHE 2023–24 data; **verify** |
| Digital-first / EPUB-reader share | 15% | **Assumption** |
| Serviceable available market (**SAM**) | 67.5 lakh | **Calculated** estimate |
| Target capture by Year 3 | 3% of SAM | **Projection** assumption |
| Serviceable obtainable market (**SOM**) | Approximately 2.03 lakh | **Calculated** projection |
| Premium conversion | 6% | **Assumption** |
| Working monthly premium price | ₹149 | **Assumption** (pricing) |
| Annual revenue per premium subscriber | ₹1,788 | **Calculated** |
| Paying subscribers at projected SOM | 12,150 | **Calculated** |
| Year-3 premium **ARR** | Approximately ₹2.17 crore | **Projection** |

### The calculation

```text
TAM                        = 4.50 crore
SAM                        = 4.50 crore × 15%      = 67.5 lakh
SOM                        = 67.5 lakh × 3%        = 2.025 lakh  (2,02,500; ≈ 2.03 lakh)
Paying subscribers         = 2,02,500 × 6%         = 12,150
Annual revenue / subscriber = ₹149 × 12            = ₹1,788
Projected premium ARR      = 12,150 × ₹1,788       = ₹2,17,24,200  (≈ ₹2.17 crore)
```

All arithmetic above has been re-checked and is internally consistent.

**What ARR means here.** ARR is *annualized recurring subscription revenue*. It is not profit, not a cash balance, and not necessarily revenue actually realized in a year. As presented, the calculation multiplies subscribers by a full year of the working price and does not account for taxes, payment or app-store fees, discounts, refunds, churn, or costs.

<details>
<summary><strong>Notes on rounding and sensitivity</strong></summary>

&nbsp;

- **Rounding.** The deck rounds SOM to about 2.03 lakh but derives subscribers from the unrounded 2,02,500. Using the rounded figure (2,03,000) would give 12,180 subscribers and an ARR of about ₹2.18 crore rather than ₹2.17 crore. This README follows the deck's unrounded calculation.
- **Price sensitivity (README arithmetic, not in the deck).** Holding every other assumption fixed, 12,150 subscribers at the ends of the proposed price range would produce: at ₹99/month, ₹1,44,34,200 (about ₹1.44 crore); at ₹199/month, ₹2,90,14,200 (about ₹2.90 crore). This is illustrative only.
- **TAM as a proxy.** The model uses total enrolment as the starting population. Enrolment counts students, not necessarily readers or buyers, which is why the 15% digital-first share is a critical assumption to test.
- **Units.** 1 crore = 10 million; 1 lakh = 100,000. So 4.50 crore = 45,000,000; 67.5 lakh = 6,750,000; 2,02,500 = 202,500.

</details>

### Industry estimates cited in the deck

| Market | Figure | Projection | CAGR |
|---|---:|---:|---:|
| Indian book market | USD 5.13 billion (2025) | USD 7.31 billion by 2034 | 4.00% |
| Indian audiobook market | USD 382.1 million | USD 2,663.1 million | 23.35% |

> [!WARNING]
> These are **estimates cited in the Milestone 1 deck.** The underlying reports have **not** been verified for this README, and no source links are provided because none have been confirmed. Verify them before any external use. The audiobook figures' base year and horizon are not stated in the material used here.

---

## Validation and Research Methodology

> [!IMPORTANT]
> **Status: the reader interviews and surveys have not yet been conducted** (per the Milestone 1 deck). Nothing in this section reports a result. No interview findings, percentages, sample sizes, or testimonials exist yet.

### What is planned, done, and known

| Stage | Status |
|---|---|
| **Planned research** | Defined (see below) |
| **Completed research** | None |
| **Validated findings** | None |
| **Assumptions still to be tested** | Many (see the ledger below) |

### The research plan

| Element | Plan |
|---|---|
| **Target sample** | 40–60 respondents |
| **Participants** | Students, frequent readers, and EPUB users |
| **Method** | In-person campus interviews and an online form |
| **Approach** | Ask about **recent behaviour** rather than hypothetical preferences |
| **Pricing test** | Present a **real price**, rather than merely asking whether people would pay |

### The four research questions

1. How many readers were interviewed, and who were they?
2. What interview mode was used?
3. How many agree that fragmented reading workflows are a problem and want a solution?
4. How many say they do not need a new solution?

### The kill criterion

> [!WARNING]
> **If fewer than half of the readers interviewed report using three or more separate tools for one book, the fragmentation thesis is weak.** In that case the team should reconsider the broad all-in-one positioning and investigate a narrower, accessibility-first reader segment.

```mermaid
flowchart TB
    Q["Of the readers interviewed,<br/>how many use three or more<br/>separate tools for one book?"]
    W["Fewer than half<br/>Fragmentation thesis is weak"]
    O["Half or more<br/>Thesis survives this test<br/>(not the same as validated)"]
    R1["Reconsider the broad all-in-one positioning<br/>Investigate a narrower accessibility-first segment"]
    R2["Keep testing the remaining assumptions<br/>pricing, conversion, retention"]

    Q --> W --> R1
    Q --> O --> R2

    classDef q fill:#2A1B4D,stroke:#C9A227,color:#F5EFE0,stroke-width:2px;
    classDef bad fill:#3A2A0B,stroke:#E0A030,color:#F5EFE0,stroke-width:1.5px;
    classDef ok fill:#0F3D3A,stroke:#2BB3A3,color:#F5EFE0,stroke-width:1.5px;
    class Q q;
    class W,R1 bad;
    class O,R2 ok;
```

*The "keep testing" branch is a README interpretation: passing this one test does not validate the product, it only means this specific thesis was not falsified.*

### Assumption ledger

| Claim | Evidence status | How it would be tested |
|---|---|---|
| Fragmented reading workflows are a real problem for the target readers | **To validate** | Reader interviews and online form |
| Readers use three or more separate tools for one book | **To validate** (kill criterion) | Interview and form questions about recent behaviour |
| Readers want a single connected solution | **To validate** | Interview and form questions |
| Meera is representative of an early user | **To validate** | Compare interview respondents against the persona |
| Readers would pay about ₹149 per month | **Assumption**, not tested | Present a real price during research |
| 6% of users convert to Premium | **Assumption** | Later pilots and pricing tests (roadmap S5) |
| 15% of enrolled students are digital-first / EPUB readers | **Assumption** | Research and external data |
| 3% capture of SAM by Year 3 | **Projection assumption** | Pilots and cohort retention |
| Accessibility-first positioning resonates | **To validate** | Interviews with readers who need accessible experiences |

---

## Roadmap and Funding Stages

> [!NOTE]
> The roadmap is **indicative.** Funding is **not guaranteed**, and each stage depends on evidence from the one before it. Each gate is a decision point, not a date.

```mermaid
flowchart LR
    S3["S3<br/>Bootstrap"] -->|"Gate:<br/>usable MVP"| S4["S4<br/>Pre-seed / Angel"]
    S4 -->|"Gate:<br/>early retention"| S5["S5<br/>Seed"]
    S5 -->|"Gate:<br/>retention + demand"| S6["S6<br/>Series A"]
    S6 -->|"Gate:<br/>repeatable growth"| SS["Sustainable<br/>scale"]

    classDef stage fill:#2A1B4D,stroke:#C9A227,color:#F5EFE0,stroke-width:1.5px;
    classDef goal fill:#0F3D3A,stroke:#2BB3A3,color:#F5EFE0,stroke-width:1.5px;
    class S3,S4,S5,S6 stage;
    class SS goal;
```

| Stage | Focus | Gate to the next stage |
|---|---|---|
| **S3 — Bootstrap** | Build the MVP using founder effort and low-cost tools; interview readers; test the core reading flow | **Usable MVP** |
| **S4 — Pre-seed / Angel** | Run student and reader pilots; measure activation and repeat use; selectively consider grants or angel capital | **Early retention** |
| **S5 — Seed** | Improve library, synchronization, and social features; test premium pricing and conversion; measure repeat use across cohorts | **Retention plus demand** |
| **S6 — Series A** | Raise against credible traction; strengthen reliability and acquisition; pilot university and institutional plans | **Repeatable growth** |
| **Sustainable scale** | Grow reader and campus communities; develop institutional partnerships; track economics and service quality | — |

The core idea is **earn the next stage with evidence.** Premium pricing is tested at S5, institutional pilots at S6, and neither is assumed to succeed beforehand. The material used for this README begins at S3 and does not describe earlier stages.

---

## Leadership and Operating Principles

The Mid-semester deck defines four C-suite functions as the venture's **proposed leadership framework**.

| Function | Proposed responsibilities |
|---|---|
| **CEO** | Strategy, direction, fundraising, partnerships, team alignment |
| **CTO** | Architecture, product engineering, accessibility, privacy, security, reliability |
| **CMO** | Positioning, acquisition, campus outreach, activation, referrals, retention |
| **COO** | Delivery, planning, operations, risk management, milestones, quality |

### Founding team

**Prachi · Kavyansh · Jyoti · Sukhman**

*These are the four founders listed in the Milestone 1 deck. The source material does not assign individual founders to these functions, so no assignments are made here.*

---

## Trust, Legality, Privacy, and Reliability

These are the principles intended to guide implementation. They are **design goals**; none is claimed as an implemented or verified safeguard.

| Principle | What it means | Status |
|---|---|---|
| **Lawful sources** | Use lawful book sources and respect copyright | Design goal |
| **Source terms** | Respect each source's terms and integration requirements | Design goal |
| **Account and file protection** | Protect user accounts, private files, and reading history | Design goal |
| **Social privacy** | Provide appropriate privacy controls for social activity | Design goal |
| **Tested accessibility and reliability** | Test accessibility and reliability rather than assuming them | Design goal |
| **Right-sized infrastructure** | Expand infrastructure when actual usage justifies it | Design goal |

**Planned measures of service quality:** crashes, loading times, synchronization errors, and completion.

---

## Current Project Status

| Area | Status | Basis |
|---|---|---|
| **Product concept** | Defined | Pitch materials |
| **Three-library model** | Defined | Pitch materials |
| **Accessibility-first direction** | Defined as a direction; not verified | Pitch materials |
| **Customer persona (Meera)** | Composite hypothesis; to validate | Milestone 1 |
| **Reader interviews and survey** | **Not yet conducted** | Milestone 1 |
| **Pricing** | Proposed (₹99–199 per month; ₹149 working assumption); **not validated** | Pitch materials |
| **Market size** | Assumption-driven model; not independently verified | Milestone 1 |
| **MVP** | Roadmap objective (S3); implementation status **not established** by the decks | Mid-semester roadmap |
| **Funding** | None claimed; roadmap stages are indicative | Mid-semester roadmap |
| **Institutional licensing** | Future opportunity | Pitch materials |
| **Launch, users, revenue** | None claimed | — |

**What the project materials do not show:** that any proposed feature has been implemented, that interviews have taken place, that pricing has been validated, or that any projected revenue has been achieved.

---

## Future Directions

All of the following are **proposed or planned**, not confirmed as implemented.

- A more integrated reading interface that unifies library books and personal EPUBs.
- EPUB organization and automatic metadata extraction.
- Reading progress and cross-device synchronization.
- Accessibility-first reading controls.
- Social reading and spoiler-aware discussion.
- Potential shelf import from existing reading platforms.
- Reader pilots and, later, institutional partnerships.

---

## Repository and Technology Stack

The checkout contains a React/Vite implementation of the World Library, browser-local My Library, and an adjustable reader for 46 bundled editions across ten collections and private EPUB imports. My Library supports original EPUB downloads and a reading-data export. Username/password accounts keep separate browser-local profiles. The reader includes bookmarks, keyboard navigation, accessible type controls and on-device read-aloud settings. The sections above describe the broader product concept and roadmap.

Run `npm ci` and `npm run dev` to start locally. Run `npm run lint` and `npm run build` to check the code and build the static site.

- [Product requirements](docs/PRD.md)
- [Design system](docs/DESIGN-SYSTEM.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Deployment](docs/DEPLOYMENT.md)

---

## Contributing, License, and Contact

| Item | Status |
|---|---|
| **Contribution guidelines** | Not yet specified |
| **License** | Not yet specified. Until one is added, no reuse rights should be assumed |
| **Website or live demo** | None exists as far as the project materials establish |
| **Contact** | Not yet specified |
| **Releases** | None. The project has not been released |

---

## Glossary and Source Notes

<details>
<summary><strong>Glossary</strong></summary>

&nbsp;

| Term | Meaning |
|---|---|
| **World Library** | Alexandria's component for discovering and accessing legally accessible books |
| **My Library** | The personal digital bookshelf for a reader's own EPUBs and organization |
| **Social Library** | The component connecting reading with friends, reviews, recommendations, and discussion |
| **EPUB** | An open, reflowable e-book file format |
| **TAM** | Total addressable market. In this model, Indian higher-education enrolment |
| **SAM** | Serviceable available market. TAM × the digital-first / EPUB-reader share |
| **SOM** | Serviceable obtainable market. SAM × the Year-3 target capture |
| **ARR** | Annualized recurring subscription revenue; not profit or cash |
| **S3–S6** | Stages of the indicative roadmap: Bootstrap, Pre-seed / Angel, Seed, and Series A |
| **Crore / lakh** | 10 million / 100,000 |

</details>

<details>
<summary><strong>Sources and items to verify</strong></summary>

&nbsp;

**Primary sources.** The Mid-semester presentation (product concept, leadership framework, and roadmap) and the Milestone 1 presentation (problem canvas, persona, business model, market model, and research plan).

**Items to verify before external use**

- The AISHE 2023–24 enrolment figure and its original source.
- The Indian book- and audiobook-market estimates, including the base year and horizon behind the audiobook CAGR. A simple nine-year check of the audiobook figures gives roughly 24% rather than 23.35%, which is consistent with a differently defined period. It is flagged here, not corrected.
- Which accessibility features belong to the free tier versus Premium.
- The scope of competitor comparisons, since third-party products change.
- What stages S1 and S2 refer to, as the material begins at S3.

**Arithmetic check.** The market-model calculations reproduce correctly. The only discrepancy is rounding: see the notes in [Market Sizing and Statistics](#market-sizing-and-statistics).

</details>

---

<div align="center">

<h3>Alexandria — The book adapts to the reader, not the reader to the book.</h3>

<sub>An early-stage concept by Prachi · Kavyansh · Jyoti · Sukhman</sub>

</div>
