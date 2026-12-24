/** Row shape of `public.editorial`, restricted to the columns this server reads. */
export interface EditorialRow {
  id: number;
  title: string | null;
  link: string | null;
  media: string | null;
  content: string | null;
  pubdate: string | null;
  published_at: string | null;
}

/** Where a search keyword was found; title matches rank above body-only matches. */
export type MatchLocation = "title" | "body";

export interface EditorialSummary {
  id: number;
  title: string;
  media: string;
  published_at: string | null;
  link: string | null;
  snippet: string;
  /** Present only when the search had a keyword. */
  matched_in?: MatchLocation;
}

export interface EditorialDetail {
  id: number;
  title: string;
  media: string;
  published_at: string | null;
  link: string | null;
  content: string;
  truncated: boolean;
}

export interface MediaOutletCount {
  media: string;
  count: number;
}

/** One run of the daily issue analysis, with its topics and their editorials embedded. */
export interface IssueAnalysisRow {
  id: number;
  analyzed_at: string;
  analysis_topic: {
    topic_number: number;
    topic_title: string;
    topic_summary: string | null;
    analysis_article: {
      article_number: number;
      title: string;
      media: string;
      pubdate: string | null;
      link: string;
    }[];
  }[];
}

export interface DailyIssues {
  /** KST day of the analysis, YYYY-MM-DD. */
  date: string;
  /** False when the newest analysis is from an earlier day than today (KST). */
  is_today: boolean;
  analyzed_at: string;
  editorial_count: number;
  /** Outlets that appear in this day's analysis. */
  media: string[];
  issues: {
    number: number;
    title: string;
    summary: string;
    editorials: { title: string; media: string; published_at: string | null; link: string }[];
  }[];
}
