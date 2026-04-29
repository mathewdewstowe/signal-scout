import fs from "fs";
import path from "path";
import { Campaign } from "../schemas/campaign";
import { validateCampaign } from "./validateCampaign";

const CAMPAIGNS_DIR = path.resolve(__dirname, "../../campaigns");

export function loadCampaign(idOrFile: string): Campaign {
  // Direct file path
  if (fs.existsSync(idOrFile)) {
    return validateCampaign(JSON.parse(fs.readFileSync(idOrFile, "utf-8")));
  }

  // Exact filename match
  const exact = path.join(CAMPAIGNS_DIR, `${idOrFile}.json`);
  if (fs.existsSync(exact)) {
    return validateCampaign(JSON.parse(fs.readFileSync(exact, "utf-8")));
  }

  // Search by internal campaign id
  if (fs.existsSync(CAMPAIGNS_DIR)) {
    for (const file of fs.readdirSync(CAMPAIGNS_DIR).filter((f) => f.endsWith(".json"))) {
      const raw = JSON.parse(fs.readFileSync(path.join(CAMPAIGNS_DIR, file), "utf-8"));
      if (raw.id === idOrFile) return validateCampaign(raw);
    }
  }

  throw new Error(`Campaign not found: ${idOrFile}`);
}

export function listCampaigns(): string[] {
  if (!fs.existsSync(CAMPAIGNS_DIR)) return [];
  return fs
    .readdirSync(CAMPAIGNS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(".json", ""));
}
