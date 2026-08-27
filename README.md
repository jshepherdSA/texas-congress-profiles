# TACA · Legislative Profiles · 89th Texas Legislature

A single-page, self-contained profile browser for members of the 89th Texas
Legislature. Everything — markup, styles, data, and behavior — lives in
`index.html`; there are no build steps, dependencies, or external requests
apart from the Google Fonts stylesheet.

## Structure

| File | Purpose |
| --- | --- |
| `index.html` | The entire site |
| `vercel.json` | Static hosting config (clean URLs, legacy path redirect, cache headers) |

## Local preview

Open `index.html` directly in a browser, or serve it:

```bash
python3 -m http.server 8000
# → http://localhost:8000
```

## Deployment

**Production: https://texas-congress-profiles.vercel.app**

Hosted on Vercel as a static site with no build step. Vercel serves the repo
root directly, so `index.html` is the root route. Pushes to `main` deploy to
production; pushes to any other branch get a preview URL.

Because the repo root is served directly, anything committed is publicly
fetchable at that URL. Working data and internal notes are deliberately left
untracked for that reason — see Data sources.

`/taca_profiles.html` (the file's previous name) permanently redirects to `/`.

## Data sources

Every profile section is pre-rendered HTML inlined into the `LEGISLATORS`
array in `index.html`. Nothing is fetched at runtime. The tables below record
what each of the two newest sections was built from, and when it was captured,
so it does not have to be reconstructed later.

### Voting Record Analysis (section 12) — all 78 profiles

| Source | Used for | Captured |
| --- | --- | --- |
| [Texas House Journal, 89R](https://journals.house.texas.gov/HJRNL/89R/HTML/) | Every House record vote and member position | Aug 2026 |
| [Texas Senate Journal, 89R](https://journals.senate.texas.gov/SJRNL/89R/HTML/) | Every Senate record vote and member position | Aug 2026 |
| [TLO record-vote crosswalk](https://capitol.texas.gov/reports/generalvotesbydatehouse.aspx) | Official measure, motion and totals per record vote | Aug 2026 |
| Open States v3 API | Bill linkage and corroboration of journal readings | Aug 2026 |
| [TLO bill analyses](https://capitol.texas.gov/tlodocs/89R/analysis/html/) | Neutral description of each bill | Aug 2026 |
| TLO witness lists | Who registered for and against, where it exists | Aug 2026 |
| [TACA legislative objectives](https://www.tx-taca.org/legislative_objectives) | The six objectives impact tags are assessed against | Aug 2026 |

House bill labels are inferred from the journal, which records the bill but
not the motion; the crosswalk resolves the motion for the votes shown. Senate
record-vote numbers in the working data are an internal counter, not TLO
numbers — the Senate Journal does not number its votes.

Impact tags are assessed against TACA's published objectives and are **not**
statements of TACA's position on any bill. TACA published no bill-level
positions for the 89th.

### Staff Directory (section 14) — all 78 profiles

| Source | Used for | Captured |
| --- | --- | --- |
| [HRO Focus Report 89-5, "Legislative Staff"](https://hro.house.texas.gov/pdf/focus/staff89interim.pdf) | Capitol room, office phone and staff for both chambers | Published Jan 2026; read 27 Aug 2026 |
| `senate.texas.gov/members/dNN/staff.php` | Full live rosters — **exists for SD 2, 6 and 25 only** | 27 Aug 2026 |
| `senate.texas.gov/member.php?d=NN` | District director names — published for SD 7 and 28 only | 27 Aug 2026 |

The per-senator staff page exists only where that senator's own member page
links to it; the other 28 districts return 404. Where a live roster exists it
supersedes the January directory, and anyone the live page omits is carried
over and marked. SD 4 and SD 9 have no entry in the January directory at all.

Only what these official directories publish is rendered: names, titles,
Capitol room, office phone. Email addresses on the Senate staff pages are
deliberately not captured.

## Working data

`data/census`, `data/demographics`, `data/geo` and `data/votes` are tracked.
`data/keyvotes`, `data/_osdata`, `data/staff` and `_pdf_profiles` are
intentionally **untracked** — they are working data and internal notes, and
the repo root is publicly served.

## Editing

Edit `index.html` and push. There is no bundler or template layer, so what is
in the file is what ships.
