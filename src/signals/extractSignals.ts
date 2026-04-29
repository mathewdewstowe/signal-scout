import { Campaign } from "../schemas/campaign";
import { Post, PersonRef } from "../schemas/post";
import { PersonSignal } from "../schemas/personSignal";
import { classifyPainInText, dedupeMatches } from "./classifyPain";
import { scorePerson } from "../scoring/scorePerson";
import { randomId } from "../outputs/writeJson";

export function extractSignalsFromPosts(posts: Post[], campaign: Campaign): PersonSignal[] {
  const now = new Date().toISOString();
  const signals: PersonSignal[] = [];
  const seen = new Set<string>(); // dedup by person URL per campaign

  function addSignal(
    person: PersonRef,
    signalType: PersonSignal["signalType"],
    post: Post,
    signalText?: string
  ) {
    const key = `${campaign.id}:${person.linkedinUrl || person.name}`;
    if (seen.has(key)) return;
    seen.add(key);

    const titleMatches = classifyPainInText(
      person.title || "",
      campaign.painSignals,
      "title"
    );
    const companyMatches = classifyPainInText(
      person.company || "",
      campaign.painSignals,
      "company"
    );
    const textMatches = signalText
      ? classifyPainInText(signalText, campaign.painSignals, "comment")
      : [];
    const postMatches = classifyPainInText(post.content, campaign.painSignals, "post");

    const allMatches = dedupeMatches([
      ...titleMatches,
      ...companyMatches,
      ...textMatches,
      ...postMatches,
    ]);

    const scores = scorePerson(person, post, allMatches, campaign);

    signals.push({
      id: randomId(),
      campaignId: campaign.id,
      name: person.name,
      linkedinUrl: person.linkedinUrl,
      linkedinUrn: person.linkedinUrn,
      title: person.title,
      company: person.company,
      connectionDegree: person.connectionDegree,
      signalType,
      sourcePostId: post.id,
      signalText,
      matchedSignals: allMatches,
      scores,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const post of posts) {
    // The poster themselves is a signal if they match personas
    addSignal(post.author, "poster", post, post.content);

    // Likers
    for (const liker of post.likers) {
      addSignal(liker, "liker", post);
    }

    // Commenters
    for (const comment of post.comments) {
      addSignal(comment.author, "commenter", post, comment.text);
    }
  }

  return signals;
}
