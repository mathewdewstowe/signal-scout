import { CampaignSchema, Campaign } from "../schemas/campaign";

export function validateCampaign(raw: unknown): Campaign {
  const result = CampaignSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid campaign config:\n${issues}`);
  }
  return result.data;
}
