import { Campaign } from "../schemas/campaign";
import { Post, PersonRef } from "../schemas/post";
import { MatchedSignal, Scores } from "../schemas/personSignal";
import { differenceInDays, parseISO } from "date-fns";

export function scorePerson(
  person: PersonRef,
  post: Post,
  matches: MatchedSignal[],
  campaign: Campaign
): Scores {
  const personaFit = scorePersonaFit(person, campaign);
  const companyFit = scoreCompanyFit(person, campaign);
  const painSignal = scorePainSignal(matches);
  const recency = scoreRecency(post.postedAt);
  const engagementQuality = scoreEngagementQuality(matches, person);

  const weights = { personaFit: 0.30, companyFit: 0.20, painSignal: 0.25, recency: 0.10, engagementQuality: 0.15 };
  const total =
    personaFit * weights.personaFit +
    companyFit * weights.companyFit +
    painSignal * weights.painSignal +
    recency * weights.recency +
    engagementQuality * weights.engagementQuality;

  return {
    personaFit: round(personaFit),
    companyFit: round(companyFit),
    painSignal: round(painSignal),
    recency: round(recency),
    engagementQuality: round(engagementQuality),
    total: round(total),
  };
}

function scorePersonaFit(person: PersonRef, campaign: Campaign): number {
  if (!person.title) return 3;
  const titleLower = person.title.toLowerCase();

  let best = 0;
  for (const persona of campaign.targetPersonas) {
    let score = 0;

    // Title match
    const titleMatch = persona.titles.some((t) => titleLower.includes(t.toLowerCase()));
    if (titleMatch) score += 6;

    // Seniority match
    const seniorityMatch = persona.seniority.some((s) => titleLower.includes(s.toLowerCase()));
    if (seniorityMatch) score += 3;

    // Required keywords
    if (persona.mustHaveKeywords) {
      const kwMatch = persona.mustHaveKeywords.filter((k) =>
        titleLower.includes(k.toLowerCase())
      ).length;
      score += Math.min(kwMatch, 1);
    }

    best = Math.max(best, Math.min(score, 10));
  }

  return best;
}

function scoreCompanyFit(person: PersonRef, campaign: Campaign): number {
  if (!person.company) return 4;
  const companyLower = person.company.toLowerCase();
  const criteria = campaign.targetCompanies;
  let score = 5; // baseline — we don't know headcount from a name

  if (criteria.mustHaveKeywords) {
    const hits = criteria.mustHaveKeywords.filter((k) =>
      companyLower.includes(k.toLowerCase())
    ).length;
    score = Math.min(score + hits * 2, 10);
  }

  if (criteria.industries) {
    const hit = criteria.industries.some((i) => companyLower.includes(i.toLowerCase()));
    if (hit) score = Math.min(score + 2, 10);
  }

  if (criteria.excludeIndustries) {
    const excluded = criteria.excludeIndustries.some((i) =>
      companyLower.includes(i.toLowerCase())
    );
    if (excluded) score = Math.max(score - 5, 0);
  }

  return score;
}

function scorePainSignal(matches: MatchedSignal[]): number {
  if (matches.length === 0) return 0;
  const raw = matches.reduce((sum, m) => sum + m.weight, 0);
  return Math.min(raw * 10, 10);
}

function scoreRecency(postedAt?: string): number {
  if (!postedAt) return 5;
  try {
    const days = differenceInDays(new Date(), parseISO(postedAt));
    if (days <= 1) return 10;
    if (days <= 3) return 9;
    if (days <= 7) return 8;
    if (days <= 14) return 6;
    if (days <= 30) return 4;
    if (days <= 60) return 2;
    return 1;
  } catch {
    return 5;
  }
}

function scoreEngagementQuality(matches: MatchedSignal[], person: PersonRef): number {
  // Commenter with comment matches > liker > poster
  const commentMatches = matches.filter((m) => m.foundIn === "comment").length;
  const titleMatches = matches.filter((m) => m.foundIn === "title").length;

  let score = 3; // baseline
  score += Math.min(commentMatches * 2, 4);
  score += Math.min(titleMatches * 2, 3);
  if (person.connectionDegree === "1st") score = Math.min(score + 1, 10);
  if (person.connectionDegree === "2nd") score = Math.min(score + 0.5, 10);

  return Math.min(score, 10);
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}
