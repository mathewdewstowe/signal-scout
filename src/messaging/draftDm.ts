import { Campaign } from "../schemas/campaign";
import { PersonSignal } from "../schemas/personSignal";

export function draftDm(signal: PersonSignal, campaign: Campaign): string {
  const { messagingGuidelines: mg } = campaign;
  const firstName = signal.name.split(" ")[0];

  // Pick the most relevant pain category found
  const topMatch = signal.matchedSignals
    .filter((m) => m.foundIn === "comment" || m.foundIn === "post")
    .sort((a, b) => b.weight - a.weight)[0];

  const hookLine = topMatch
    ? buildPainHook(topMatch.category, campaign.offer)
    : `I came across something you posted and thought it was relevant to what we're building.`;

  const lines = [
    `Hi ${firstName},`,
    ``,
    hookLine,
    ``,
    campaign.offer,
    ``,
    mg.callToAction,
    ``,
    mg.senderName,
  ];

  // Enforce neverUse rules
  let draft = lines.join("\n");
  for (const banned of mg.neverUse) {
    const re = new RegExp(banned.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    draft = draft.replace(re, "");
  }

  // Trim to max length
  if (draft.length > mg.maxDmLength) {
    draft = draft.slice(0, mg.maxDmLength - 3) + "...";
  }

  return draft;
}

function buildPainHook(category: string, offer: string): string {
  const hooks: Record<string, string> = {
    "pipeline-leak": "Given what you posted about prospects falling through the cracks before they reach an AE,",
    "demo-quality": "Given what you shared about the gap between a great demo and a closed deal,",
    "sales-capacity": "Given what you noted about sales capacity constraints,",
    "qualification": "Given what you raised about qualifying prospects before they hit the AE,",
    "ai-strategy": "Given what you shared about AI strategy,",
    "pe-value-creation": "Given what you wrote about value creation in your portfolio,",
    "automation": "Given your thoughts on automation and workflows,",
    "generic": "I saw what you posted and it resonated,",
  };

  return (hooks[category] || hooks["generic"]) + ` I wanted to reach out directly.`;
}
