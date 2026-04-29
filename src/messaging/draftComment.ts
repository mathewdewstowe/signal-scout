import { Campaign } from "../schemas/campaign";
import { PersonSignal } from "../schemas/personSignal";

export function draftComment(signal: PersonSignal, campaign: Campaign): string {
  const { messagingGuidelines: mg } = campaign;

  const topMatch = signal.matchedSignals
    .filter((m) => m.foundIn === "post" || m.foundIn === "comment")
    .sort((a, b) => b.weight - a.weight)[0];

  let comment: string;

  if (topMatch) {
    comment = buildCategoryComment(topMatch.category, campaign.offer);
  } else {
    comment = `Really interesting take. The challenge you're describing is exactly what we're trying to solve at Sonesse.ai — happy to share what we're building if useful.`;
  }

  // Enforce neverUse
  for (const banned of mg.neverUse) {
    const re = new RegExp(banned.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    comment = comment.replace(re, "");
  }

  if (comment.length > mg.maxCommentLength) {
    comment = comment.slice(0, mg.maxCommentLength - 3) + "...";
  }

  return comment;
}

function buildCategoryComment(category: string, offer: string): string {
  const templates: Record<string, string> = {
    "pipeline-leak":
      "This is a real gap. The prospect falls off the radar before they're AE-ready and there's nothing in between to keep them warm. We're building something that sits exactly there.",
    "demo-quality":
      "The demo experience is such an underrated part of the funnel. When it's generic, it loses people early. We're working on something that makes every demo feel personalised, live, and adaptive.",
    "sales-capacity":
      "Agreed — AE time is the most expensive resource in any sales org. The question is what runs before the AE gets involved. That's the problem we're solving.",
    "qualification":
      "The qualification problem is real. Most orgs rely on the AE to do discovery that could have happened earlier. We're building something that changes that.",
    "ai-strategy":
      "Totally agree. The orgs moving fastest on AI right now aren't just automating tasks — they're rethinking the whole workflow. Happy to share what we've seen work.",
    "pe-value-creation":
      "This is exactly the operational lever most PE-backed cos underinvest in. The AI layer isn't just cost reduction — it's revenue acceleration when applied right.",
    "automation":
      "The automation opportunity here is bigger than most realise. The hard part is figuring out which workflows to touch first. Happy to share what we've seen.",
  };

  return templates[category] || `Really resonates. We're building something directly relevant to this — happy to share.`;
}
