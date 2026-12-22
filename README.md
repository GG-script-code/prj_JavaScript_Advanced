# Tongue - Hacker News Reader

A JavaScript application that brings the latest tech news from [Hacker News](https://news.ycombinator.com/) directly to your browser. Built for the Tongue project to democratize access to technology information.

[![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Vitest](https://img.shields.io/badge/tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)

**Live demo:** [https://tongue-hacker-news-gg.netlify.app](https://tongue-hacker-news-gg.netlify.app)

**Repository:** [https://github.com/GG-script-code/prj_JavaScript_Advanced](https://github.com/GG-script-code/prj_JavaScript_Advanced)

> **Note:** the live demo still runs an earlier version. The version described here will be available at the same address after the next deployment.

---

## Overview

Tongue is a fictional Italian media company that delivers news in a fast, clear, and accessible way. This project is a demo application that fetches the latest stories from Hacker News, displays the first 10, and lets the user load more in batches of 10.

Each news item shows its **title**, which links to the original article in a new tab, and its **publication date and time** in Italian. If a story has no valid link, the title opens its Hacker News discussion instead.

The application is built with vanilla JavaScript (ES6+). It uses Vite as bundler and dev server, Axios for HTTP requests, and Vitest for testing.

---

## Screenshots

| Light theme                                      | Dark theme                                     |
| ------------------------------------------------ | ---------------------------------------------- |
| ![Tongue in the light theme](docs/app-light.png) | ![Tongue in the dark theme](docs/app-dark.png) |

---

## Features

- **Latest news**: the first 10 stories load on startup. "Carica altre news" loads 10 more each time and disappears when there are no more stories.
- **Search**: filters the loaded stories by title.
- **Sort**: newest first (the original Hacker News order), title A-Z or title Z-A.
- **Group by date**: in the default order, stories are grouped by day ("Oggi", "Ieri", then the full date).
- **Refresh**: "Aggiorna news" reloads the latest stories from scratch.
- **Error messages**: a message appears when loading fails, and a notice tells how many stories are missing when only some of them fail. Both cases can be retried.
- **Local cache**: complete batches of stories are kept in `localStorage` for 10 minutes to reduce API calls.
- **Dark theme**: follows the system preference at first, then remembers the user's choice.
- **Responsive layout**: works on desktop and mobile, down to 320 px wide.

---

## Architecture

Each part of the code has one job: the API layer fetches the data, the UI classes update the page, the pure functions in `utils/` transform the data, and `main.js` connects them.

```text
prj_JavaScript_Advanced/
├── index.html
├── docs/                             # Screenshots, technical guide and presentation (Italian)
├── src/
│   ├── css/style.css
│   ├── img/logo.svg
│   └── js/
│       ├── main.js                   # Entry point: state, loading and events
│       ├── config.js                 # Shared configuration (Singleton)
│       ├── storage.js                # Safe localStorage wrapper
│       ├── api/
│       │   └── HackerNewsRepository.js   # API access and cache (Repository)
│       ├── ui/
│       │   ├── NewsRenderer.js       # News list, loading and error messages
│       │   ├── LoadMoreButton.js
│       │   ├── NewsControls.js       # Sort menu
│       │   ├── SearchBar.js
│       │   ├── ThemeManager.js       # Light/dark theme
│       │   └── BackToTop.js
│       └── utils/
│           ├── pagination.js         # Next 10 ids
│           ├── search.js             # Filter by title
│           ├── sortStories.js
│           ├── groupByDate.js
│           ├── dateFormatter.js
│           ├── sanitize.js           # Safe titles and links
│           ├── cache.js              # Cache keys and expiry
│           └── partialNotice.js      # Message for missing stories
├── tests/                            # One file per tested module
├── .env.example
├── netlify.toml                      # Build settings for Netlify
├── vite.config.js
└── vitest.config.js
```

The main flows and design choices are explained in Italian in the [technical guide](docs/GUIDA_TECNICA.md).

### Design patterns used

1. **Repository Pattern** (`HackerNewsRepository.js`): all calls to the Hacker News API are in one class, and the rest of the app asks it for stories without knowing about URLs, Axios or the cache. If the API changes, only this file changes. The Axios client is passed to the constructor, so tests can replace it with a fake one and never use the network. The cost is one more layer to read, which would not be worth it for a single request.

2. **Singleton via ES modules** (`config.js`): a module runs only once, so every file that imports `config` receives the same frozen object. This gives one shared configuration without writing a dedicated class. The limit is that every file depends on the same object, so it only holds fixed settings, never data that changes.

### Key technical decisions

- **`Promise.allSettled` for each batch**: with `Promise.all`, one failed request would discard all 10 stories. Here the available stories are shown and the missing ones are reported. If every request fails, the app shows an error and the same page can be requested again.
- **10-second timeout**: without it, a request that never answers would leave the page loading forever. A timeout is handled like any other network error.
- **Original order**: stories are requested in parallel, but they are always shown in the order of the Hacker News list, unless the user sorts them by title.
- **One load at a time**: "Carica altre news" and "Aggiorna news" are disabled while stories are loading. This prevents duplicate requests and stops an old response from overwriting a newer one.
- **External data is not trusted**: titles are escaped before they become HTML, and only `http` and `https` links are accepted.
- **Missing or malformed data**: empty and deleted items are skipped. Invalid titles become "Senza titolo", and stories without a valid date are grouped under "Data sconosciuta".
- **Cache cleanup**: when a new batch is saved, the app removes its own expired entries. Partial batches are never cached, so missing stories can be recovered.

---

## Accessibility

- Every control works with the keyboard and has a visible focus outline.
- After loading, focus returns to the button that was used.
- Loading, the number of stories shown and errors are announced to screen readers.
- Text and control colors meet the WCAG AA contrast ratios in both themes.
- Animations are turned off when the system asks for reduced motion.

These points were checked in the browser and with [axe-core](https://github.com/dequelabs/axe-core), which found no violations. The app has not been tested with a real screen reader.

---

## Tech Stack

| Layer                | Technology                          |
| -------------------- | ----------------------------------- |
| Language             | JavaScript (ES6+)                   |
| Bundler & Dev server | [Vite](https://vite.dev/)           |
| HTTP client          | [Axios](https://axios-http.com/)    |
| Testing              | [Vitest](https://vitest.dev/)       |
| Coverage             | `@vitest/coverage-v8`               |
| Formatter            | [Prettier](https://prettier.io/)    |
| Hosting              | [Netlify](https://www.netlify.com/) |

---

## Getting Started

### Prerequisites

- Node.js 22.12+, 24 or 26+ (LTS recommended)
- npm 10+

### Installation

```bash
git clone https://github.com/GG-script-code/prj_JavaScript_Advanced.git
cd prj_JavaScript_Advanced
npm install
```

### Environment variables (optional)

The app works without any configuration and needs no API key. To change the defaults, copy `.env.example` to `.env` and edit it:

```bash
cp .env.example .env
```

| Variable            | Meaning                      | Default                                 |
| ------------------- | ---------------------------- | --------------------------------------- |
| `VITE_API_BASE_URL` | Address of the API           | `https://hacker-news.firebaseio.com/v0` |
| `VITE_PAGE_SIZE`    | Stories loaded for each page | `10`                                    |

### Development

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### Build for production

```bash
npm run build
npm run preview
```

The first command creates the optimized files in `dist/`. The second serves them at [http://localhost:4173](http://localhost:4173).

The included `netlify.toml` tells Netlify to run the build command and publish `dist/`.

### Run tests

```bash
npm run test:run        # Single run
npm run test:coverage   # With coverage report
```

---

## Testing

The project has **158 automated tests**. They focus on data handling and loading, the critical parts of the app:

| Test file              | Tests | What it checks                                                         |
| ---------------------- | ----- | ---------------------------------------------------------------------- |
| `HackerNewsRepository` | 33    | Requests, timeout, missing data, total and partial failures, cache     |
| `main`                 | 22    | First load, load more, order, refresh, retries, repeated clicks, focus |
| `NewsRenderer`         | 30    | Safe titles and links, heading levels, error alerts                    |
| `sanitize`             | 40    | HTML escaping, link validation, discussion links                       |
| `pagination`           | 5     | First, last and out-of-range pages, invalid input                      |
| `sortStories`          | 5     | Each order, original list unchanged, invalid input                     |
| `cache`                | 6     | Expiry and keys                                                        |
| `dateFormatter`        | 4     | Italian format, missing dates                                          |
| `groupByDate`          | 5     | "Oggi", "Ieri", older and missing dates, order                         |
| `search`               | 4     | Matching, empty search, invalid input                                  |
| `partialNotice`        | 4     | Message for missing stories                                            |

Overall coverage is about 80% of the statements. The repository and all the functions in `utils/` have 100% statement coverage.

The tests run in Node.js with simple fake page elements, not in a real browser. `ThemeManager` and `BackToTop` contain only page interactions, so they have no automated tests and were checked manually.

---

## Known Limitations

- Search and sorting apply only to the stories already loaded, not to all of Hacker News.
- Hacker News provides at most 500 new story ids at a time.
- The app needs an internet connection: the list of the latest stories is never cached.
- Titles are shown in their original language, usually English.

---

## License

This project was developed as part of a JavaScript Advanced course assignment. The client "Tongue" is fictional.

---

Built with care by [GG-script-code](https://github.com/GG-script-code).
