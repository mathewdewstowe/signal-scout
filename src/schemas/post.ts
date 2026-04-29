import { z } from "zod";

export const PersonRefSchema = z.object({
  name: z.string(),
  linkedinUrl: z.string().optional(),
  linkedinUrn: z.string().optional(),
  title: z.string().optional(),
  company: z.string().optional(),
  connectionDegree: z.enum(["1st", "2nd", "3rd", "unknown"]).default("unknown"),
});

export type Comment = {
  id: string;
  author: z.infer<typeof PersonRefSchema>;
  text: string;
  postedAt?: string;
  likeCount: number;
  replies: Comment[];
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const CommentSchema: z.ZodType<Comment, z.ZodTypeDef, any> = z.object({
  id: z.string(),
  author: PersonRefSchema,
  text: z.string(),
  postedAt: z.string().optional(),
  likeCount: z.number().default(0),
  replies: z.lazy(() => z.array(CommentSchema)).default([]),
});

export const PostSchema = z.object({
  id: z.string(),
  url: z.string().optional(),
  author: PersonRefSchema,
  content: z.string(),
  postedAt: z.string().optional(),
  likeCount: z.number().default(0),
  commentCount: z.number().default(0),
  repostCount: z.number().default(0),
  comments: z.array(CommentSchema).default([]),
  likers: z.array(PersonRefSchema).default([]),
  source: z.enum(["manual", "json-import", "csv-import", "browser"]).default("manual"),
  campaignId: z.string().optional(),
  importedAt: z.string().datetime().optional(),
});

export type PersonRef = z.infer<typeof PersonRefSchema>;
export type Post = z.infer<typeof PostSchema>;
