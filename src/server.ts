import express, { Request, Response } from "express";
import path from "path";
import fs from "fs";
import { exec } from "child_process";
import { loadCampaign, listCampaigns } from "./campaigns/loadCampaign";
import { validateCampaign } from "./campaigns/validateCampaign";
import { extractSignalsFromPosts } from "./signals/extractSignals";
import { draftDm } from "./messaging/draftDm";
import { draftComment } from "./messaging/draftComment";
import { writeDailyReview } from "./outputs/writeDailyReview";
import { generateSearchQueries } from "./search/generateSearchQueries";
import {
  loadSignals,
  saveSignals,
  mergeAndSaveSignals,
  loadPosts,
  savePosts,
  getOutputDir,
  randomId,
} from "./outputs/writeJson";
import { PostSchema } from "./schemas/post";
import { PersonSignal } from "./schemas/personSignal";

const CAMPAIGNS_DIR = path.resolve(__dirname, "../campaigns");
const app = express();
app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "../public")));

// ── Campaigns ──────────────────────────────────────────────────────────────

app.get("/api/campaigns", (_req: Request, res: Response) => {
  const ids = listCampaigns();
  const campaigns = ids.map((id) => {
    try {
      const c = loadCampaign(id);
      const signals = loadSignals(c.id);
      const pending = signals.filter((s) => s.status === "pending").length;
      const hot = signals.filter((s) => s.status === "pending" && s.scores.total >= 7).length;
      return { id: c.id, name: c.name, description: c.description, total: signals.length, pending, hot };
    } catch {
      return { id, name: id, description: "", total: 0, pending: 0, hot: 0 };
    }
  });
  res.json(campaigns);
});

app.get("/api/campaign/:id", (req: Request, res: Response) => {
  try {
    const c = loadCampaign(req.params.id);
    res.json(c);
  } catch (e: unknown) {
    res.status(404).json({ error: (e as Error).message });
  }
});

app.put("/api/campaign/:id", (req: Request, res: Response) => {
  try {
    const campaign = validateCampaign({ ...req.body, updatedAt: new Date().toISOString() });
    const file = path.join(CAMPAIGNS_DIR, `${campaign.id}.json`);
    // If id changed, find original file
    if (!fs.existsSync(file)) {
      // Try by internal id search
      for (const f of fs.readdirSync(CAMPAIGNS_DIR)) {
        const raw = JSON.parse(fs.readFileSync(path.join(CAMPAIGNS_DIR, f), "utf-8"));
        if (raw.id === req.params.id) {
          fs.writeFileSync(path.join(CAMPAIGNS_DIR, f), JSON.stringify(campaign, null, 2));
          return res.json({ ok: true });
        }
      }
    }
    fs.writeFileSync(file, JSON.stringify(campaign, null, 2));
    res.json({ ok: true });
  } catch (e: unknown) {
    res.status(400).json({ error: (e as Error).message });
  }
});

// ── Signals ────────────────────────────────────────────────────────────────

app.get("/api/signals/:campaignId", (req: Request, res: Response) => {
  const signals = loadSignals(req.params.campaignId);
  res.json(signals);
});

app.put("/api/signals/:campaignId/:signalId", (req: Request, res: Response) => {
  const signals = loadSignals(req.params.campaignId);
  const idx = signals.findIndex((s) => s.id === req.params.signalId);
  if (idx === -1) return res.status(404).json({ error: "Signal not found" });
  signals[idx] = { ...signals[idx], ...req.body, updatedAt: new Date().toISOString() };
  saveSignals(req.params.campaignId, signals);
  res.json(signals[idx]);
});

// Bulk status update
app.post("/api/signals/:campaignId/bulk-status", (req: Request, res: Response) => {
  const { ids, status } = req.body as { ids: string[]; status: string };
  const signals = loadSignals(req.params.campaignId);
  const now = new Date().toISOString();
  for (const sig of signals) {
    if (ids.includes(sig.id)) {
      (sig as PersonSignal).status = status as PersonSignal["status"];
      sig.updatedAt = now;
    }
  }
  saveSignals(req.params.campaignId, signals);
  res.json({ ok: true, updated: ids.length });
});

// ── Import ─────────────────────────────────────────────────────────────────

app.post("/api/import", (req: Request, res: Response) => {
  try {
    const { campaignId, post: rawPost } = req.body as { campaignId: string; post: unknown };
    const campaign = loadCampaign(campaignId);

    const postData = {
      ...(rawPost as object),
      id: randomId(),
      source: "manual" as const,
      campaignId,
      importedAt: new Date().toISOString(),
    };

    const result = PostSchema.safeParse(postData);
    if (!result.success) {
      return res.status(400).json({ error: result.error.issues.map((i) => i.message).join(", ") });
    }

    const post = result.data;
    savePosts(campaignId, [post]);

    const signals = extractSignalsFromPosts([post], campaign);
    const now = new Date().toISOString();
    for (const sig of signals) {
      if (!sig.drafts) {
        sig.drafts = { dm: draftDm(sig, campaign), comment: draftComment(sig, campaign), draftedAt: now };
      }
    }

    const merged = mergeAndSaveSignals(campaignId, signals);
    const newSignals = merged.filter((s) => signals.some((ns) => ns.id === s.id));

    res.json({ ok: true, postId: post.id, signalsExtracted: signals.length, signals: newSignals });
  } catch (e: unknown) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// ── Review ─────────────────────────────────────────────────────────────────

app.post("/api/review/:campaignId", (req: Request, res: Response) => {
  try {
    const campaign = loadCampaign(req.params.campaignId);
    const signals = loadSignals(req.params.campaignId);
    const file = writeDailyReview(signals, campaign);
    res.json({ ok: true, file });
  } catch (e: unknown) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.get("/api/reviews/:campaignId", (req: Request, res: Response) => {
  const dir = path.join(getOutputDir(req.params.campaignId), "reviews");
  if (!fs.existsSync(dir)) return res.json([]);
  const files = fs.readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      const data = JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8"));
      return { date: data.date, hot: data.hot?.length || 0, warm: data.warm?.length || 0, cold: data.cold?.length || 0 };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  res.json(files);
});

// ── Queries ────────────────────────────────────────────────────────────────

app.get("/api/queries/:campaignId", (req: Request, res: Response) => {
  try {
    const campaign = loadCampaign(req.params.campaignId);
    const queries = generateSearchQueries(campaign);
    res.json(queries);
  } catch (e: unknown) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// ── Stats ──────────────────────────────────────────────────────────────────

app.get("/api/stats/:campaignId", (req: Request, res: Response) => {
  const signals = loadSignals(req.params.campaignId);
  const stats = {
    total: signals.length,
    pending: signals.filter((s) => s.status === "pending").length,
    approved: signals.filter((s) => s.status === "approved").length,
    sent: signals.filter((s) => s.status === "sent").length,
    rejected: signals.filter((s) => s.status === "rejected").length,
    hot: signals.filter((s) => s.status === "pending" && s.scores.total >= 7).length,
    warm: signals.filter((s) => s.status === "pending" && s.scores.total >= 4 && s.scores.total < 7).length,
    byType: {
      poster: signals.filter((s) => s.signalType === "poster").length,
      commenter: signals.filter((s) => s.signalType === "commenter").length,
      liker: signals.filter((s) => s.signalType === "liker").length,
    },
  };
  res.json(stats);
});

// ── Start ──────────────────────────────────────────────────────────────────

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`\n  Signal Scout UI → http://localhost:${PORT}\n`);
  exec(`open http://localhost:${PORT}`);
});
