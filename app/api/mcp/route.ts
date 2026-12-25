import { createMcpHandler } from "mcp-handler";
import {
  GetDailyIssuesInputSchema,
  GetEditorialInputSchema,
  ListMediaOutletsInputSchema,
  SearchEditorialsInputSchema,
} from "@/lib/schemas/editorial";
import { withUsage } from "@/lib/services/usage";
import { getDailyIssues } from "@/lib/tools/getDailyIssues";
import { getEditorial } from "@/lib/tools/getEditorial";
import { listMediaOutlets } from "@/lib/tools/listMediaOutlets";
import { searchEditorials } from "@/lib/tools/searchEditorials";

const baseHandler = createMcpHandler(
  (server) => {
    server.registerTool(
      "search_editorials",
      {
        title: "Search Editorials",
        description: `Search Korean newspaper editorials (사설) by keyword, media outlet, and/or publish date range.

This searches across all 23,000+ editorials collected from major Korean media outlets (call list_media_outlets for the current total). It does NOT return full article text in the list view — each result includes a short snippet; use get_editorial with the returned id to fetch the full body.

Args:
  - query (string, optional): case-insensitive substring to match in title or body text. An English edge never matches inside a longer English word: "AI" matches "AI가" or "(AI)" but not "said"; "inflation" does not match "inflationary"
  - title_only (boolean): match query against the title only, default false. Set true for topic searches — body matching also catches editorials that only mention the keyword in passing
  - media (string, optional): exact media outlet name, e.g. "조선일보" (see list_media_outlets for valid values)
  - date_from / date_to (string, optional): YYYY-MM-DD, inclusive, filters on publish date (KST)
  - limit (number): 1-100, default 20
  - offset (number): pagination offset, default 0
  - response_format ('markdown' | 'json'): default 'markdown'

Returns: matching editorials (title, media, date, link, snippet). With a query, editorials whose title matches come first, then those matching only in the body — each group newest first, and each result carries matched_in ("title" | "body"). Without a query, all results are newest first.

Examples:
  - "Find 조선일보 editorials about 최저임금 in 2025" -> query="최저임금", media="조선일보", date_from="2025-01-01", date_to="2025-12-31"
  - "What editorials came out today about the election" -> query="선거", date_from=today, date_to=today
  - "List editorials about AI from the last month" -> query="AI", title_only=true, date_from=<30 days ago>, date_to=today

Error Handling:
  - Returns a natural-language message (not an exception) when the query fails or nothing matches, with a suggestion for how to adjust filters.`,
        inputSchema: SearchEditorialsInputSchema,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (params) => ({
        content: [{ type: "text", text: await searchEditorials(params) }],
      }),
    );

    server.registerTool(
      "get_editorial",
      {
        title: "Get Editorial",
        description: `Fetch the full text of a single editorial by id or original article URL.

Use this after search_editorials to read the complete body of a specific editorial (search results only include a short snippet).

Args:
  - id (number, optional): the editorial's numeric id, from search_editorials results
  - link (string, optional): the editorial's original article URL, as an alternative to id
  - response_format ('markdown' | 'json'): default 'markdown'
  - Exactly one of id/link should be provided (id takes precedence if both are given)

Returns: title, media outlet, publish date, original link, and full body text. Very long bodies (>25,000 characters) are truncated with a note.

Error Handling:
  - Returns "No editorial found for ..." if the id/link doesn't match any row — double check the value came from search_editorials.`,
        inputSchema: GetEditorialInputSchema,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (params) => ({
        content: [{ type: "text", text: await getEditorial(params) }],
      }),
    );

    server.registerTool(
      "get_daily_issues",
      {
        title: "Get Daily Issues",
        description: `Get the day's top 3 issues (오늘의 쟁점 3개) across Korean newspaper editorials, each with a summary and the editorials behind it.

Use this for "what are today's editorials about", "오늘의 쟁점", "오늘 사설 정리", or the issues of a past day. For a specific keyword, use search_editorials instead.

Args:
  - date (string, optional): YYYY-MM-DD (KST). Omit for the most recent analysis
  - response_format ('markdown' | 'json'): default 'markdown'

Returns: the analysis date, the outlets covered, and the issues in order — each with a title, a summary comparing how outlets argue, and its editorials (title, media, link). Pass a link to get_editorial for the full text.

Good to know:
  - A new analysis lands around 06:20 KST, Monday to Saturday. There is none on Sundays. Without a date, check the returned date: before 06:20 or on a Sunday it is an earlier day's (is_today is false in json).
  - Coverage starts 2025-05-03. The issues draw on 7 national dailies (경향신문, 동아일보, 조선일보, 중앙일보, 한겨레, 한국경제, 한국일보), not on every outlet search_editorials covers.
  - Issue grouping and summaries are AI-generated. Check the original editorial before quoting.

Error Handling:
  - When the date has no analysis, returns a message naming the closest earlier date that has one.`,
        inputSchema: GetDailyIssuesInputSchema,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (params) => ({
        content: [{ type: "text", text: await getDailyIssues(params) }],
      }),
    );

    server.registerTool(
      "list_media_outlets",
      {
        title: "List Media Outlets",
        description: `List every media outlet present in the editorial database, with how many editorials each has.

Use this to discover valid values for the 'media' filter on search_editorials, or to get a quick sense of source coverage.

Args:
  - response_format ('markdown' | 'json'): default 'markdown'

Returns: outlets sorted by editorial count, descending, plus the total number of editorials scanned.`,
        inputSchema: ListMediaOutletsInputSchema,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (params) => ({
        content: [{ type: "text", text: await listMediaOutlets(params) }],
      }),
    );
  },
  {
    serverInfo: { name: "gqai-editorial-mcp-server", version: "0.1.0" },
  },
);

// Fully open — no auth gate. The underlying `editorial` and issue-analysis
// tables only grant a public SELECT RLS policy anyway, so this exposes nothing
// that isn't already readable with the anon key.
const recordedHandler = withUsage(
  "editorial",
  ["search_editorials", "get_editorial", "get_daily_issues", "list_media_outlets"],
  baseHandler,
);

export { recordedHandler as GET, recordedHandler as POST };
