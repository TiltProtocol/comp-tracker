# Competition tracker

A public page of open cash-prize hackathons, government challenges, ranked directories, and the platforms to watch. It is a static site, ready for GitHub Pages at [https://tiltprotocol.github.io/comp-tracker/](https://tiltprotocol.github.io/comp-tracker/).

The page reads JSON from `data/`. Update those files to add or remove rows. Do not hard-code competitions in the HTML.

## Preview locally

From the repository root:

```bash
python3 -m http.server 4173
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Paths are relative, so the same files work at the `/comp-tracker/` subpath on GitHub Pages. Check the data before you commit:

```bash
node scripts/validate-data.mjs
```

## Deploy

Pushes to `main` run [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). The workflow validates the JSON, then publishes with `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`. Pull requests run the validator only.

After the first merge, turn on Pages once: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Weekly update

1. Edit the JSON files below. Keep every URL as `https`.
2. Set `lastUpdated` to the check date (`YYYY-MM-DD`) in **every** data file. `data/meta.json` is the date the page shows, and the validator requires the others to match it.
3. Update `checkedOn` in `meta.json` (for example `December 10, 2026`).
4. Run `node scripts/validate-data.mjs`.
5. Push to `main`.

`data/meta.json` includes shell commands for the feeds to diff each week.

## JSON schema

### `data/meta.json`

| Field | Type | Notes |
| --- | --- | --- |
| `lastUpdated` | string | `YYYY-MM-DD`. Canonical stamp. Shown as “Last updated”. |
| `title`, `description`, `siteUrl` | string | Site identity. `siteUrl` is the public Pages URL. |
| `checkedOn` | string | Human-readable check date. |
| `prizeNote`, `deadlineNote`, `trackerNote` | string | Shown with the table. |
| `weeklyCheck` | string | Shell commands for the weekly diff. |
| `notes` | string[] | Caveats: what was verified and what was left out. |

### `data/competitions.json`

`{ "lastUpdated": "YYYY-MM-DD", "competitions": [ ... ] }`

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | Unique display name. Linked to `url`. |
| `url` | string | Official page. Must start with `https://`. Opens in a new tab. |
| `organizer` | string | Sponsor or agency. |
| `prize` | string | Prize text as stated, including currency and structure. |
| `prizeAmount` | number | Face value used for sorting and the header total. Do not convert currencies. |
| `currency` | string | `USD`, `EUR`, or `SGD`. The header sums USD on its own and lists the others beside it. Add a code here and in `scripts/validate-data.mjs` if a new currency appears. |
| `deadline` | string | Organizer’s wording, including the time zone when one is stated. |
| `deadlineDate` | string | `YYYY-MM-DD` sort key. Use the close date, or the registration close when that is the binding date. |
| `format` | string | Online, hardware, pitch, and so on. |
| `eligibility` | string | `open` (companies and teams can enter), `restricted` (region, citizenship, or partner limit), or `check` (rules were not fully confirmed). |
| `geography` | string | One of `Open to all`, `US only`, `International (restricted list)`, `Restricted / check`. If a source row has no explicit geography, use `Open to all` when `eligibility` is `open`, otherwise `Restricted / check`. The page filters are All, Open to all, US only, International, and Check. |
| `who` | string | Eligibility note shown in the table. |
| `fields` | string[] | One or more of `AI / ML`, `Software`, `Physics / Quantum`, `Math / Algorithms`, `Engineering / Hardware`, `Science / Health`, `Web3 / AI infra`. New labels show up in the field filter automatically. |
| `source` | string | `government` or `company`. Intergovernmental bodies (ITU, Dubai Chamber, Singapore agencies) are `government`. |

### `data/directories.json`

| Field | Type | Notes |
| --- | --- | --- |
| `intro`, `alertsIntro` | string | Section leads. |
| `directories` | object[] | Ranked list. `rank` is 1-based and must match array order. Each row has `name`, `url`, `covers`, `typicalPrize`, `teamFit`, `alerts`. |
| `alsoChecked` | object[] | `{ name, url, verdict }` for directories that were reviewed and not ranked. |
| `aggregators` | object[] | `{ name, url, covers, subscribe }` for feeds and calendars. |

### `data/government-platforms.json`

`groups` is exactly three objects, in this order:

1. `us-federal` — US Federal
2. `third-party-hosts` — Third-Party Hosts
3. `other-governments` — Other Governments and International Bodies

Each group has `id`, `title`, `intro`, optional `calloutTitle` and `callout`, and `platforms`. Each platform has `name`, `url` (`https://…` or `null` when there is no single page), `lists`, `typicalPrize`, `whoCanWin`, `alerts`, and `status`.

### `data/highlights.json`

Editorial selections, not a second copy of the full table. `topPicks` and `governmentPicks` are arrays of `{ name, url, summary }`. `topPicksIntro`, `topPicksNote`, `governmentPicksIntro`, and `governmentPicksNote` are the section copy.

### `data/x-monitoring.json`

Read by the weekly routine, not rendered on the page. `lastUpdated` must match `meta.json`.

| Field | Type | Notes |
| --- | --- | --- |
| `intro`, `queryNotes`, `howToGrow` | string | How the X sweep runs and how to grow the lists. |
| `accounts` | object[] | `{ handle, followers, why }`. `handle` starts with `@`; no duplicates. |
| `queries` | string[] | X search strings for `search_posts_all`. |
| `ignore` | object[] | `{ handle, reason }` for look-alike, spam or token-reward sources to skip. |

Keep this file free of private notes. It is a public page.
