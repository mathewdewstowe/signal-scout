#!/usr/bin/env ts-node
import { Command } from "commander";
import { loadCampaign, listCampaigns } from "./campaigns/loadCampaign";
import { importJsonPosts } from "./import/importJson";
import { importCsvSignals } from "./import/importCsv";
import { extractSignalsFromPosts } from "./signals/extractSignals";
import { generateSearchQueries, formatQueriesForReview } from "./search/generateSearchQueries";
import { draftDm } from "./messaging/draftDm";
import { draftComment } from "./messaging/draftComment";
import { writeDailyReview } from "./outputs/writeDailyReview";
import {
  mergeAndSaveSignals,
  loadSignals,
  savePosts,
  loadPosts,
} from "./outputs/writeJson";

const program = new Command();

program
  .name("signal-scout")
  .description("Lead-signal discovery agent")
  .version("0.1.0");

// ── list-campaigns ────────────────────────────────────────────────────────────
program
  .command("campaigns")
  .description("List available campaigns")
  .action(() => {
    const campaigns = listCampaigns();
    if (campaigns.length === 0) {
      console.log("No campaigns found in ./campaigns/");
    } else {
      console.log("Available campaigns:");
      campaigns.forEach((c) => console.log(`  - ${c}`));
    }
  });

// ── import ────────────────────────────────────────────────────────────────────
program
  .command("import")
  .description("Import posts/signals from JSON or CSV")
  .requiredOption("-c, --campaign <id>", "Campaign ID")
  .requiredOption("-f, --file <path>", "File to import")
  .option("--format <format>", "Format: json | csv (auto-detected if omitted)")
  .action((opts) => {
    const campaign = loadCampaign(opts.campaign);
    const format = opts.format || (opts.file.endsWith(".csv") ? "csv" : "json");

    let posts;
    if (format === "csv") {
      posts = importCsvSignals(opts.file, campaign.id);
    } else {
      posts = importJsonPosts(opts.file, campaign.id);
    }

    savePosts(campaign.id, posts);
    console.log(`Imported ${posts.length} posts for campaign: ${campaign.name}`);

    const signals = extractSignalsFromPosts(posts, campaign);
    const merged = mergeAndSaveSignals(campaign.id, signals);
    console.log(`Extracted ${signals.length} signals (${merged.length} total stored)`);
  });

// ── queries ───────────────────────────────────────────────────────────────────
program
  .command("queries")
  .description("Generate search queries for a campaign")
  .requiredOption("-c, --campaign <id>", "Campaign ID")
  .action((opts) => {
    const campaign = loadCampaign(opts.campaign);
    const queries = generateSearchQueries(campaign);
    console.log(`\nSearch queries for: ${campaign.name}\n`);
    console.log(formatQueriesForReview(queries));
  });

// ── score ─────────────────────────────────────────────────────────────────────
program
  .command("score")
  .description("Re-score all pending signals for a campaign")
  .requiredOption("-c, --campaign <id>", "Campaign ID")
  .action((opts) => {
    const campaign = loadCampaign(opts.campaign);
    const posts = loadPosts(campaign.id);
    const signals = extractSignalsFromPosts(posts, campaign);
    const merged = mergeAndSaveSignals(campaign.id, signals);

    const pending = merged.filter((s) => s.status === "pending");
    const hot = pending.filter((s) => s.scores.total >= 7).length;
    const warm = pending.filter((s) => s.scores.total >= 4 && s.scores.total < 7).length;
    console.log(`Campaign: ${campaign.name}`);
    console.log(`Total signals: ${merged.length} | Pending: ${pending.length} | Hot: ${hot} | Warm: ${warm}`);
  });

// ── draft ─────────────────────────────────────────────────────────────────────
program
  .command("draft")
  .description("Generate DM and comment drafts for pending signals")
  .requiredOption("-c, --campaign <id>", "Campaign ID")
  .option("--min-score <n>", "Minimum score to draft for", "5")
  .action((opts) => {
    const campaign = loadCampaign(opts.campaign);
    const minScore = parseFloat(opts.minScore);
    const signals = loadSignals(campaign.id);

    const now = new Date().toISOString();
    let drafted = 0;
    for (const sig of signals) {
      if (sig.status !== "pending") continue;
      if (sig.scores.total < minScore) continue;
      if (sig.drafts) continue;

      sig.drafts = {
        dm: draftDm(sig, campaign),
        comment: draftComment(sig, campaign),
        draftedAt: now,
      };
      sig.updatedAt = now;
      drafted++;
    }

    mergeAndSaveSignals(campaign.id, signals);
    console.log(`Drafted messages for ${drafted} signals (min score: ${minScore})`);
  });

// ── review ────────────────────────────────────────────────────────────────────
program
  .command("review")
  .description("Write the daily review file")
  .requiredOption("-c, --campaign <id>", "Campaign ID")
  .action((opts) => {
    const campaign = loadCampaign(opts.campaign);
    const signals = loadSignals(campaign.id);
    const reviewFile = writeDailyReview(signals, campaign);
    console.log(`Daily review written to: ${reviewFile}`);
  });

// ── status ────────────────────────────────────────────────────────────────────
program
  .command("status")
  .description("Update a signal's status")
  .requiredOption("-c, --campaign <id>", "Campaign ID")
  .requiredOption("-i, --id <signalId>", "Signal ID")
  .requiredOption("-s, --status <status>", "New status: approved | sent | rejected | skipped")
  .action((opts) => {
    const campaign = loadCampaign(opts.campaign);
    const signals = loadSignals(campaign.id);
    const sig = signals.find((s) => s.id === opts.id);
    if (!sig) {
      console.error(`Signal not found: ${opts.id}`);
      process.exit(1);
    }
    sig.status = opts.status;
    sig.updatedAt = new Date().toISOString();
    mergeAndSaveSignals(campaign.id, signals);
    console.log(`Updated ${sig.name} -> ${sig.status}`);
  });

// ── run (full pipeline) ───────────────────────────────────────────────────────
program
  .command("run")
  .description("Full pipeline: import -> score -> draft -> review")
  .requiredOption("-c, --campaign <id>", "Campaign ID")
  .requiredOption("-f, --file <path>", "Import file")
  .option("--min-score <n>", "Min score for drafts", "5")
  .action(async (opts) => {
    const campaign = loadCampaign(opts.campaign);
    const format = opts.file.endsWith(".csv") ? "csv" : "json";
    const minScore = parseFloat(opts.minScore);

    console.log(`\nSignal Scout — running pipeline for: ${campaign.name}\n`);

    // Import
    const posts =
      format === "csv"
        ? importCsvSignals(opts.file, campaign.id)
        : importJsonPosts(opts.file, campaign.id);
    savePosts(campaign.id, posts);
    console.log(`[1/4] Imported ${posts.length} posts`);

    // Score
    const signals = extractSignalsFromPosts(posts, campaign);
    const merged = mergeAndSaveSignals(campaign.id, signals);
    console.log(`[2/4] Extracted ${signals.length} signals (${merged.length} total)`);

    // Draft
    const now = new Date().toISOString();
    let drafted = 0;
    for (const sig of merged) {
      if (sig.status !== "pending" || sig.drafts || sig.scores.total < minScore) continue;
      sig.drafts = {
        dm: draftDm(sig, campaign),
        comment: draftComment(sig, campaign),
        draftedAt: now,
      };
      sig.updatedAt = now;
      drafted++;
    }
    mergeAndSaveSignals(campaign.id, merged);
    console.log(`[3/4] Drafted messages for ${drafted} signals`);

    // Review
    const reviewFile = writeDailyReview(merged, campaign);
    console.log(`[4/4] Review written to: ${reviewFile}`);
    console.log(`\nDone.`);
  });

program.parse(process.argv);
