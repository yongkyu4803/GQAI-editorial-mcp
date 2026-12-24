import { ISSUE_ANALYSIS_TABLE } from "../constants";
import {
  formatDailyIssuesJson,
  formatDailyIssuesMarkdown,
  ResponseFormat,
  toDailyIssues,
  toKstDay,
} from "../format";
import type { GetDailyIssuesInput } from "../schemas/editorial";
import { getSupabaseClient } from "../services/supabase";
import type { IssueAnalysisRow } from "../types";

const COLUMNS =
  "id, analyzed_at, analysis_topic(topic_number, topic_title, topic_summary, " +
  "analysis_article(article_number, title, media, pubdate, link))";

/** Enough rows to hold every run of a single day (the most ever recorded is 4). */
const MAX_RUNS_PER_DAY = 10;

function articleCount(row: IssueAnalysisRow): number {
  return row.analysis_topic.reduce((sum, topic) => sum + topic.analysis_article.length, 0);
}

/**
 * Some days were analyzed more than once, and a few of those runs are incomplete.
 * Keeps the run covering the most editorials; rows arrive newest first, so ties go
 * to the latest run.
 */
function pickBestRun(rows: IssueAnalysisRow[]): IssueAnalysisRow | undefined {
  return rows.reduce<IssueAnalysisRow | undefined>(
    (best, row) => (!best || articleCount(row) > articleCount(best) ? row : best),
    undefined,
  );
}

export async function getDailyIssues(params: GetDailyIssuesInput): Promise<string> {
  const supabase = getSupabaseClient();

  // The analysis day is the KST day of `analyzed_at`. The date written in the `query`
  // label is hand-typed on older rows and sometimes wrong, so it is not used.
  let query = supabase.from(ISSUE_ANALYSIS_TABLE).select(COLUMNS);
  if (params.date) {
    query = query.lte("analyzed_at", `${params.date}T23:59:59.999+09:00`);
  }
  const { data, error } = await query
    .order("analyzed_at", { ascending: false })
    .limit(MAX_RUNS_PER_DAY);

  if (error) {
    return `Error: Supabase query failed (${error.message}).`;
  }

  const rows = (data ?? []) as unknown as IssueAnalysisRow[];
  if (rows.length === 0) {
    return "해당 날짜와 그 이전에는 쟁점 분석이 없습니다. 분석은 2025-05-03부터 있습니다.";
  }

  const latestDay = toKstDay(rows[0].analyzed_at);
  if (params.date && latestDay !== params.date) {
    return (
      `${params.date}에는 쟁점 분석이 없습니다. 일요일에는 분석하지 않으며, 당일 분석은 오전 6시 20분경(KST)에 올라옵니다. ` +
      `그 이전의 가장 최근 분석은 ${latestDay}입니다. date="${latestDay}"로 다시 호출하세요.`
    );
  }

  const best = pickBestRun(rows.filter((row) => toKstDay(row.analyzed_at) === latestDay));
  const issues = toDailyIssues(best as IssueAnalysisRow, toKstDay(new Date().toISOString()));

  return params.response_format === ResponseFormat.JSON
    ? formatDailyIssuesJson(issues)
    : formatDailyIssuesMarkdown(issues);
}
