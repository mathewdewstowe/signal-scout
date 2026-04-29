import fs from "fs";
import { parse } from "csv-parse/sync";
import { Post, PersonRef } from "../schemas/post";
import { randomId } from "../outputs/writeJson";

// Expected CSV columns (flexible — maps common export formats):
// name, linkedin_url, title, company, signal_text, post_url, posted_at, signal_type
export function importCsvSignals(filePath: string, campaignId: string): Post[] {
  const content = fs.readFileSync(filePath, "utf-8");
  const records = parse(content, { columns: true, skip_empty_lines: true, trim: true });

  const postsByUrl: Map<string, Post> = new Map();

  for (const row of records as Record<string, string>[]) {
    const postUrl = row["post_url"] || row["postUrl"] || "";
    const postKey = postUrl || `synthetic-${randomId()}`;

    if (!postsByUrl.has(postKey)) {
      postsByUrl.set(postKey, {
        id: randomId(),
        url: postUrl || undefined,
        author: {
          name: row["author_name"] || row["authorName"] || "Unknown",
          linkedinUrl: row["author_url"] || row["authorUrl"] || undefined,
          title: row["author_title"] || row["authorTitle"] || undefined,
          company: row["author_company"] || row["authorCompany"] || undefined,
          connectionDegree: "unknown",
        },
        content: row["post_content"] || row["postContent"] || "",
        postedAt: row["posted_at"] || row["postedAt"] || undefined,
        likeCount: parseInt(row["like_count"] || "0", 10),
        commentCount: 0,
        repostCount: 0,
        comments: [],
        likers: [],
        source: "csv-import",
        campaignId,
        importedAt: new Date().toISOString(),
      });
    }

    const post = postsByUrl.get(postKey)!;
    const signalType = (row["signal_type"] || "commenter").toLowerCase();

    const person: PersonRef = {
      name: row["name"] || "Unknown",
      linkedinUrl: row["linkedin_url"] || row["linkedinUrl"] || undefined,
      linkedinUrn: row["linkedin_urn"] || row["linkedinUrn"] || undefined,
      title: row["title"] || undefined,
      company: row["company"] || undefined,
      connectionDegree: (row["connection_degree"] as PersonRef["connectionDegree"]) || "unknown",
    };

    if (signalType === "liker") {
      post.likers.push(person);
    } else {
      post.comments.push({
        id: randomId(),
        author: person,
        text: row["signal_text"] || row["comment"] || "",
        postedAt: row["comment_at"] || undefined,
        likeCount: parseInt(row["comment_likes"] || "0", 10),
        replies: [],
      });
    }
  }

  return Array.from(postsByUrl.values());
}
