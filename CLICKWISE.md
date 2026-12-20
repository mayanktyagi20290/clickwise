# Clickwise — project context

Search Console intelligence SaaS by Mayank. Turns Google Search Console data into a ranked list of SEO, AEO and GEO fixes, each with an estimated clicks-per-month gain.

## Links
- Live site: https://mayanktyagi20290.github.io/clickwise/
- Audit tool (sample data): https://mayanktyagi20290.github.io/clickwise/app.html?demo
- Repo: https://github.com/mayanktyagi20290/clickwise (branch `main`, GitHub Pages from root)
- Origin: generic rebuild of the internal GSC dashboard (gsc-dashboard repo, `original.html`). All Unstop-specific logic removed.

## Stack
Static site, no backend yet. Vanilla JS + Chart.js + SheetJS from cdnjs, Inter font.
- `index.html` + `landing.css` — marketing site (hero with live engine output, features, AI search, pricing, FAQ)
- `app.html` — audit tool; `app.js` (onboarding, file import, Google sign-in via Google Identity Services, API pulls with pagination, routing), `engine.js` (analysis, pure functions), `forecast.js` (growth forecast and target), `explain.js` (action explanations), `filters.js` (smart filters + plain-English parser), `workflows.js` (workflow templates + runners), `views.js` (screens + table/chart helpers), `automation.js` (Smart filters, Workflows, workflow results), `demo.js` (sample site trailcraft.co), `config.js` (app name, OAuth client ID, row limits)
- `styles.css` — shared tokens and app styles; assets versioned with `?v=N` to bust cache
- `privacy.html`, `terms.html` — needed for Google OAuth verification

## Reports in the audit tool
Why traffic changed (`#why`, `rootcause-view.js`: change against the compare period split into impressions vs CTR, brand vs non-brand, brand names, site sections, landing pages and searches with a likely cause per loser, weekly trend, and a paste-ready written answer; no fetching, uses the loaded compare period; unit-tested in `tests/rootcause.test.js`) · Overview (headline clicks-to-gain, gradient KPI tiles, Day/Week/Month trend, going well / needs attention / opportunities, top 3 actions, position distribution, CTR by position vs benchmark, top queries and pages, site sections, branded split, anonymous-query share, indexing checklist) · Action plan · Almost page one · Titles to rewrite · Competing pages (exact query×page via API, stem estimate for file uploads) · Losing ground (vs previous period, with likely cause) · AEO & GEO signals (AI Overview, AI Mode, zero-click pages, vs expected, GEO readiness, question / conversational / comparison / freshness / position-one lists) · Queries · Pages (relative tiers) · Site sections (click any folder for a deep dive: sub-folders, URLs, queries, folder-level fixes) · Search intent · Workflows (12 one-click templates, saved per site) · Smart filters (plain English → validated filter chips, step-by-step builder, optional Search Console recipe under Advanced).

Dashboard actions (`today.js` logic, `today-view.js` cards, unit-tested in `tests/today.test.js`): **Today's 5 actions** on the dashboard (the landing view) lists the top 5 open priorities with clicks to gain or recover, each with page, search, fix and clicks/month; **Done** turns one into an implemented task dated today (`via: 'today'`, Undo removes it). **Done & impact** shows each done change's page (and, when signed in to Search Console, the page's search) for the 14 days before vs after: clicks, impressions, CTR, position, with the fix tracker's verdict once 7+ days are in.

Business decisions (`#decide`, `decide.js` logic, `decide-view.js` page and dashboard card, unit-tested in `tests/decide.test.js`; Search Console data only, no outside volume or revenue): **Weekly owner summary** (3 wins, 3 risks, 3 decisions built by fixed rules from the data, Copy as plain text; also a dashboard card) · **Money pages** (owner tags pages or folders, saved per site in `cw:money:<site>`; address-based suggestions; Today's 5 actions put money-page actions first and tag them) · **Demand radar** (non-brand searches grouped into topics by their strongest shared two-word phrase, impressions vs the previous period scaled to equal days; growing questions; searches new since the previous period's rows) · **Brand health** (brand vs non-brand clicks and share vs previous period with a plain verdict; weekly chart from Search Console's brand/other regex split, or the sample's) · **Market gaps** (countries and devices well below the site click rate with untapped clicks a month at the site average; page-one searches with low CTR from `A.ctrQueries`). Sign-in now also pulls the country dimension.

AI Overview impact (`#aio`, `aio.js` logic, `aio-view.js` page, tested in `tests/aio.test.js`; Dec 2026): non-brand searches on page one whose impressions held (≥90% of before, scaled to equal days) and rank held (no more than 1.5 places worse) but CTR fell 30%+ (and 0.3+ pts) against the compare period. Clicks/month lost = impressions × CTR drop. Labelled a likely sign, never proof (GSC has no AI Overview report). Feeds the opportunity engine as type `ai-shift` (recovery 20–60%, never counted in totals, confidence capped at Medium), so priorities and Today's 5 can pick it up by score; adds one risk and, when room, one decision to the Weekly owner summary. Sample data has 6 such searches.

Ready-to-paste fixes (`#fix`, `draft.js` logic, `draft-view.js` page, tested in `tests/draft.test.js`; Dec 2026): for each action with a page (Today's 5, AI Overview impact pages, other open priorities; "Draft fix" links on the dashboard rows, the AIO pages table, the opportunity detail and drawer) a new title, meta description, FAQ question and 40–60 word answer (plus FAQPage JSON-LD) with Copy buttons. Starts as a template from the page's own non-brand searches (query × page rows; facts left in [brackets]); "Write with AI" uses Chrome built-in AI (Gemini Nano) or the user's own free Gemini API key (`cw:gemini-key`, this browser only, sent straight to Google; models gemini-flash-latest then gemini-2.5-flash), labelled "AI-written". Prompt forbids invented facts. **Missing words**: words of the page's searches the page never uses, weighted by impressions, as a copyable brief; reads the live page when CORS allows, otherwise compares with the page address and says so; paste HTML/text for a full check.

Beta readiness (Dec 2026): a new analysis lands on the Dashboard (`#dashboard`) and skips the brand-terms screen (brand names guessed from the domain; a note on the dashboard offers Looks right / Edit). Picker: last-used property preselected, optional fields under More options, button "Show my 5 actions". **Since your last visit** (`revisit.js` logic, `revisit-view.js` card, tested in `tests/revisit.test.js`): one snapshot per site in `cw:visit:<site>` (visit day, last data day, last-7-day totals, Today's 5 action ids); shows new days, week-on-week clicks and new actions; drop alert when the last 7 days fall 15%+ (50+ clicks the week before); weekly Monday 9:00 calendar reminder (.ics). Email alerts need a backend (refresh tokens + mail), not built. **Share** (`sharelink.js`, `share.html`): Share link and PDF on the Weekly owner summary put the summary inside the link after the #; share.html renders it as text only and prints to PDF.

Navigation: Dashboard · SEO opportunities (Action plan, Almost page one, Titles to rewrite, Competing pages, Losing ground) · Automation (Workflows, Smart filters) · AI search visibility · Explore (Queries, Pages, Site sections, Search intent) · Settings (brand names, ignored searches, excluded pages).

Data sources: upload of the GSC Performance Excel export, Google sign-in (webmasters.readonly; search type and device filters; compare period), or sample data. Brand terms guessed from the domain, with misspelling suggestions; stored per site in the browser.

## Design decisions
- Product principle: users choose the outcome, Clickwise does the technical work. No user-facing regex; the old Regex library was replaced by Smart filters + Workflows (old `#regex` links redirect).
- Filters are data, never code: parser output is a JSON spec checked by `validate()` before running; text values are matched as plain strings (escaped when used inside internal matchers). Any future AI parsing must emit the same spec and pass the same validation.
- Only working features appear in the UI: no schedule buttons until the backend exists.
- Estimates (since the Oct 2026 audit): clicks per month, low–high ranges; site's own CTR curve (≥30 queries per position) with benchmark fallback; per-query ratio keeps answer-box searches from inflating gains; 10% cap per row; headline counts each query once, page estimates never added. Likely sitelinks and utility URLs set aside with reason + Include override. Dashboard tiles are site totals from daily data; coverage of query/page rows shown; "not represented in this export" replaces "anonymous" for uploads.
- Command Center v2 (Oct 2026): Do today and Growth target above the fold; forecast.js keeps observed / target / opportunity / forecast apart, counts each click once and excludes non-recoverable declines; explain.js gives why/evidence/affected/steps per action; tasks and fixes share one change log; Priorities has an impact × effort matrix; visual direction from the user's reference screenshots (priority bars, KPI tiles, kanban cards).
- UI redesign (Oct 2026, from the user's reference screenshot): white cards on cool-grey, indigo accent; sidebar with logo mark and coloured counts; top bar with connection status, print icon and Ask Clickwise; heading with Top priority for today; KPI cards with sparklines; trend chart with metric tabs and previous-period line; Growth target ring; opportunities table with filter chips; Active tasks; Quick insights; Recent changes & impact; Top winning pages. Presentation only.
- Tests: `npm test` (unit, regression on anonymised real export, Playwright browser). Audit doc: "Clickwise — Application Audit (Oct 2026)".
- Look follows the SemanticsX GSC Audit style the user liked: indigo/slate palette, white rounded cards, gradient KPI tiles, collapsible icon cards with count pills, control bar with date pill. Style patterns only — no logos, names or copy taken.
- Compact type scale (14px base) — user found earlier version too large.
- Features borrowed from SEOSignalX GSC Insights: position distribution, CTR by position, top keywords/pages, anonymous queries, search type and device filters.

## Market and positioning
Competitors on GSC data: SEO Gets ($0/$39/$49, unlimited sites; striking distance, brand split, decay, content groups), SEOTesting ($50–$375; testing, cannibalisation, long history), SEOTalos, SEO Stack, Looker Studio/BigQuery (free, DIY). Quick wins, brand split, cannibalisation and decay are not unique.

Differentiators to build before charging:
1. "Fix-ready" output — AI title/meta rewrites from each page's real GSC queries with CTR gain; one-click briefs for almost-page-one queries; 40–60 word answer drafts for AI Overview queries. Pitch: "Search Console tells you what happened. Clickwise writes the fix."
2. India pricing and agencies — ₹799–1,499/month via Razorpay, white-label PDF, boss-ready summaries.
3. Weekly "what changed" alerts by email or WhatsApp.
Plan: launch free as a lead magnet now; paid tier once #1 and #3 exist (needs a small backend holding the Claude API key, refresh tokens and daily sync).

## To do
- Create Google OAuth client, add `https://mayanktyagi20290.github.io` as an authorized origin, paste ID into `config.js`; later move to an own domain and submit for verification (sensitive scope).
- Replace placeholders: `hello@clickwise.example`, canonical URL, final product name.
- Check the Unstop employment agreement on side projects/IP before launch.
- Backend roadmap: refresh tokens + daily sync (history beyond 16 months), alerts, GA4 join, multi-property, team seats, billing.
