import fs from "fs";
import { PostSchema, Post } from "../schemas/post";

export function importJsonPosts(filePath: string, campaignId: string): Post[] {
  const raw = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  const items = Array.isArray(raw) ? raw : [raw];

  const posts: Post[] = [];
  const errors: string[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = { ...items[i], campaignId, source: "json-import", importedAt: new Date().toISOString() };
    const result = PostSchema.safeParse(item);
    if (result.success) {
      posts.push(result.data);
    } else {
      errors.push(`Post[${i}]: ${result.error.issues.map((e) => e.message).join(", ")}`);
    }
  }

  if (errors.length > 0) {
    console.warn(`[importJson] ${errors.length} posts skipped due to validation errors:`);
    errors.forEach((e) => console.warn(`  ${e}`));
  }

  return posts;
}
