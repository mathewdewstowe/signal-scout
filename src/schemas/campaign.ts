import { z } from "zod";

export const PersonaSchema = z.object({
  titles: z.array(z.string()),
  seniority: z.array(z.enum(["C-suite", "VP", "Director", "Head of", "Manager", "IC", "Founder"])),
  industries: z.array(z.string()).optional(),
  mustHaveKeywords: z.array(z.string()).optional(),
});

export const CompanyCriteriaSchema = z.object({
  minHeadcount: z.number().optional(),
  maxHeadcount: z.number().optional(),
  fundingStages: z.array(z.string()).optional(),
  industries: z.array(z.string()).optional(),
  excludeIndustries: z.array(z.string()).optional(),
  mustHaveKeywords: z.array(z.string()).optional(),
});

export const PainSignalSchema = z.object({
  phrase: z.string(),
  weight: z.number().min(0).max(1).default(1.0),
  category: z.string(),
});

export const SearchSeedSchema = z.object({
  topic: z.string(),
  keywords: z.array(z.string()),
  booleanQuery: z.string().optional(),
});

export const MessagingGuidelinesSchema = z.object({
  tone: z.string(),
  neverUse: z.array(z.string()).default([]),
  alwaysPersonalise: z.array(z.string()).default([]),
  maxDmLength: z.number().default(300),
  maxCommentLength: z.number().default(150),
  senderName: z.string(),
  senderTitle: z.string(),
  callToAction: z.string(),
});

export const CampaignSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  offer: z.string(),
  targetPersonas: z.array(PersonaSchema),
  targetCompanies: CompanyCriteriaSchema,
  painSignals: z.array(PainSignalSchema),
  searchSeeds: z.array(SearchSeedSchema),
  messagingGuidelines: MessagingGuidelinesSchema,
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
});

export type Campaign = z.infer<typeof CampaignSchema>;
export type Persona = z.infer<typeof PersonaSchema>;
export type CompanyCriteria = z.infer<typeof CompanyCriteriaSchema>;
export type PainSignal = z.infer<typeof PainSignalSchema>;
export type MessagingGuidelines = z.infer<typeof MessagingGuidelinesSchema>;
