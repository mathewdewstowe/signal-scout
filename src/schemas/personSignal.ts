import { z } from "zod";

export const SignalTypeSchema = z.enum(["liker", "commenter", "poster", "sharer", "manual"]);

export const ScoresSchema = z.object({
  personaFit: z.number().min(0).max(10),
  companyFit: z.number().min(0).max(10),
  painSignal: z.number().min(0).max(10),
  recency: z.number().min(0).max(10),
  engagementQuality: z.number().min(0).max(10),
  total: z.number().min(0).max(10),
});

export const MatchedSignalSchema = z.object({
  phrase: z.string(),
  category: z.string(),
  weight: z.number(),
  foundIn: z.enum(["post", "comment", "title", "company"]),
});

export const DraftMessagesSchema = z.object({
  comment: z.string().optional(),
  dm: z.string().optional(),
  connectionNote: z.string().optional(),
  draftedAt: z.string().datetime(),
});

export const PersonSignalSchema = z.object({
  id: z.string(),
  campaignId: z.string(),
  name: z.string(),
  linkedinUrl: z.string().optional(),
  linkedinUrn: z.string().optional(),
  title: z.string().optional(),
  company: z.string().optional(),
  connectionDegree: z.enum(["1st", "2nd", "3rd", "unknown"]).default("unknown"),
  signalType: SignalTypeSchema,
  sourcePostId: z.string().optional(),
  signalText: z.string().optional(),
  matchedSignals: z.array(MatchedSignalSchema).default([]),
  scores: ScoresSchema,
  drafts: DraftMessagesSchema.optional(),
  status: z.enum(["pending", "approved", "sent", "rejected", "skipped"]).default("pending"),
  reviewNotes: z.string().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type SignalType = z.infer<typeof SignalTypeSchema>;
export type Scores = z.infer<typeof ScoresSchema>;
export type MatchedSignal = z.infer<typeof MatchedSignalSchema>;
export type DraftMessages = z.infer<typeof DraftMessagesSchema>;
export type PersonSignal = z.infer<typeof PersonSignalSchema>;
