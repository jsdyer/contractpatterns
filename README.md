# Contract Patterns

Follow awards, amendments and repeated vendor relationships. Find patterns worth checking against the original disclosures.

Open https://coolcode.ca/contractpatterns/

<!-- coolcode:guide -->
Search for Adobe or Microsoft to find products bought through resellers, including mentions in French and English comments where available. Select a contract month to filter Records, Repeat awards and Increases. The chart keeps the other months in view for comparison. Recent months may be incomplete and amendment filings can retain the original award date.
Select a column heading to sort. Open a supplier for the original disclosure, separate financial amounts and a link to any matching contract history. The CSV includes every matching disclosure across pages. Award value excludes amendments and standing offers.
In Repeat awards, choose a 7-, 30- or 90-day window and an amount range. Each supplier and department pair shows its busiest window first. Turn on all windows to see overlapping periods. Expand a window to check the awards behind it. Patterns alone cannot establish contract splitting.
Grant Trail links procurement searches to the corresponding search for federal funding agreements. Rank individual amendments by how far their disclosed total exceeds the original amount, including a filter for totals that at least doubled.
Compare the same disclosure between saved dates or follow a possible award and its separately reported amendments. The revision view compares fields recorded in both copies. Open Contract growth timelines to compare total value, change since award and the size of each individual amendment. Try Largest reductions to see decreases. The bars use reporting quarters because the original contract date often repeats.
Open Who gets the contracts? to rank suppliers by number of buyers, record count or reported dollars. Choose a recipient, then a buyer to isolate its records. Switch to U.S. subcontracts to Canada to follow an agency through the prime contractor to a Canadian subrecipient. The CSV follows your search filters across all recipients.
Filter by Shared Services Canada to see this buyer’s notices in Bid Window, or choose Canadian Heritage to open Sport Support disclosures in Grant Trail. These links follow the department, without assuming that a particular supplier received a grant or won a tender.
Open Lobbying records and search for a company or university. Pick a shared name and select a month to inspect separate procurement and in-house communication records. Follow any reference back to the government registers.
<!-- /coolcode:guide -->

[Who gets the contracts?](https://coolcode.ca/contractpatterns/recipients/)

## Department links

The [Canadian awards view](https://coolcode.ca/contractpatterns/recipients/#buyer=ssc-spc&rank=value) links the selected Canadian buyer or a single department path to related public files. Only the federal department code or its corresponding grant collection travels. Absent buyer IDs remain filtered with zero results. U.S. paths do not use these links. Review codes in `web/recipients/model.mjs` against Bid Window’s exact label mappings and Grant Trail’s collection configuration before extending either list.

## Award recipients and subcontractors

The weekly workflow rebuilds a compact award projection from the rolling Canadian capture. It excludes unnamed vendors and non-positive or missing original values. Totals describe disclosure rows in CAD. Revisions and amendments are separate on the main page. Vendor keys fold accents, punctuation and case and can merge or split businesses.

`python3 scripts/recipients.py` refreshes a separate USD sample from [USAspending’s award search API](https://api.usaspending.gov/api/v2/search/spending_by_award/), without a key. For each of the last five completed US fiscal years ending September 30, request the first 100 rows descending by Sub-Award Amount, spending level subawards, award codes A–D, recipient country CAN. Retain positive sub-contracts only, check the location and date, omit street addresses and link by generated prime award ID. Sub-award IDs identify records within the prime. Reporting varies and top rows favour high amounts. A Canadian subrecipient location says nothing about where the work was done. UEI grouping falls back to name. Never join these samples across borders. A failed update preserves the previous edition and its date. Searches use local URL fragments. No visitor query goes to either API.

The opening example comes from a named positive amendment in the saved edition. It shows the reporting quarter and incremental amendment, with the cumulative contract value and a direct federal disclosure link under “Inspect this amendment”.

## Product search

Shortcuts count matches in the selected capture and clear conflicting filters. The search folds accents, punctuation and case. Each word must appear somewhere in the indexed supplier, department, procurement ID, reference, date, quarter, record type, description or comments. A matching product name does not identify the payee. The first column shows matching wording and opens the record. CSV exports include the descriptions, comments, reference and source. The link to the wider federal register sends the typed query only when followed.

The 3 December 2026 capture predates comment collection. The separate archive/bilingual supplement adds French descriptions and both comment fields in English and French as checked on 4 December. It applies only to that exact records digest. The build leaves original archives unchanged. The browser joins the supplement by disclosure ID after the backfill script verifies contract dates. Its manifest lists URLs and response hashes. To reproduce with the original CKAN page responses named p0, p1 and so on, check out that edition and run `python3 scripts/supplement.py CACHE_DIRECTORY`. Missing files are downloaded from the changing source. Keep the historical supplement intact on later updates. New weekly captures include these fields directly. The revision comparison uses the fields that both original files collected. Run the tests and build below, then push to main for Pages publication.

## Replaying disclosure changes

Each live import verifies the source identifier, offset, page length, date order, exact total and requested columns before saving. If a page is incomplete or the source total changes mid-download, rerun after the source settles. The weekly collector and the archive build use the same list of disclosure fields in `scripts/revisions.py`. A record matches by department ID and disclosure reference. An amount changing from blank to zero counts, as does a changed supplier or comment. A newly collected column, different row order or different number of related contracts alone does not. An absence can simply mean a disclosure has left the rolling date range.

Run `python3 scripts/build.py` to regenerate the public diary, RSS, history index, current summary and revision list from the saved files. The build checks each capture against its checksum, date and count, rejects duplicate or inconsistent keys and checks the latest capture against the current disclosures. The source files in `archive/` and `data/` remain as collected. Use the published [archive index](https://coolcode.ca/contractpatterns/data/history.json) for comparable change counts. Older captures retain the original embedded summaries. On 9 December 2026, adding five bilingual and comment fields caused the old summary to count all 63,602 matching disclosures as changed. Replaying the fields collected on both dates found zero changes.

## Sources and interpretation

The rolling collection covers disclosures whose reported contract date lies in the preceding 12 months. This is not a complete amendment census: an amendment may retain an older original contract date.

The source explicitly warns that submissions are unaudited. Disclosure thresholds and procurement rules vary. Amount bands are exploratory controls, not legal tests. Clusters must be checked against source documents before drawing conclusions.

Vendor normalization folds case, punctuation and whitespace; it does not resolve corporate identities or merge similarly named companies by inference. Contract links require both department and a nonempty procurement identifier. Missing or ambiguous links remain explicit.

Award amounts and incremental amendments are kept separate from cumulative reported contract values. Never sum cumulative values as new spending. Reporting quarter is retained because contract date does not necessarily date amendment approval.

## Collection and archive

Schedule: **Weekly** (`31 8 * * 3`, UTC). GitHub schedules are best effort. Scheduled and manual runs collect, validate, commit dated snapshots and deploy. A first code push also collects if no saved dataset exists. Other code pushes rebuild the saved dataset offline.

`data/current.json` contains the latest normalized source records and metadata. `archive/YYYY-MM/*.json.gz` retains distinct captured versions; `data/history.json` lists them. Identical data checks update the check time without manufacturing a change. An initial capture is labelled baseline. Archive data is tracked in Git and does not expire with Actions artifacts. The site has snapshot selection, filtering, source detail, CSV export and an RSS change feed.

The offline build uses Python 3.12 and Node 24 with their built-in libraries. Failed source validation does not replace the published dataset. Optional `HEALTHCHECKS_PING_URL` sends start/success/failure pings for collection runs; no accuracy email is implied.

```sh
python3 -m pip install -r requirements.txt
python3 scripts/collect.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

## Browser data and size checks

Opening the disclosures page requests `data/overview.json`. It contains the first 25 rows, capture options, example counts, monthly chart, facets and totals calculated over the entire current edition. The offline build imports the same counting, search and grouping functions as the browser. Opening the snapshot diary only needs this overview. The revision comparison requests its own index when opened.

Search, sorting, paging, filters, detailed records, full analysis and CSV export use the complete current edition. The browser requests `data/current.columns.json.gz` once on first use, checks the edition and row count, and reconstructs the table in memory. The Canadian recipients view uses `data/recipients.columns.json.gz`. Each table stores repeated strings in dictionaries where useful. Computed fields are omitted only if every value can be regenerated exactly. The build decompresses the generated bytes and checks every field in every row against the original projection. A failed load offers a retry. Choosing another capture cancels the pending display update.

For the 23 December 2026 capture with 59,978 disclosures, the overview was 17,199 bytes. The interactive table took another 2,342,568 bytes. The Canadian recipients table took 971,040 bytes. The unchanged full JSON downloads were 61,943,888 and 11,447,227 bytes before any HTTP compression. The original compressed capture remains available from the method section and the diary.

`python3 scripts/build.py` prints generated sizes and fails before replacing the previous output if the current table exceeds 3,900,000 bytes, the recipients table exceeds 1,850,000 bytes, or the overview exceeds 30,000 bytes plus 1,500 per saved capture. These are project regression checks. To investigate growth, compare the next capture with the previous edition and check whether any new field needs a different representation in `scripts/compact.mjs`. Recheck after a build with `node scripts/compact.mjs dist/data`. Run `python3 tests/browser_smoke.py` with the browser test dependencies to check the initial request, repeat use, retry and CSV coverage.

Browsers without gzip stream support fall back to the current JSON downloads. Opening a historical compressed snapshot requires gzip stream support.

## Privacy

A first search or filter can fetch the shared data file. Its address includes only the public capture digest. Searches and filters run locally, and the data request omits the referrer. Following the wider register link shares the search terms with Open Government. Public data collection runs in GitHub Actions. The shared CoolCode counter records aggregate page opens, without searches or filter values. The explorer and collector do not require a separate Worker. Shared visitor counts and private issue reports follow the [central tool lifecycle procedure](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md). Registration is generated from catalogue IDs: regenerate and deploy affected Worker changes, then verify the live registry. Do not maintain a manual tool list here.

## Software and attribution

Application code is MIT licensed; upstream data retains its original licence and attribution. Follow the source links for original records and terms.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/contractpatterns/actions) with the published timestamps in the [target list](https://github.com/jsdyer/jsdyer.github.io/blob/main/services/refresh-watchdog/targets.json).
<!-- /schedule-reliability -->

## Published freshness

`data/status.json` exposes the existing `checked_at` and `captured_at` from the published dataset without downloading its full records. The watchdog uses `checked_at`: an unchanged successful source check advances it, while an offline build does not.

## Disclosure revisions and contract histories

[Revisions](https://coolcode.ca/contractpatterns/#revisions) are rebuilt offline from each neighbouring pair of verified archive files. The key is department plus disclosure reference. Fields introduced by the collector, derived group counts, additions and departures from the rolling window do not establish an edit. The linked download preserves both copies. A changed value can have several explanations. Find the National Research Council example by selecting amount changes.

[Contract histories](https://coolcode.ca/contractpatterns/#contract-path) use the selected capture. They require one award, at least one amendment, a usable shared department and procurement ID and a single normalized vendor name. Check source references for reused identifiers and missing filings. For example, search for EQ75460858 in the December 2026 edition. A CAD 793,945.62 award has several later disclosures. In the first reporting quarter the first amendment adds CAD 16,969.45, bringing the total to CAD 810,915.07. The next amendment adds CAD 14,326.59. Switch between the three bar measures to distinguish that individual increase from the CAD 31,296.04 change since award. Later quarters show how gaps can prevent identifying the final total.

The timeline uses the available disclosures from one snapshot, independently of the main search filters. It keeps only distinct references and a single named vendor per candidate. The award uses original value as its baseline. Growth equals the reported total minus the award in cents, with percentages only for positive bases. An amendment's own amount is shown separately. Neither a reported total nor a growth figure measures spending.

Quarters are ordered by year and quarter number. Within one quarter the program looks for exactly one next record where the preceding amount plus the filed change equals the next total, repeating until the quarter is exhausted. It labels this as a possible order. Any failure leaves ties in reference order without a chronology. A lone quarter-end observation can still be compared to the award even when intermediate changes are missing. An ambiguous final quarter, missing or conflicting periods, or inconsistent original values suppress the latest comparison. Rows include the disclosure reference and link. The filters for increases and reductions use comparable latest totals only.

Run the existing tests and build before pushing. Future captures feed both views automatically.

## One name, two registers

[Compare shared names](https://coolcode.ca/contractpatterns/lobbying/) in the [federal contract disclosures](https://open.canada.ca/data/en/dataset/d8f85d91-7dec-4fd1-8055-483b77225d8b) and [Lobby Trail](https://coolcode.ca/lobbytrail/). The build creates a compact index from the current capture. It retains awards and amendments with reported vendors, using their contract dates and original award or amendment amounts separately. This date can repeat across amendments. It need not be the date on which a change was approved.

When a visitor opens the comparison, the browser loads CoolCode's vendor index and Lobby Trail's federal index. It looks for full primary names shared by both sources, ignoring letter case and punctuation separators. It retains corporate suffixes and accents, omits ambiguous primary names and keys under four characters, and ignores aliases and consultant registrations. Visitor search can be broader than this underlying join. Selecting a name fetches its group of public reports from CoolCode, with an edition-size check. Search terms remain local and the URL can share a registry organization number and month. Following a reference opens the relevant government register.

The charts use the intersection of the rolling contract window and the [federal in-house report](https://lobbycanada.gc.ca/en/open-data/) date range. The two sources refresh independently through their existing jobs. Missing disclosures, late reports and publication gaps can affect comparisons. A shared name is a possible match only. Neither date proximity nor any other feature here establishes a procurement relationship to lobbying activity.
