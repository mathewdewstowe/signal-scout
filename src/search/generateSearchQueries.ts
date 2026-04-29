import { Campaign } from "../schemas/campaign";

export interface GeneratedQuery {
  platform: "linkedin" | "twitter" | "google";
  type: "post-search" | "people-search" | "hashtag";
  query: string;
  rationale: string;
}

export function generateSearchQueries(campaign: Campaign): GeneratedQuery[] {
  const queries: GeneratedQuery[] = [];

  // LinkedIn post searches from pain signal phrases
  const topSignals = campaign.painSignals
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 6);

  for (const signal of topSignals) {
    queries.push({
      platform: "linkedin",
      type: "post-search",
      query: `"${signal.phrase}"`,
      rationale: `Pain signal: ${signal.category}`,
    });
  }

  // LinkedIn people searches from persona titles × pain keywords
  const painKeywords = topSignals.map((s) => s.phrase.split(" ")[0]);
  for (const persona of campaign.targetPersonas) {
    for (const title of persona.titles.slice(0, 3)) {
      queries.push({
        platform: "linkedin",
        type: "people-search",
        query: `title:"${title}" ${painKeywords.slice(0, 2).join(" OR ")}`,
        rationale: `Persona match: ${title}`,
      });
    }
  }

  // Campaign-level seed queries
  for (const seed of campaign.searchSeeds) {
    if (seed.booleanQuery) {
      queries.push({
        platform: "linkedin",
        type: "post-search",
        query: seed.booleanQuery,
        rationale: `Seed topic: ${seed.topic}`,
      });
    } else {
      const q = seed.keywords.map((k) => `"${k}"`).join(" OR ");
      queries.push({
        platform: "linkedin",
        type: "post-search",
        query: q,
        rationale: `Seed topic: ${seed.topic}`,
      });
    }
  }

  // Hashtag suggestions
  const hashtagCandidates = campaign.searchSeeds.flatMap((s) =>
    s.keywords.map((k) => k.replace(/\s+/g, "").toLowerCase())
  );
  for (const tag of hashtagCandidates.slice(0, 5)) {
    queries.push({
      platform: "linkedin",
      type: "hashtag",
      query: `#${tag}`,
      rationale: `Hashtag monitoring`,
    });
  }

  return queries;
}

export function formatQueriesForReview(queries: GeneratedQuery[]): string {
  const grouped: Record<string, GeneratedQuery[]> = {};
  for (const q of queries) {
    const key = `${q.platform} / ${q.type}`;
    (grouped[key] = grouped[key] || []).push(q);
  }

  return Object.entries(grouped)
    .map(([group, qs]) => {
      const lines = qs.map((q) => `  • ${q.query}  (${q.rationale})`).join("\n");
      return `## ${group}\n${lines}`;
    })
    .join("\n\n");
}
