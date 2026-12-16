# Legislative profiles

> **December 2026: rebuilt for the 90th Legislature.** The site covers all 181
> seats, not the 78 TACA target-committee members. Membership is the official
> 90th roster; district data carries forward because state legislative
> boundaries did not change for 2026. Committee assignments, leadership, staff
> and the incoming members' voting records do not exist yet and are shown as
> pending. The 89th build is preserved under `_archive/profiles-89th/`.

Two things live here: the **live Texas site**, and the **reusable skill** that
built it, now also applied to Kentucky. The repo is split by state so the two
never get confused again.

## Structure

| Path | What it is | Deployed? |
| --- | --- | --- |
| `index.html` | The neutral Texas site (`/`): markup, styles and behavior in one file | **yes** |
| `taca/index.html` | The TACA client page (`/taca`). **Generated** from `index.html`; never edit by hand | **yes** |
| `clients/<slug>/` | Each client's config, logo and profile layer. See Client pages | **yes** |
| `vercel.json`, `favicon*`, `apple-touch-icon.png` | Static hosting config and icons | **yes** |
| `texas/data/` | The Texas source data. `geo/` is the only part the page loads at runtime | partly |
| `texas/pdf-profiles/`, `texas/RESEARCH_GUIDE.md` | Standalone PDF profiles and the Texas field guide | no |
| `texas/reference/` | The LegiScan contact roster PDF. Tracked since the start, so it is publicly fetchable | **yes** |
| `kentucky/data/` | Redistricting Data Hub block-level 2024 results, 120 MB | no |
| `kentucky/extract/` | All 100 House and 38 Senate districts: demographics, industry, places, boundaries, elections, votes | no |
| `kentucky/profiles/` | Rendered Kentucky profile drafts | no |
| `skill/` | `SKILL.md`, the ten scripts, the reference docs, the knowledge index | no |
| `_archive/` | Superseded index.html snapshots, old render previews, the audit matrix | no |

Only `index.html`, its icons, `vercel.json` and the tracked parts of
`texas/data/` are committed. Everything else is in `.gitignore`, which explains
per entry why. **The reason matters: Vercel serves the repo root, so anything
committed is publicly fetchable at the site's URL.**

## Local preview

**A web server is required.** Profile content is fetched at runtime, so opening
`index.html` straight from the file system shows the shell and an explanatory
message, not the site.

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
untracked for that reason; see Data sources.

`/taca_profiles.html` (the TACA site's original address) permanently redirects to `/taca`.

## Client pages

`/` is the neutral site. Each advocacy client gets a copy at `/<slug>` (TACA: `/taca`)
that adds that client's analysis on top of the neutral profiles.

| Path | What it is |
| --- | --- |
| `clients/<slug>/config.json` | Client name, page title, logo path, and the committees the client tracks |
| `clients/<slug>/logo.jpg` | Header logo |
| `clients/<slug>/profiles/<chamber>-<district>.json` | The client layer for each profile |
| `<slug>/index.html` | **Generated** by `skill/scripts/build_client_pages.py`. Never edit by hand |

**Section layout.** Profiles are arranged by `LAYOUT` in `index.html`, following the Legislative
Intelligence Platform Information Document (2 December 2026). The data files keep their original
section names; the page moves each piece to its place when a profile opens. A section `LAYOUT`
does not know is still shown, just before Sources.

| Group | Sections shown | Original data sections |
| --- | --- | --- |
| (top) | Quick Read, Snapshot | Snapshot |
| District Profile | District Overview, District Map | the same names |
| District Demographics | Population & Growth, Income & Economic Conditions, Housing & Households, Community & Workforce, Key District Issues | Demographics, Population Centers, Economic Pillars, Key Issues |
| Election & Political Landscape | District Competitiveness, Voter Turnout & Participation, Competitiveness Classifications, Campaign Finance | Election Results, Presidential Result, Campaign Finance |
| Member Profile | Biography & Influence, Capitol Office, Key Staff & Relationships | Biography & Influence, Staff Directory |
| Client Specific Analysis (client pages) | Relevant Legislation & Voting History, Geographic Locations in District, Community Complaints & Opposition, Key Takeaways & Messaging | Voting Record Analysis, Industry Locations, Community Climate, Strategic Relevance |
| (end) | Sources | Sources |

**What goes where.** The four sections the platform document files under "Client
Specific Analysis" (Industry Locations, Voting Record Analysis, Community Climate,
Strategic Relevance) live only in the client layer. Everything else is neutral and
lives in `texas/data/profiles/`. When a client page opens a profile, a client section
replaces the neutral section with the same title; `LAYOUT` decides where it appears.

**Neutral text that named TACA.** 54 hand-written neutral sections were originally
written as TACA research. The neutral copy drops only the clause or sentence that
names TACA (nothing is reworded) and carries a note saying it was adapted; the TACA
layer keeps the original. Every cut is listed in `_archive/generic-removals-review.md`.
Many neutral sections still use construction-materials framing without naming TACA.
A neutral rewrite of those sections is pending.

**Rebuild client pages after any change to `index.html`:**

```bash
python3 skill/scripts/build_client_pages.py --write
```

To add a client: copy `clients/taca/config.json` to `clients/<slug>/`, add the logo
and the profile layer, then run the build.

**Access.** Client pages are public addresses with a `noindex` tag, not a login.
Anyone with the address can open them, and the files under `clients/` can be
fetched directly.

## Data sources

Every profile section is pre-rendered HTML inlined into the `LEGISLATORS`
array in `index.html`. Nothing is fetched at runtime. The tables below record
what each of the two newest sections was built from, and when it was captured,
so it does not have to be reconstructed later.

### TACA Industry Locations (client page), all 181 districts

Built 7 December 2026 from official registries, locations re-checked 10 December 2026, by
`skill/scripts/taca/build_industry_locations.py`
and `render_industry_locations.py`. Data: `clients/taca/data/industry-locations.json`; raw downloads
in `skill/data/industry-raw/` (not committed; the 84 MB Census county file is re-downloaded).

| Registry | Kept | Sites |
| --- | --- | --- |
| TCEQ Aggregate Production Operations (data.texas.gov) | Active registrations: quarries, pits, other APOs | 1,077 |
| MSHA Mines data set | Texas, Active or Intermittent, not portable, stone / sand and gravel / cement | 616 |
| TCEQ general permit TXG110000, Concrete Production Facilities | Active authorizations (3 listed twice, merged) | 1,048 |

Placement (revised 10 December 2026 after an aerial-photo review). Agency coordinates are
often wrong: in a random sample of 120 sites whose point fell in the recorded county, 39 showed
no operation within about 300 to 600 m on USGS aerial photos (MSHA points were the worst). So
no site is placed by its coordinates alone:

| Rule | House | Senate |
| --- | --- | --- |
| Whole recorded county in one district: placed by county | 1,408 | 1,435 |
| Location confirmed and only one district within reach: placed by location | 831 | 861 |
| Confirmed spot near a district line, or agency county and coordinates disagree: listed as "may be in this district" in each candidate, not counted | 111 | 79 |
| Split county, location not confirmed: listed under every district sharing the county, not counted | 391 | 366 |

"Confirmed" means an operation is visible on aerial photos at the registered point or at the
Census-geocoded street address, or the registered point is within 500 m of the geocoded street
address. District lines: Texas Legislative Council PLANH2316 / PLANS2168 (full detail).
Review data: `skill/data/industry-review.json` (not committed): 1,292 photo checks of 1,251
sites, judged by eye on zoom-16 USGS imagery that can be a few years old; Census Geocoder
results for 885 concrete-permit street addresses (634 matched). Cross-check on exact address
matches: where the photo showed no plant at the registered point, the street address was a
median 10.6 km away; where it showed one, the address was within 1 km in 34 of 37. Independent audit
(`skill/scripts/audit/audit_industry_locations.py`, rewritten): every record matches the raw
files; all 5,482 district decisions re-derived with Census TIGER/Line 2025 counties and
districts plus the review file (0 disagreements); 8,761 rendered rows, all counts, map markers
and both side lists checked: 0 problems; a mutation test caught every planted error. Earlier
versions: `_archive/taca-overlays-pre-reloc/`.

### Fields added from the platform information document, 14 December 2026, all 181 profiles

Written by `skill/scripts/render_document_fields.py`. Each block sits between `<!--doc:NAME-->`
markers at the end of its section, so a re-run replaces only its own blocks. Nothing that was
already in a profile was changed or removed.

| Field | Source |
| --- | --- |
| Population change since 2020, age groups, income and education compared with Texas | 2020 Census on current district lines (Texas Legislative Council); ACS 2024 5-year tables B01001, B19001, B15003. The Texas column is the sum of the 150 House districts |
| Ballots cast, primary and runoff turnout, 2022 and 2024 | Legislative Council Red-206 reports (`elections/primaries-2022-2024.json`). District figures add up exactly to the statewide totals. No report exists for the 2024 runoffs, so those are summed from precinct returns; 10 districts with a split precinct show "Not available" |
| Primary results and ratings, 2022 to 2026 | 2026: Secretary of State official canvass. 2022 and 2024: Legislative Council precinct returns (ted.capitol.texas.gov), surnames only |
| Partisan lean | Simple average of the district margin minus the Texas margin in President 2024, U.S. Senate 2024 and Governor 2022 |
| Member facts, committees, biography quotes, district offices | `members-official.json`: Legislative Reference Library (service, home city), Texas Legislature Online (89th committees), official House and Senate member pages (quotes are word for word, checked by script). No email addresses |

Not added, and why:

- Registered voters by party: Texas does not register voters by party.
- 2026 registration and turnout by district: not published yet.
- Top 5 employers by district: no public dataset reports employers by legislative district.
- Member photos: no official source allows reuse. The House site policy (house.texas.gov/help/privacy) says another site may not incorporate its graphic images. The Senate site states no terms for reusing member portraits. The Reference Library's photos need State Preservation Board permission. Checked 15 December 2026; photos need written permission from the chamber or the member's office first.
- Staff email addresses and LinkedIn profiles: excluded by the publication rule.
- Occupation, education, caucuses and priorities for new members: pending official member pages for the 90th.
- Estimated revenue of facilities: no official source.

### Snapshot, District Overview and Key Issues, all 181 profiles

Rebuilt 7 December 2026 from verified data only by `skill/scripts/render_overview.py`
(replacing the Snapshot placeholder and the held-back District Overview and Key Issues).
New data: `texas/data/supplement/acs-dp-2024.json` (`skill/scripts/pull_issue_indicators.py`).

| Section | Content | Source |
| --- | --- | --- |
| Snapshot | One table of key facts, each repeated from the section named beside it | Other sections; member status from Texas Legislature Online |
| District Overview | Counties (residents, share of district, share of county), land area, communities, people, economy, 2024 and 2026 voting | TLC Red-150 (2020 Census); figures repeated from other sections; Texas comparisons from the Census ACS |
| Key Issues | 23 measured conditions in 6 groups, each with the Texas figure and Higher / Lower / No clear difference | Census ACS 2024 5-year Data Profiles, with margins of error; a difference is called only when it is larger than the combined 90% margin of error |

Key Issues describes conditions in the district, not the member's priorities. Variables are
chosen by their exact Census label, so a renumbered variable stops the pull. Every measure
that also appears elsewhere on the profile (income, poverty, unemployment, home value, rent,
education, foreign-born, median age, commute) matches it on all 181 profiles. Independent
audit (`skill/scripts/audit/audit_overview.py`): re-pulls the Census values live, re-tests every
call, checks the county table against the raw Red-150 files and traces every number in the
Snapshot and Overview to its source: 21,554 checks, 0 problems. Also fixed: SD 14's Quick Read
named Manor among its largest communities; the Council's counts put Wells Branch ahead.

### 2026 primaries (inside Election Results), all 181 profiles

Added 7 December 2026 by `skill/scripts/build_primaries_2026.py` and
`skill/scripts/render_elections.py`. Data: `texas/data/elections/2026-primaries.json`.
Raw downloads and the canvass PDFs are kept in `texas/data/elections/_sos/` (not committed).

| Item | Rule |
| --- | --- |
| Source | Texas Secretary of State official canvass: 2026 Republican and Democratic Primary Elections (3 Mar 2026) and Primary Runoff Elections (26 May 2026), from the SoS results system linked on sos.texas.gov as "Official election results (2025 to present)" |
| What is shown | The member's own party primary, plus the runoff where there was one. Seats not on the 2026 ballot (13 senators, 2 vacant Senate seats) say so |
| Labels | "current member" only on the candidate whose ballot name is the 2026 nominee's; "held the seat in the 89th Legislature" only where the SoS incumbent marker is on and the surname matches the 89th holder (4 seats: HD 3, HD 85, HD 101, HD 149) |

Checks: all 325 legislative primary and runoff races were read twice, from the results
data and from the SoS Official Canvass Report PDFs, and agree on every vote and total
(one ballot name is spelled differently between the two; the canvass PDF name is used).
All 166 members on the 2026 ballot were confirmed as their party's nominee (outright
majority or runoff win); 312 of 313 major-party general candidates match their primary's
winner (HD 19's Democratic nominee was replaced after the primary). An independent audit
(`skill/scripts/audit/audit_primaries.py`) compares 1,046 displayed numbers and labels with
the canvass PDFs: 0 problems.

The 2026 general results on the site still match the SoS results system exactly (166 races,
checked 7 Dec 2026); the SoS had not yet posted its official canvass report for 3 Nov.

### Campaign Finance (new section, after Election Results), all 181 profiles

Added 7 December 2026 from the Texas Ethics Commission's downloadable database
(`skill/scripts/finance/`, rendered by `skill/scripts/render_finance.py`). Data:
`texas/data/campaign-finance/finance-2025-2026.json`.

| Item | Rule |
| --- | --- |
| Accounts | The member's own candidate account, matched by office, district and name (all 179 seated members; 10 nickname or name-variant matches and 1 duplicate-name case checked by hand), plus any committee the Commission formally links as SUPPORTING the member (8 members) |
| Period | Reports starting 1 Jan 2025 or later; corrected reports replace originals; Speaker-race reports excluded |
| Raised / cash on hand | Cover-sheet totals; cash on hand from each account's latest report |
| Top contributors | Itemized contributions, combined by name as reported; no addresses shown |

Checks: 971 of 972 reports reconcile exactly (itemized + unitemized = reported total;
the exception is a $10 gap on one HD 45 report as filed, noted on that profile). 338
reports match the Commission's own published totals and cash-on-hand lists exactly.
Raised, cash on hand and loans on all 179 profiles match an independent recomputation.
The Commission's data has no industry field, so contributors are not grouped by industry.

### Pre-push audit, 3 December 2026

Every figure on both sites was re-checked against its official source with code
written separately from the build (`skill/scripts/audit/`).

| Area | Check | Result |
| --- | --- | --- |
| Census figures | 49,956 stored values vs a fresh Census API pull; 16,652 derived figures recomputed | 0 errors |
| Displayed data numbers | 22,381 numbers traced to a verified source value | 0 untraceable |
| Land area, density | vs Census 2024 Gazetteer | **Fixed**: polygons counted water as land (up to 122% too large). Now official land area |
| Population centers, counties | vs Texas Legislative Council Red-125 / Red-150 | **Fixed**: block-group estimates (some summed past 100%) replaced by exact 2020 counts |
| Election and presidential tables | 1,236 rows vs raw Council files | **Fixed**: double rounding (0.1 errors); now rounded once from vote counts |
| 2026 results | 166 races vs the live SoS page | 0 errors |
| Member names | 179 vs Texas Legislature Online | **Fixed**: 39 names (accents, nicknames, casing) |
| Staff | 389 people, 135 offices vs TXDirectory and HRO | 0 errors |
| TACA voting records | 1,604 rows; House vs TLO record votes and the House Journal | **Fixed**: 5 Senate rows misread from the journal (NO shown on 31-0 votes) |

**Hand-written write-ups are held back.** Biography (both sites; District Overview, Key
Issues and TACA's Industry Locations were rebuilt from data on 7 Dec 2026) and TACA's Community Climate and Strategic Relevance
came from the earlier build. The audit found wrong facts in 30 profiles, including
descriptions of the wrong district (HD 115, HD 87, HD 146), so every one now shows a
"Being verified" note (decision: Jas, 3 Dec 2026). The originals are saved in
`_archive/writeups-held-back-2026-12-03/` for a verified rewrite.

### Election Results and Presidential Result (sections 4 and 5), all 181 profiles

Rebuilt 3 December 2026 from official sources only, by `skill/scripts/build_election_history.py`
and `skill/scripts/render_elections.py`. Derived data: `texas/data/elections/history-2020-2024.json`.
Raw downloads are kept in `texas/data/elections/_tlc/` (not committed).

| Data | Source |
| --- | --- |
| 2026 district races | Texas Secretary of State results page, last updated 4 Nov 2026 (`2026-general.json`). The state canvass can adjust totals slightly |
| 2022 and 2024 district races | Texas Legislative Council precinct returns (data.capitol.texas.gov, 2022 and 2024 General), summed per district |
| President 2020 and 2024, U.S. Senate 2024, Governor 2022 by district | Texas Legislative Council Red-206 election analysis for PLANH2316 and PLANS2168. 2020 is re-tabulated onto the current lines |
| Registration and turnout | Same Red-206 reports |

The Council publishes candidates by surname. A winner is shown in full and marked as the
current member, or as the seat's 89th-Legislature holder, only when surname and party
both match; two checked exceptions are listed in `render_elections.py` (HD 79 ballot
name, SD 7 spelling in the Council's files). Spot checks against Ballotpedia: HD 118 2022
and 2024 match exactly; SD 27 differs by up to 8 votes, as the Council's caveat allows.
The earlier hand-written presidential text carried estimated figures, 27 of them off by
3 or more points; it was replaced on both sites and is listed with the official figures
in `_archive/presidential-text-replaced-review.md`.

### Voting Record Analysis, returning members added 14 December 2026

71 returning House members and two House members who moved to the Senate (SD 3, SD 22) were
shown as having no recorded votes. Their 89th-session records are now in place, from
`skill/scripts/taca/render_voting_record.py`. The script first reproduces every record already
published, exactly, before it writes. All 112 House records also list the member's role on the
14 industry bills, read from each bill's author and sponsor page on Texas Legislature Online.
The quarry tables in Industry Locations now show the employee count MSHA lists for each mine.

### Voting Record Analysis (section 12), the first 78 profiles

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
numbers; the Senate Journal does not number its votes.

Impact tags are assessed against TACA's published objectives and are **not**
statements of TACA's position on any bill. TACA published no bill-level
positions for the 89th.

### Staff Directory (section 14), 90th Legislature

| Source | Used for | Captured |
| --- | --- | --- |
| TXDirectory public-access snapshots, House and Senate | Staff names, titles, office, phone for the 135 members returning to the same seat | Compiled 1 Dec 2026 |
| [HRO Focus Report 89-5](https://hro.house.texas.gov/pdf/focus/staff89interim.pdf) | Kept for HD 95 and HD 146, where the snapshot lists no named staff | Jan 2026 |

**Publishing decision, 3 Dec 2026 (Jas):** the TXDirectory snapshot is published
on the site even though the skill's publication rule limits staff data to the
legislature's own directories. This is a deliberate exception for this source,
not an oversight. The rest of the rule still applies: no emails, an "as of" date
on every section, employment shown as unconfirmed, damaged names flagged rather
than corrected.

Staff attach to an **office, not a seat**. A row is used only when the office it
is published under names the member who returns to that seat. New members,
the three House-to-Senate movers and the two vacant seats show nothing from
this source. Four rows listed under new members' own offices (HD 1, 14, 15,
SD 22) are held back until those members take office. The matched data lives
in `texas/data/staff/`, which is untracked.

## Working data

`texas/data/census`, `texas/data/demographics`, `texas/data/geo` and
`texas/data/votes` are tracked. `texas/data/keyvotes`, `texas/data/_osdata`,
`texas/data/staff` and `texas/pdf-profiles` are intentionally **untracked**:
they are working data and internal notes, and the repo root is publicly served.

`kentucky/`, `skill/` and `_archive/` are untracked in full. The skill folder
includes `GAPS.md`, which lists what is unverified on the live site; that is
not something to publish alongside the site.

### Runtime dependencies

As of the December 2026 split, `index.html` no longer carries profile content.
It is 453 KB instead of 2.9 MB, and fetches these:

| Path | Loaded | Holds |
| --- | --- | --- |
| `texas/data/profiles/index.json` | on page load | the card and filter data for every member: name, district, party, committees, quick read, snapshot |
| `texas/data/profiles/<chamber>-<district>.json` | when a profile is opened, then cached | that member's 12 neutral sections |
| `clients/<slug>/profiles/<chamber>-<district>.json` | client pages only, with the above | the client's 4 sections, plus original text for any neutral section trimmed of the client's name |

Both are **tracked**, because the repo root is what Vercel serves. If they stop
being committed the deployed site renders an empty grid.

District maps are drawn from
`texas/data/geo/{house,senate}/<district>.json` and
`texas/data/geo/state-outline.json`, fetched from the site root (`/texas/data/...`) so client pages resolve them too. Move that
folder and the maps go blank. Those paths appear in `index.html` as `loadGeo(...)`
calls and one `dataRoot` option.

## Kentucky

Built by the same skill with no Kentucky-specific configuration written.
`kentucky/extract/README.md` records what is there, how it was verified, and
what is deliberately missing. Nothing about Kentucky is deployed.

## Editing

Edit `index.html` for markup, styles and behavior; edit the files under
`texas/data/profiles/` for content. There is no bundler or template layer, so
what is in those files is what ships. After editing `index.html`, rebuild the client
pages (see Client pages). Before pushing, `git status` should show nothing
from `kentucky/`, `skill/` or `_archive/`.
