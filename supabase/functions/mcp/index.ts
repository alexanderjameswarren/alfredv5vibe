// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPTransport } from "@hono/mcp";
import { Hono } from "hono";
import { z } from "zod";

import { clampLimit, defineTool, envelope, readTable } from "../_shared/platform.ts";
import { normaliseTags } from "../_shared/tags.ts";
import { splitCaptureName } from "../_shared/captureName.ts";
import {
  createSamSongTool,
  appendSamMeasuresTool,
} from "../_shared/tools/sam-authoring.ts";
import {
  recordDjPlaysTool,
  createPlatformRunTool,
  getPlatformRunsTool,
  updatePlatformRunTool,
  createPlatformScheduleTool,
  getPlatformSchedulesTool,
  dryRunDjPlaysTool,
  VALID_RUN_STATUS,
} from "../_shared/tools/dj-courier.ts";
import {
  recordDjPlaylistTool,
  recordDjPlaylistBulkTool,
  dryRunDjPlaylistTool,
  classifyRead,
  createDjConcertTool,
} from "../_shared/tools/dj-playlists.ts";
import { getDjPlaysTool, getDjManagedPlaylistsTool } from "../_shared/tools/dj-reads.ts";
import { getSamSongScoresTool } from "../_shared/tools/sam-song-scores.ts";
import {
  SAM_DATA_RULES,
  getSamPracticePlanTool,
  getSamPracticePlansTool,
  getSamPlanProgressTool,
  getSamGoalsTool,
  createSamPracticePlanTool,
  updateSamPlanReviewNoteTool,
  updateSamSongGoalTool,
  createSamGoalTool,
  updateSamGoalTool,
} from "../_shared/tools/sam-plans.ts";
import { createSamSnippetTool } from "../_shared/tools/sam-snippets.ts";
import { SAM_SCORING_RULES } from "../_shared/samScoringRules.ts";
import { getSamMeasureStatsTool } from "../_shared/tools/sam-measure-stats.ts";
import {
  getDjConcertsTool,
  updateDjConcertTool,
  recordDjFeedbackTool,
} from "../_shared/tools/dj-concerts.ts";
import { getDjArtistsTool, upsertDjArtistTool, recordDjArtistTagTool, getDjArtistTagsTool } from "../_shared/tools/dj-artists.ts";
import {
  JOB_VOCAB,
  VALID_JOB_EFFORT,
  VALID_JOB_FIT,
  VALID_JOB_STATUS,
  getJobApplicationsTool,
  createJobApplicationTool,
  updateJobApplicationTool,
  getJobApplicationSourcesTool,
} from "../_shared/tools/job-applications.ts";
import { recordDjAlbumTool, getDjAlbumsTool } from "../_shared/tools/dj-albums.ts";
import {
  CLIP_VOCAB,
  getRecentClipsTool,
  getClipSlicesTool,
  archiveInboxItemTool,
} from "../_shared/tools/clipboard.ts";
import {
  createReminderTool,
  getRemindersTool,
  updateReminderTool,
} from "../_shared/tools/reminders.ts";
import { createArnoldPlanTool, getArnoldPlanTool, getArnoldProgressTool } from "../_shared/tools/arnold.ts";
import { getJobHealthTool } from "../_shared/tools/job-health.ts";
import {
  createHomerBookTool,
  createHomerNeverTool,
  createHomerPlanTool,
  createHomerQueueItemsTool,
  createHomerReadTool,
  updateHomerDeviceTool,
  updateHomerGenreTool,
  updateHomerQueueItemTool,
  updateHomerReadTool,
  updateHomerSeriesTool,
  updateHomerTasteProfileTool,
  updateHomerVerdictTool,
  getHomerBooksTool,
  getHomerDevicesTool,
  getHomerGenresTool,
  getHomerPlanTool,
  getHomerQueueTool,
  getHomerQuietSeriesTool,
  getHomerReadersTool,
  getHomerReadsTool,
  getHomerSeriesTool,
  getHomerTasteProfilesTool,
  searchHomerBooksTool,
} from "../_shared/tools/homer.ts";
import {
  getClaimStateTool, getSqlReadTool, getSwitchboardRunTool, getSwitchboardSfResultTool, issueSwitchboardLinkTool,
  queueSwitchboardGitTool, queueSwitchboardSbSetupTool, queueSwitchboardSfCheckTool, queueSwitchboardSfDataopTool,
  queueSwitchboardSfDataqueryTool, queueSwitchboardSfDatawriteTool, queueSwitchboardSfReadTool,
} from "../_shared/tools/switchboard.ts";
import {
  correctSwitchboardRunRequestTool, issueSwitchboardRunLinkTool, queueSwitchboardRunRequestTool, recordSwitchboardCodeReviewTool,
} from "../_shared/tools/switchboard-runs.ts";
import {
  getClaudeNotificationSettingsTool,
  getClaudeNotificationsTool,
  logClaudeNotificationTool,
  updateClaudeNotificationSettingsTool,
} from "../_shared/tools/claude-notifications.ts";
import { sendAlfredPushTool } from "../_shared/tools/alfred-push.ts";
import {
  SEVERITIES,
  STATES,
  deliverSignalsTool,
  getDispatchPlanTool,
  getSignalsTool,
  raiseSignalTool,
  resolveSignalTool,
  updateSignalTool,
} from "../_shared/tools/signals.ts";
import { getAppsTool, checkSourceApp } from "../_shared/tools/apps.ts";
import { checkSuggestedGroupId, suggestedGroupError, withSuggestedGroups } from "../_shared/tools/inbox-groups.ts";
import { getGroupsTool } from "../_shared/tools/groups.ts";
import {
  ACTIVITY_KINDS,
  ACTIVITY_SOURCES,
  ACTIVITY_TARGETS,
  LOG_SOURCES,
  getActivityTool,
  logActivityTool,
} from "../_shared/tools/overwatch-activity.ts";
import {
  ESTIMATE_KINDS,
  GROUP_STATUSES,
  HURDLE_KINDS,
  LINK_KINDS,
  WAITING_KINDS,
  createProjectLinkTool,
  getProjectEstimatesTool,
  getProjectLinksTool,
  getProjectPlansTool,
  recordProjectEstimateTool,
  updateProjectPlanTool,
} from "../_shared/tools/overwatch-projects.ts";
import {
  FRICTION_PROCESSES,
  FRICTION_STATUSES,
  NOTE_PERIODS,
  RELEASE_SOURCES,
  WATCH_KINDS,
  addDeliveryOverrideTool,
  createOverwatchNoteTool,
  createOverwatchPlanTool,
  createOverwatchWatchTool,
  endDeliveryOverrideTool,
  getClaimBlocksTool,
  getDeliveryRulesTool,
  getFrictionTool,
  getOverwatchNotesTool,
  getOverwatchPlanTool,
  getOverwatchWatchTool,
  logFrictionTool,
  recordSeenReleasesTool,
  updateAppProfileTool,
  updateFrictionTool,
  updateOverwatchChecksTool,
  updateOverwatchWatchTool,
} from "../_shared/tools/overwatch-plan.ts";
import { getOverwatchNightlyCountsTool } from "../_shared/tools/overwatch-nightly.ts";
import {
  INVENTORY_KINDS,
  OPEN_WORK_KINDS,
  OPEN_WORK_WHERE,
  getFinishSummariesTool,
  getOpenWorkTool,
  getPlatformInventoryTool,
  markFinishSummariesReviewedTool,
} from "../_shared/tools/overwatch-inventory.ts";
import {
  SLICE_STATUSES,
  createPortfolioPlanTool,
  getPortfolioPlanTool,
  getPortfoliosTool,
  updatePortfolioSliceTool,
  upsertPortfolioTool,
} from "../_shared/tools/overwatch-portfolio.ts";
import {
  getRecordsTool,
  LIVE_STATUSES,
  readItems,
  standardAttach,
  withCollectionMembers,
} from "../_shared/tools/records.ts";
import { truncationNote } from "../_shared/platform-read.ts";
import {
  getWbAccountsTool,
  getWbBalanceHistoryTool,
  getWbNetWorthTool,
  getWbTransactionsTool,
  getWbHoldingsTool,
  updateWbAccountTool,
  createWbManualAccountTool,
  recordWbBalanceTool,
} from "../_shared/tools/warren-buffet.ts";
import {
  getWbReviewQueueTool,
  getWbTagsTool,
  createWbTagTool,
  updateWbTagTool,
  getWbMerchantsTool,
  upsertWbMerchantTool,
  getWbRulesTool,
  createWbRuleTool,
  updateWbRuleTool,
  getWbRulePreviewTool,
  createWbRuleFromTransactionTool,
  tagWbTransactionsTool,
  setWbTransactionKindTool,
  splitWbTransactionTool,
  markWbReviewedTool,
  reprocessWbTransactionsTool,
  getWbSpendingTool,
  getWbCashFlowTool,
  getWbSubscriptionsTool,
  upsertWbSubscriptionTool,
  recordWbSubscriptionPriceTool,
  setWbTransactionSubscriptionTool,
  getWbRuleHealthTool,
  acknowledgeWbRuleHealthTool,
  bulkCreateWbTaxonomyTool,
} from "../_shared/tools/warren-buffet-p2.ts";
import {
  createWbPlannedMatchTool,
  getWbCashProjectionTool,
  getWbFreeCashTool,
  getWbMissedDatesTool,
  getWbPlannedItemsTool,
  getWbPlannedMatchesTool,
  getWbProjectSummaryTool,
  getWbProjectsTool,
  getWbSettingsTool,
  getWbTrueCostTool,
  markWbMissedDatesNotNeededTool,
  setWbTransactionProjectTool,
  unconfirmWbPlannedMatchTool,
  getWbActionItemsTool,
  getWbOrderItemsTool,
  updateWbPlannedMatchTool,
  updateWbSettingsTool,
  upsertWbPlannedItemTool,
  upsertWbProjectTool,
} from "../_shared/tools/warren-buffet-p3.ts";
import { recordWbSubscriptionReviewTool, setWbOrderItemTagsTool, splitWbOrderChargesTool } from "../_shared/tools/warren-buffet-p4.ts";
import {
  getDriveMixSongsTool,
  createDriveMixSongsTool,
  updateDriveMixSongsTool,
  updateDriveMixArtistTool,
  getDriveMixPickTool,
  getDriveMixSimulationTool,
  createDriveMixServingTool,
  createDriveMixSweepTool,
  updateDriveMixThumbsTool,
} from "../_shared/tools/dj-drive-mix.ts";
import {
  getKenQuizBatchTool,
  recordKenAttemptsTool,
  createKenAreaTool,
  updateKenAreaTool,
  createKenItemTool,
  getKenAreasTool,
  getKenItemsTool,
  getKenLyricFragmentsTool,
  getKenMisconceptionsTool,
  createKenMisconceptionTool,
  updateKenMisconceptionTool,
  proposeKenFactUpdateTool,
} from "../_shared/tools/ken.ts";
import {
  getExecutionHistory,
  getTags,
  updateInboxItem,
  getDatabaseSchema,
  applySamPassFilters,
  applySamSessionFilters,
  applySamSnippetFilters,
  applySamSongFilters,
  decorateSamSongs,
  nameSamRows,
  getSamSongMeasures,
  getSamLyricWorkspace,
  placeSamLyrics,
  updateSamSongMeasures,
  loadSamLyrics,
} from "../_shared/alfred-tools/tool-handlers.ts";

// ---------------------------------------------------------------------------
// Platform-layer migrated tools (Block 2 — get_contexts + create_inbox_item)
//
// External payload contract per docs/technical-spec-platform-layer.md § Tool
// house style: `envelope` is INTERNAL between handler and defineTool; the
// model sees `envelope.data` directly (bare array / object). meta stays
// internal except for `truncated`, which the wrapper surfaces as an extra
// NOTE block above the data because the model can't infer it.
// ---------------------------------------------------------------------------

const getContextsTool = defineTool({
  name: "get_contexts",
  tier: 1,
  tables: { reads: ["contexts"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    const shared = args.shared as boolean | undefined;
    // Shared read (MCP read access S8). Defaults kept from before: up to 50
    // contexts, archived ones included, pinned first then by name.
    return await readTable(ctx, {
      tool: "get_contexts",
      table: "contexts",
      args: { ...args, limit: args.limit ?? 50, archived: args.archived ?? "include" },
      filter: (q) => (shared !== undefined ? q.eq("shared", shared) : q),
      order: [{ column: "pinned", ascending: false }, { column: "name", ascending: true }],
    });
  },
});

const checkPlatformConformanceTool = defineTool({
  name: "check_platform_conformance",
  tables: { reads: ["platform.conformance", "platform.conformance_failures", "platform.anon_exposure"], writes: [] },
  // Read tool — no gate. Calls the public SECURITY DEFINER wrapper for
  // platform.check_conformance() (the `platform` schema itself isn't
  // reachable via PostgREST). Return shape is whatever the SQL function
  // yields; we pass it through unchanged so the model sees the same text
  // a psql user would see.
  tier: 1,
  handler: async (_args: Record<string, unknown>, ctx) => {
    const { data, error } = await ctx.db.rpc("platform_check_conformance");
    if (error) throw new Error(`check_platform_conformance: ${error.message}`);
    return data;
  },
});

const getPlatformContractTool = defineTool({
  name: "get_platform_contract",
  tables: {
    reads: ["platform.registry", "platform.conformance", "platform.conformance_failures", "platform.anon_exposure"],
    writes: [],
  },
  // Read tool — no gate. Public wrapper for the full contract snapshot:
  // rules for new tables and tools, registry of platform-managed tables,
  // and a live conformance report. Read this first when designing.
  tier: 1,
  handler: async (_args: Record<string, unknown>, ctx) => {
    const { data, error } = await ctx.db.rpc("get_platform_contract");
    if (error) throw new Error(`get_platform_contract: ${error.message}`);
    return data;
  },
});

// A suggested name is a first line or sentence, never a paragraph. What the split
// leaves over goes to the description only when that is empty (Restructure P0 fix 2).
function splitSuggestedName(
  text: string | null,
  description: string | null,
): { text: string | null; description: string | null } {
  if (text === null) return { text, description };
  const { name, rest } = splitCaptureName(text);
  return { text: name || text, description: description || rest || null };
}

// inbox.suggested_status has a check constraint (088); this turns a bad value
// into an error the model can read. Undefined passes through as "not given".
const SUGGESTED_STATUSES = ["someday", "active"];
function checkSuggestedStatus(tool: string, value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string" || !SUGGESTED_STATUSES.includes(value)) {
    throw new Error(
      `${tool}: suggested_status must be "someday" or "active". Got ${JSON.stringify(value)}.`,
    );
  }
  return value;
}

const createInboxItemTool = defineTool({
  name: "create_inbox_item",
  tables: { reads: ["apps", "item_groups", "group_types"], writes: ["inbox"] },
  // Tier 1: the inbox IS the human-approval gateway. This write appends to
  // a staging table that affects nothing until triaged in the Alfred UI.
  // Gating it would mean confirming a capture in order to queue it for
  // confirmation.
  tier: 1,
  handler: async (args: Record<string, unknown>, ctx) => {
    // Clipboard Step 20. `source_type` used to be hard-coded "mcp" and was
    // deliberately not in the input schema. It is now caller-provided, with
    // exactly two legal values, because a SCHEDULED TASK needs to be
    // distinguishable from a live conversation: the inbox list shows a different
    // icon, a different status and a different action for each.
    //
    // ⚠️ AN ALLOWLIST, NOT A PASS-THROUGH. `inbox.source_type` has no check
    // constraint and no enum, so an unrecognised value would be stored happily
    // and then render as a pencil ("typed by hand") everywhere downstream. That
    // is the quiet kind of wrong. The caller here is a model, so a rejection it
    // can read beats a value nobody notices.
    const sourceType = args.source_type === undefined ? "mcp" : args.source_type;
    if (sourceType !== "mcp" && sourceType !== "task") {
      throw new Error(
        `create_inbox_item: source_type must be "mcp" (a capture from this ` +
          `conversation, the default) or "task" (a scheduled run). Got ` +
          `${JSON.stringify(args.source_type)}.`,
      );
    }
    const isTask = sourceType === "task";

    const rawMeta = args.source_metadata;
    const metaGiven =
      rawMeta !== undefined && rawMeta !== null && typeof rawMeta === "object" && !Array.isArray(rawMeta);
    const sourceMetadata = metaGiven ? (rawMeta as Record<string, unknown>) : {};

    if (isTask) {
      // A task row with no task name cannot answer "what ran", which is the only
      // reason the row says "task" rather than "Claude" — so it is required
      // rather than defaulted to something invented.
      const taskName = sourceMetadata.task_name;
      if (typeof taskName !== "string" || taskName.trim() === "") {
        throw new Error(
          `create_inbox_item: a "task" capture needs source_metadata.task_name — ` +
            `the name of the task that ran. Without it the inbox cannot say what produced this.`,
        );
      }
      // Checked rather than trusted: this is rendered as a date, and an
      // unparseable string would reach the UI as "Invalid Date".
      const runDate = sourceMetadata.run_date;
      if (runDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(runDate))) {
        throw new Error(
          `create_inbox_item: source_metadata.run_date must be YYYY-MM-DD. Got ` +
            `${JSON.stringify(runDate)}.`,
        );
      }
    }

    // The suggestion fields, resolved once, BEFORE ai_status is decided — because
    // the decision is now about whether any of them is actually present.
    const suggestedContextId = (args.suggested_context_id as string) || null;
    const suggestItem = (args.suggest_item as boolean) || false;
    // Names are split server-side whatever the model sends — see splitSuggestedName.
    const item = splitSuggestedName(
      (args.suggested_item_text as string) || null,
      (args.suggested_item_description as string) || null,
    );
    const suggestedItemText = item.text;
    const suggestedItemDescription = item.description;
    const suggestedItemElements = (args.suggested_item_elements as unknown[]) || null;
    const suggestedItemId = (args.suggested_item_id as string) || null;
    const suggestIntent = (args.suggest_intent as boolean) || false;
    const intent = splitSuggestedName(
      (args.suggested_intent_text as string) || null,
      (args.suggested_intent_description as string) || null,
    );
    const suggestedIntentText = intent.text;
    const suggestedIntentDescription = intent.description;
    const suggestedIntentRecurrence = (args.suggested_intent_recurrence as string) || null;
    const suggestEvent = (args.suggest_event as boolean) || false;
    const suggestedEventDate = (args.suggested_event_date as string) || null;
    // Normalised, not stored verbatim — this tool's caller is a model. These values
    // reach items.tags / intents.tags unchanged on triage if the user never opens the
    // tag box. See _shared/tags.ts.
    const suggestedTags = normaliseTags(args.suggested_tags);
    const suggestedCollectionId = (args.suggested_collection_id as string) || null;
    // Overwatch 8c: any open group of the user's; migration 184's guard has the last word.
    const suggestedGroupId = checkSuggestedGroupId("create_inbox_item", args.suggested_group_id) ?? null;
    const suggestedStatus = checkSuggestedStatus("create_inbox_item", args.suggested_status) ?? "someday";
    // Restructure P3: set only when the caller knows the app. Left null, the insert
    // trigger copies source_metadata.app when it names an app.
    const sourceApp = await checkSourceApp("create_inbox_item", args.source_app, ctx.db);

    /**
     * Did anything actually get suggested?
     *
     * ⚠️ `ai_status: "enriched"` IS A CLAIM, AND IT USED TO BE UNCONDITIONAL. Every
     * mcp capture said "enriched" whether or not the caller had proposed a single
     * thing — so a bare text capture with no context, no item, no intention and no
     * tags arrived looking researched. The inbox then offered Process on it, which
     * would have filed nothing, and the badge told Alex there was nothing left to
     * think about.
     *
     * `suggested_collection_id` counts, though Alex's list of five did not name it: a
     * row proposing a collection HAS been researched, and calling that one
     * `not_started` would be the same lie in the other direction.
     *
     * Tags count only when at least one SURVIVED normalisation — a caller that sent
     * nothing but punctuation has suggested nothing.
     */
    const hasSuggestion =
      suggestedContextId !== null ||
      suggestItem ||
      suggestedItemText !== null ||
      suggestedItemDescription !== null ||
      (suggestedItemElements !== null && suggestedItemElements.length > 0) ||
      suggestedItemId !== null ||
      suggestIntent ||
      suggestedIntentText !== null ||
      suggestedIntentDescription !== null ||
      suggestedIntentRecurrence !== null ||
      suggestEvent ||
      suggestedEventDate !== null ||
      suggestedTags.length > 0 ||
      suggestedCollectionId !== null ||
      suggestedGroupId !== null;

    const record = {
      id: crypto.randomUUID(),
      archived: false,
      triaged_at: null,
      captured_text: args.captured_text as string,
      // ctx.userId comes from a local JWT decode — unverified, but RLS is
      // the real gate. Same value the old handler round-tripped auth.getUser()
      // for; the DB also has DEFAULT auth.uid() on this column since 00b.
      user_id: ctx.userId,
      source_type: sourceType,
      source_metadata: sourceMetadata,
      source_app: sourceApp ?? null,
      // ⚠️ "enriched" MEANS SOMETHING WAS SUGGESTED. Two ways to fail that:
      //
      // A TASK has had no conversation at all — it captured something for a Claude
      // session to look at LATER — so it is never enriched however it was called.
      // The inbox shows that as "Needs a Claude session" and offers Copy instead of
      // Process, and both read this column.
      //
      // An MCP capture with NOTHING SUGGESTED is the second way, fixed in Step 20b.
      // This used to say "enriched" unconditionally, so a bare text capture arrived
      // looking researched: Process would have filed nothing, and the badge said
      // there was nothing left to think about. See `hasSuggestion` above.
      //
      // A THIRD way, Restructure P0 fix 4: an item or intention suggested with NO
      // context. Marked enriched, enrichment never revisited it, and it stayed
      // context-less. Left not_started so normal enrichment picks it up.
      ai_status:
        isTask || !hasSuggestion || ((suggestItem || suggestIntent) && suggestedContextId === null)
          ? "not_started"
          : "enriched",
      suggested_context_id: suggestedContextId,
      suggest_item: suggestItem,
      suggested_item_text: suggestedItemText,
      suggested_item_description: suggestedItemDescription,
      suggested_item_elements: suggestedItemElements,
      suggested_item_id: suggestedItemId,
      suggest_intent: suggestIntent,
      suggested_intent_text: suggestedIntentText,
      suggested_intent_description: suggestedIntentDescription,
      suggested_intent_recurrence: suggestedIntentRecurrence,
      suggest_event: suggestEvent,
      suggested_event_date: suggestedEventDate,
      suggested_tags: suggestedTags,
      suggested_collection_id: suggestedCollectionId,
      suggested_group_id: suggestedGroupId,
      suggested_status: suggestedStatus,
      ai_confidence: (args.ai_confidence as number) ?? null,
      ai_reasoning: (args.ai_reasoning as string) || null,
    };
    const { data, error } = await ctx.db
      .from("inbox")
      .insert(record)
      .select()
      .single();
    if (error) throw new Error(suggestedGroupError("create_inbox_item", error.message, suggestedGroupId));
    // defineTool wraps in envelope; MCP wrapper unwraps for the model.
    return (await withSuggestedGroups(ctx.db, [data]))[0];
  },
});

// ---------------------------------------------------------------------------
// Block 6 — remaining Alfred + SAM tools routed through defineTool.
// Reads are tier 1, writes are tier 2. Most handlers thin-delegate to the
// existing tool-handlers.ts implementations.
// get_items and get_inbox rewrite inline to add exposed `limit` + real
// truncation via a count query — the "N of M" NOTE relies on that count.
// ---------------------------------------------------------------------------

// get_items and search_items share readItems (_shared/tools/records.ts): public.platform_search_items (migration 163)
// under RLS for lists, readTable for ids, then the shared previews, includes, size cap and next-offset NOTE.
const getItemsTool = defineTool({
  name: "get_items",
  tier: 1,
  // platform_search_items reads items, notes, executions and intents; includes read the rest.
  tables: {
    reads: ["items", "notes", "executions", "intents", "item_group_members", "item_groups", "group_types", "collection_items", "item_collections"],
    writes: [],
  },
  handler: async (args: Record<string, unknown>, ctx) => {
    return await readItems(ctx, "get_items", args, {
      text: args.search_text as string | undefined,
      status: args.status as string[] | undefined,
      contextNames: false,
    });
  },
});

const searchItemsTool = defineTool({
  name: "search_items",
  tier: 1,
  tables: {
    reads: ["items", "notes", "executions", "intents", "contexts", "item_group_members", "item_groups", "group_types", "collection_items", "item_collections"],
    writes: [],
  },
  handler: async (args: Record<string, unknown>, ctx) => {
    const query = args.query;
    if (typeof query !== "string" || query.trim() === "") {
      throw new Error("search_items: query must be the words to search for.");
    }
    // Closed items are left out unless the caller asks for them by status.
    const status = args.status as string[] | undefined;
    return await readItems(ctx, "search_items", args, {
      text: query,
      status: status && status.length > 0 ? status : LIVE_STATUSES,
      contextNames: true,
    });
  },
});

const getExecutionHistoryTool = defineTool({
  name: "get_execution_history",
  tier: 1,
  // Through platform_search_executions.
  tables: { reads: ["executions", "events", "intents", "notes"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    const LIMIT = clampLimit(args.limit as number | undefined);
    const result = await getExecutionHistory(ctx.db, {
      intent_id: args.intent_id as string | undefined,
      context_id: args.context_id as string | undefined,
      item_id: args.item_id as string | undefined,
      date_from: args.date_from as string | undefined,
      date_to: args.date_to as string | undefined,
      limit: LIMIT,
    });
    if (result.error) throw new Error(`get_execution_history: ${result.error}`);
    // `total` is platform_search_executions' own count over the same filtered
    // snapshot the rows came from — dates included, all of it before the limit
    // — so total > returned means rows were cut, not filtered out afterwards.
    const rows = (result.data ?? []) as unknown[];
    const total = result.total ?? rows.length;
    return envelope(rows, {
      limit_applied: LIMIT,
      truncated: total > rows.length,
      total,
    });
  },
});

const getIntentsTool = defineTool({
  name: "get_intents",
  tier: 1,
  tables: {
    reads: ["intents", "contexts", "notes", "item_group_members", "item_groups", "group_types", "item_collections"],
    writes: [],
  },
  handler: async (args: Record<string, unknown>, ctx) => {
    // Shared read (MCP read access S8): every filter in the query before the page
    // window, the total counted over the same query. Now returns description.
    const searchText = args.search_text as string | undefined;
    const tags = args.tags as string[] | undefined;
    const status = args.status as string[] | undefined;
    return await readTable(ctx, {
      tool: "get_intents",
      table: "intents",
      args: { ...args, archived: args.archived ?? (args.include_archived ? "include" : undefined) },
      allowedIncludes: ["notes", "memberships"],
      filter: (query) => {
        let q = query;
        if (args.context_id) q = q.eq("context_id", args.context_id as string);
        if (searchText) q = q.ilike("text", `%${searchText}%`);
        if (args.recurring_only) {
          // {"type":"once"} is a stored config that does not recur.
          q = q.not("recurrence_config", "is", null)
            .or("recurrence_config->>type.is.null,recurrence_config->>type.neq.once");
        }
        if (status && status.length > 0) q = q.in("status", status);
        // `overlaps` is `&&` on intents.tags (text[]): has any of these tags.
        if (tags && tags.length > 0) q = q.overlaps("tags", tags);
        return q;
      },
      order: [
        { column: "target_start_date", ascending: true, nullsFirst: false },
        { column: "created_at", ascending: false },
      ],
      attach: standardAttach(ctx.db, "intents", { contextNames: true }),
    });
  },
});

const getEventsTool = defineTool({
  name: "get_events",
  tier: 1,
  tables: { reads: ["events", "contexts", "intents"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    return await readTable(ctx, {
      tool: "get_events",
      table: "events",
      args: { ...args, archived: args.archived ?? (args.include_archived ? "include" : undefined) },
      filter: (query) => {
        let q = query;
        if (args.date_from) q = q.gte("time", args.date_from as string);
        if (args.date_to) q = q.lte("time", args.date_to as string);
        if (args.context_id) q = q.eq("context_id", args.context_id as string);
        if (args.intent_id) q = q.eq("intent_id", args.intent_id as string);
        return q;
      },
      order: [{ column: "time", ascending: true }],
      attach: standardAttach(ctx.db, "events", { contextNames: true, intentText: true }),
    });
  },
});

const getCollectionsTool = defineTool({
  name: "get_collections",
  tier: 1,
  tables: { reads: ["item_collections", "collection_items", "items"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    // Defaults kept from before: up to 50, archived included, by name. Members come from
    // collection_items (item_collections.items is a frozen pre-migration snapshot, never read).
    return await readTable(ctx, {
      tool: "get_collections",
      table: "item_collections",
      args: { ...args, limit: args.limit ?? 50, archived: args.archived ?? "include" },
      filter: (q) => (args.context_id ? q.eq("context_id", args.context_id as string) : q),
      order: [{ column: "name", ascending: true }],
      omit: ["items"],
      attach: async (rows) => ({ rows: await withCollectionMembers(ctx.db, rows) }),
    });
  },
});

const getInboxTool = defineTool({
  name: "get_inbox",
  tier: 1,
  tables: { reads: ["inbox", "item_groups", "group_types"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    const aiStatus = args.ai_status as string | undefined;
    const sourceType = args.source_type as string | undefined;
    // Overwatch principle 5: an app skill reads only its own items; "none" is the unrouted ones.
    const sourceApp = args.source_app as string | undefined;
    if (sourceApp !== undefined && (typeof sourceApp !== "string" || !/^[a-z][a-z0-9_]*$/.test(sourceApp))) {
      throw new Error(`get_inbox: source_app must be an app id from get_apps, or "none" for unrouted items; got ${JSON.stringify(sourceApp)}.`);
    }
    // Shared read: untriaged rows, newest first; the total is counted over the same
    // query, so the "N of M" NOTE cannot drift from the filters. captured_text stays
    // whole in lists, because enrichment reads it from here.
    return await readTable(ctx, {
      tool: "get_inbox",
      table: "inbox",
      args,
      filter: (query) => {
        let q = query.is("triaged_at", null);
        if (aiStatus) q = q.eq("ai_status", aiStatus);
        if (sourceType) q = q.eq("source_type", sourceType);
        if (sourceApp === "none") q = q.is("source_app", null);
        else if (sourceApp) q = q.eq("source_app", sourceApp);
        return q;
      },
      order: [{ column: "created_at", ascending: false }],
      fullText: ["captured_text"],
      // The suggested group's name and type label beside its id, for lists and ids fetches alike.
      attach: async (rows) => ({ rows: await withSuggestedGroups(ctx.db, rows) }),
    });
  },
});

const getTagsTool = defineTool({
  name: "get_tags",
  tier: 1,
  tables: { reads: ["items", "intents"], writes: [] },
  handler: async (_args: Record<string, unknown>, ctx) => {
    const result = await getTags(ctx.db, {});
    if (result.error) throw new Error(`get_tags: ${result.error}`);
    return result.data;
  },
});

const updateInboxItemTool = defineTool({
  name: "update_inbox_item",
  tables: { reads: ["inbox", "apps", "item_groups", "group_types"], writes: ["inbox"] },
  // Tier 2: updates existing rows. Audited via trigger. Rollback available
  // through platform.rollback_audit_entry() if a bad enrichment lands.
  tier: 2,
  handler: async (args: Record<string, unknown>, ctx) => {
    // Split long names here too. The leftover may only fill a description that is
    // empty both in this call and on the stored row, so the row is read when needed.
    let stored: Record<string, unknown> | null | undefined;
    const split = async (textKey: string, descKey: string) => {
      const text = args[textKey];
      let desc = args[descKey] as string | undefined;
      if (typeof text !== "string") return { text: text as string | undefined, desc };
      const { name, rest } = splitCaptureName(text);
      if (rest && !desc) {
        if (stored === undefined) {
          const { data, error } = await ctx.db
            .from("inbox")
            .select("suggested_item_description, suggested_intent_description")
            .eq("id", args.inbox_id as string)
            .maybeSingle();
          stored = error ? null : data;
        }
        // An unreadable row is treated as filled: never overwrite what we cannot see.
        if (stored && !stored[descKey]) desc = rest;
      }
      return { text: name || text, desc };
    };
    const itemName = await split("suggested_item_text", "suggested_item_description");
    const intentName = await split("suggested_intent_text", "suggested_intent_description");
    const sourceApp = await checkSourceApp("update_inbox_item", args.source_app, ctx.db);
    const suggestedGroupId = checkSuggestedGroupId("update_inbox_item", args.suggested_group_id, { allowNull: true });

    const result = await updateInboxItem(ctx.db, {
      suggested_group_id: suggestedGroupId,
      source_app: sourceApp,
      inbox_id: args.inbox_id as string,
      ai_confidence: args.ai_confidence as number,
      ai_reasoning: args.ai_reasoning as string,
      ai_status: args.ai_status as "enriched" | "re_enriched" | undefined,
      suggested_context_id: args.suggested_context_id as string | undefined,
      suggest_item: args.suggest_item as boolean | undefined,
      suggested_item_text: itemName.text,
      suggested_item_description: itemName.desc,
      suggested_item_elements: args.suggested_item_elements as unknown[] | undefined,
      suggested_item_id: args.suggested_item_id as string | undefined,
      suggest_intent: args.suggest_intent as boolean | undefined,
      suggested_intent_text: intentName.text,
      suggested_intent_description: intentName.desc,
      suggested_intent_recurrence: args.suggested_intent_recurrence as
        | "once" | "daily" | "weekly" | "monthly" | "yearly" | undefined,
      suggest_event: args.suggest_event as boolean | undefined,
      suggested_event_date: args.suggested_event_date as string | undefined,
      suggested_tags: args.suggested_tags as string[] | undefined,
      suggested_collection_id: args.suggested_collection_id as string | undefined,
      suggested_status: checkSuggestedStatus("update_inbox_item", args.suggested_status) as
        | "someday" | "active" | undefined,
    });
    if (result.error) throw new Error(suggestedGroupError("update_inbox_item", result.error, suggestedGroupId));
    return (await withSuggestedGroups(ctx.db, [result.data as Record<string, unknown>]))[0];
  },
});

const getDatabaseSchemaTool = defineTool({
  name: "get_database_schema",
  tier: 1,
  // get_schema_info reads platform.registry and the Postgres catalogs.
  tables: { reads: ["platform.registry"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    const result = await getDatabaseSchema(ctx.db, {
      table_name: args.table_name as string | undefined,
    });
    if (result.error) throw new Error(`get_database_schema: ${result.error}`);
    return result.data;
  },
});

const getSamSongsTool = defineTool({
  name: "get_sam_songs",
  tier: 1,
  tables: { reads: ["sam_songs", "sam_song_measures"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    // Shared read (MCP read access S8b). It used to return every song unbounded;
    // now up to 50 by default, with offset for the rest. measures (heavy) is left
    // out, as before: get_sam_song_measures reads it.
    const params = { search_text: args.search_text as string | undefined };
    return await readTable(ctx, {
      tool: "get_sam_songs",
      table: "sam_songs",
      args: { ...args, limit: args.limit ?? 50 },
      filter: (q) => applySamSongFilters(q, params),
      order: [{ column: "title", ascending: true }],
      omit: ["measures"],
      attach: async (rows) => ({ rows: await decorateSamSongs(ctx.db, rows) }),
    });
  },
});

const getSamSessionsTool = defineTool({
  name: "get_sam_sessions",
  tier: 1,
  tables: { reads: ["sam_sessions", "sam_songs", "sam_snippets"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    const params = {
      song_id: args.song_id as string | undefined,
      snippet_id: args.snippet_id as string | undefined,
      date_from: args.date_from as string | undefined,
      date_to: args.date_to as string | undefined,
      plan_id: args.plan_id as string | undefined,
      plan_item_id: args.plan_item_id as string | undefined,
    };
    // Shared read (MCP read access S8b). The per-note events stay out, as before;
    // settings and summary stay whole: the sam-practice skill reads them.
    return await readTable(ctx, {
      tool: "get_sam_sessions",
      table: "sam_sessions",
      args,
      filter: (q) => applySamSessionFilters(q, params),
      order: [{ column: "started_at", ascending: false }],
      omit: ["events"],
      fullText: ["settings", "summary"],
      attach: async (rows) => ({ rows: await nameSamRows(ctx.db, rows, "session") }),
    });
  },
});

// M5. Reads sam_passes so practice instructions ("at 60, four to six passes")
// can be checked from chat against what was actually played.
const getSamPassesTool = defineTool({
  name: "get_sam_passes",
  tier: 1,
  tables: { reads: ["sam_passes", "sam_songs", "sam_snippets"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    const params = {
      song_id: args.song_id as string | undefined,
      snippet_id: args.snippet_id as string | undefined,
      whole_song_only: args.whole_song_only as boolean | undefined,
      exclude_zero_note: args.exclude_zero_note as boolean | undefined,
      only_zero_note: args.only_zero_note as boolean | undefined,
      date_from: args.date_from as string | undefined,
      date_to: args.date_to as string | undefined,
      plan_id: args.plan_id as string | undefined,
      plan_item_id: args.plan_item_id as string | undefined,
      warmup_only: args.warmup_only as boolean | undefined,
      no_warmup: args.no_warmup as boolean | undefined,
      top_rung_only: args.top_rung_only as boolean | undefined,
    };
    // A clamped result and a genuinely short one look identical to the reader,
    // and miscounting passes is precisely the failure this tool exists to
    // prevent. The shared read (MCP read access S8b) counts the match, so the
    // NOTE says "N of M" and gives the next offset.
    return await readTable(ctx, {
      tool: "get_sam_passes",
      table: "sam_passes",
      args,
      filter: (q) => applySamPassFilters(q, params),
      order: [{ column: "completed_at", ascending: false }],
      attach: async (rows) => ({ rows: await nameSamRows(ctx.db, rows, "pass") }),
    });
  },
});

const getSamSnippetsTool = defineTool({
  name: "get_sam_snippets",
  tier: 1,
  tables: { reads: ["sam_snippets", "sam_songs"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    // Shared read (MCP read access S8b). It used to return every snippet
    // unbounded; now up to 50 by default, with offset for the rest. notes and
    // settings stay whole.
    const params = {
      song_id: args.song_id as string | undefined,
      search_text: args.search_text as string | undefined,
    };
    return await readTable(ctx, {
      tool: "get_sam_snippets",
      table: "sam_snippets",
      args: { ...args, limit: args.limit ?? 50 },
      filter: (q) => applySamSnippetFilters(q, params),
      order: [{ column: "song_id", ascending: true }, { column: "start_measure", ascending: true }],
      fullText: ["notes", "settings"],
      attach: async (rows) => ({ rows: await nameSamRows(ctx.db, rows, "snippet") }),
    });
  },
});

const getSamSongMeasuresTool = defineTool({
  name: "get_sam_song_measures",
  tier: 1,
  tables: { reads: ["sam_songs", "sam_song_measures", "sam_song_lyrics", "sam_song_fingerings"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    const result = await getSamSongMeasures(ctx.db, {
      song_id: args.song_id as string,
      start_measure: args.start_measure as number | undefined,
      end_measure: args.end_measure as number | undefined,
    });
    if (result.error) throw new Error(`get_sam_song_measures: ${result.error}`);
    return result.data;
  },
});

const getSamLyricWorkspaceTool = defineTool({
  name: "get_sam_lyric_workspace",
  tier: 1,
  tables: { reads: ["sam_song_lyrics"], writes: [] },
  handler: async (args: Record<string, unknown>, ctx) => {
    const result = await getSamLyricWorkspace(ctx.db, {
      song_id: args.song_id as string,
      batch_size: args.batch_size as number | undefined,
    });
    if (result.error) throw new Error(`get_sam_lyric_workspace: ${result.error}`);
    return result.data;
  },
});

const placeSamLyricsTool = defineTool({
  name: "place_sam_lyrics",
  tier: 2,
  tables: { reads: ["sam_song_lyrics", "sam_song_measures"], writes: ["sam_song_lyrics"] },
  handler: async (args: Record<string, unknown>, ctx) => {
    const result = await placeSamLyrics(ctx.db, {
      song_id: args.song_id as string,
      starting_word_order: args.starting_word_order as number,
      placements: args.placements as number[][],
    });
    if (result.error) throw new Error(`place_sam_lyrics: ${result.error}`);
    return result.data;
  },
});

const updateSamSongMeasuresTool = defineTool({
  name: "update_sam_song_measures",
  tier: 2,
  tables: { reads: ["sam_song_measures"], writes: ["sam_song_measures"] },
  handler: async (args: Record<string, unknown>, ctx) => {
    const result = await updateSamSongMeasures(ctx.db, {
      song_id: args.song_id as string,
      updates: args.updates as { measure_num: number; chord?: string; section?: string; audio_offset_ms?: number }[],
    });
    if (result.error) throw new Error(`update_sam_song_measures: ${result.error}`);
    return result.data;
  },
});

const loadSamLyricsTool = defineTool({
  name: "load_sam_lyrics",
  tables: { reads: ["sam_song_lyrics"], writes: ["sam_song_lyrics"] },
  // Tier 2: with replace=true this is destructive of prior workspace state.
  // Audited via trigger; rollback via platform.rollback_audit_entry().
  // Not tier 3 because forcing `confirmed: true` on every routine lyric load
  // would break the workflow — audit-then-rollback is the safer default here.
  tier: 2,
  handler: async (args: Record<string, unknown>, ctx) => {
    const result = await loadSamLyrics(ctx.db, {
      song_id: args.song_id as string,
      syllables: args.syllables as string[],
      replace: args.replace as boolean | undefined,
    });
    if (result.error) throw new Error(`load_sam_lyrics: ${result.error}`);
    return result.data;
  },
});

// MCP-side glue: platform tools return `(args, Request) => envelope`. The MCP
// SDK's registerTool callback gives us args and a closured token. Wrap the
// token in a synthetic Request so createContext's header extraction still
// works, then unwrap the envelope for the model per the "external = bare"
// rule. Two error classes reach the model verbatim: guardrail denials
// (terminal, do-not-retry — from enforceBudget) and operational failures
// (retryable — from the handler's own throws). Neither is rewritten.

function tokenAsRequest(token: string): Request {
  return new Request("https://mcp.local/", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

type PlatformResult = {
  data: unknown;
  meta: {
    count?: number;
    truncated?: boolean;
    limit_applied?: number;
    total?: number;
    next_offset?: number;
    notes?: string[];
  };
};

// ---------------------------------------------------------------------------
// MCP content blocks — text by default, images when a tool needs them
// ---------------------------------------------------------------------------
//
// Almost every tool's payload is JSON text, and the platform contract says so:
// the wrapper emits `envelope.data` and nothing else. That remains the default
// and the right shape for anything a model reads as data.
//
// SOME PAYLOADS ARE NOT DATA. A screenshot is the case that forced this. Claude
// in claude.ai cannot open a link that only appeared in a tool result, and a
// signed Storage link is far past the fetch tool's 250-character limit, so a
// picture has no way of reaching the model except as an MCP `image` content
// block. That is a capability MCP has always had and this wrapper did not model:
// the return type below pinned `type` to the literal `"text"`, so no tool COULD
// return one. Established by the clipboard spike on 2026-09-23 and kept as a
// permanent part of the wrapper (technical-spec-clipboard.md, decision 3).
//
// HOW A TOOL OPTS IN: return `{ __mcp_content: [...blocks] }` as the envelope
// data, and the wrapper emits those blocks verbatim instead of serialising the
// object. The envelope itself is unchanged — still `{ data, meta }` — so
// `defineTool`, the tier gate, the budget guard and the audit trail all behave
// identically. A tool doing this owns its own presentation and should put a
// text block FIRST describing what the images are; see
// `_shared/tools/clipboard.ts` for the house example.
//
// WHAT IT COSTS: exactly one property read. No other tool sets that key, so
// every text tool produces the bytes it always produced — the truncation NOTE,
// then `JSON.stringify(envelope.data, null, 2)`. The sentinel read is safely
// `undefined` for arrays, primitives and null, so the ordinary path cannot be
// entered by accident.
//
// WHY A SENTINEL RATHER THAN A SECOND WRAPPER: `runToolForMcp` is the single
// choke point every registered tool passes through, and the value of that is
// that there is only one of it. A parallel `runImageToolForMcp` would be a
// second place for the truncation NOTE and the verbatim-error rule to drift
// out of step.
//
// ⚠️ IMAGE BLOCKS ARE EXPENSIVE. base64 is 4/3 of the bytes and every block
// lands in the model's context whether or not it is looked at. A tool returning
// images must bound how many it sends and say what it left out — never return
// "all of them" from an unbounded set.
type McpBlock =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: string };

/**
 * Envelope-data key a tool sets to emit its own MCP content blocks instead of
 * having its data serialised as JSON text. See the note above.
 */
const MCP_CONTENT_KEY = "__mcp_content";

async function runToolForMcp(
  fn: (args: Record<string, unknown>, req: Request) => Promise<PlatformResult>,
  args: Record<string, unknown>,
  token: string,
): Promise<{ content: McpBlock[]; isError?: boolean }> {
  try {
    const result = await fn(args, tokenAsRequest(token));
    const blocks: McpBlock[] = [];
    // "N of M" per the spec's "Tool house style", plus the next page's offset and
    // any notes from the shared read helper (platform-read.ts). A separate block
    // ending in a blank line: claude.ai joins text blocks with no separator.
    const shown = Array.isArray(result.data)
      ? result.data.length
      : (result.meta?.limit_applied ?? "?");
    const note = truncationNote(result.meta ?? {}, shown);
    if (note) blocks.push({ type: "text" as const, text: note });
    // Content-block passthrough, described above. Placed AFTER the truncation
    // NOTE so such a tool still gets one if it sets meta.truncated, and BEFORE
    // the JSON block so the sentinel object itself is never serialised.
    const ownBlocks = (result.data as Record<string, unknown> | null | undefined)
      ?.[MCP_CONTENT_KEY];
    if (Array.isArray(ownBlocks)) {
      return { content: [...blocks, ...(ownBlocks as McpBlock[])] };
    }

    blocks.push({
      type: "text" as const,
      text: JSON.stringify(result.data, null, 2),
    });
    return { content: blocks };
  } catch (e) {
    // Verbatim message — do not decorate. Guardrail denials keep their
    // terminal wording; operational errors keep theirs. The client can
    // tell them apart from the text; we surface isError either way.
    return {
      isError: true,
      content: [
        { type: "text" as const, text: (e as Error).message },
      ],
    };
  }
}

// ONE list of run statuses, derived from the tool's own export so the two cannot
// drift. A hand-written copy of this enum lived here and was not updated when
// "running" was added, so the MCP layer rejected a valid status before the
// handler ever ran (spec 11.14).
//
// Defined HERE, above every use. `const` is not hoisted: declared after
// createMcpServer() it is still in the temporal dead zone when that function
// runs, which throws ReferenceError at first dispatch - a module that boots
// cleanly and dies on the first request.
const RUN_STATUS = z.enum(VALID_RUN_STATUS as [string, ...string[]]);

// The shared read options (_shared/platform-read.ts), advertised the same way on every list tool that reads through
// readTable. Declared above createMcpServer for the same reason as RUN_STATUS.
const readOptions = (o: { include?: string[]; archived?: "exclude" | "include"; noContext?: boolean } = {}) => ({
  limit: z.number().optional().describe("Rows per page (default 20, max 50)"),
  offset: z.number().optional().describe("Rows to skip; when there are more, the truncation NOTE gives the next page's offset"),
  ids: z.array(z.string()).optional().describe("Fetch these records (max 50) whole: full text and heavy columns, archived or not"),
  ...(o.include
    ? { include: z.array(z.enum(o.include as [string, ...string[]])).optional().describe(`Related content to add: ${o.include.join(", ")}`) }
    : {}),
  ...(o.archived
    ? { archived: z.enum(["exclude", "include", "only"]).optional().describe(`Archived rows: exclude, include or only (default ${o.archived})`) }
    : {}),
  ...(o.noContext ? { no_context: z.boolean().optional().describe("Only records with no context") } : {}),
});

// Same argument as RUN_STATUS: derived from the tool module's own exports, which
// are themselves written to mirror the CHECK constraints, so the MCP layer can
// never reject a value the database accepts. Declared here, above every use —
// `const` is not hoisted.
const JOB_STATUS = z.enum(VALID_JOB_STATUS as [string, ...string[]]);
const JOB_FIT = z.enum(VALID_JOB_FIT as [string, ...string[]]);
const JOB_EFFORT = z.enum(VALID_JOB_EFFORT as [string, ...string[]]);

const app = new Hono().basePath("/mcp");

// --- OAuth Protected Resource Metadata ---
// MCP clients (Claude.ai) discover this to know auth is required
app.get("/.well-known/oauth-protected-resource", (c) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  return c.json({
    resource: `${supabaseUrl}/functions/v1/mcp`,
    authorization_servers: [`${supabaseUrl}/auth/v1`],
    scopes_supported: [],
  });
});

// --- Helper: create an MCP server with user token baked into tool closures ---
// Exported so index.test.mjs can EXECUTE the registration body. Nothing in
// production imports this module, so without the export the only thing that
// ever ran this code was a live request - which is how a ReferenceError in
// it reached production behind 125 green tests (spec 11.15).
export function createMcpServer(token: string) {
  const server = new McpServer({
    name: "alfred-mcp",
    version: "0.1.0",
  });

  server.registerTool(
    "get_contexts",
    {
      title: "Get Contexts",
      description:
        "List all GTD contexts (areas of focus) for the user. Contexts organize items, intents, and events. Examples: 'Home', 'Work - ActBlue', 'Recipes', 'Health'. Each carries app_id, the app it belongs to (see get_apps), or null. Up to 50 by default, archived ones included, pinned first.",
      inputSchema: {
        shared: z.boolean().optional().describe("Filter by shared status"),
        ...readOptions({ archived: "include" }),
        limit: z.number().optional().describe("Rows per page (default 50, max 50)"),
      },
    },
    async (args) => runToolForMcp(getContextsTool, args, token),
  );

  server.registerTool(
    "get_apps",
    {
      title: "Get Apps",
      description:
        "List the apps Alfred is made of (Alfred, Warren Buffet, Sam, Jobs, DJ, Ken, Arnold, ...): id, name, description, icon, path and button_name. Path and button_name are null for apps with no screen. Use the descriptions to choose an inbox capture's source_app when enriching; pass the id to create_inbox_item, update_inbox_item or archive_inbox_item. Up to 50 by name. Tier 1.",
      inputSchema: {
        ...readOptions(),
        limit: z.number().optional().describe("Rows per page (default 50, max 50)"),
      },
    },
    async (args) => runToolForMcp(getAppsTool, args, token),
  );

  server.registerTool(
    "get_items",
    {
      title: "Get Items",
      description:
        "Get items (reusable reference material like recipes, checklists, project notes). Can filter by context (or no context), tags, status and search text. Each row carries status and closed_reason. " +
        "Descriptions over about 200 characters are previewed in lists; elements (steps, ingredients) are left out of lists unless include has 'elements'. Fetch by ids for whole records. " +
        "include: 'elements', 'notes' (notes on the item), 'memberships' (the collections and groups it belongs to). Paging: limit (default 20, max 50) and offset; the NOTE gives the next offset. [v24]",
      inputSchema: {
        context_id: z.string().optional().describe("Filter by context ID"),
        tags: z.array(z.string()).optional().describe("Filter by tags (items matching ANY of these tags)"),
        search_text: z.string().optional().describe("Search words: each must appear in the name, the description or the item's notes"),
        status: z.array(z.enum(["someday", "active", "background", "closed"])).optional().describe("Filter by status (items matching ANY of these). someday = never live; active = live now; background = was active, not now; closed = done for good."),
        ...readOptions({ include: ["elements", "notes", "memberships"], archived: "exclude", noContext: true }),
      },
    },
    async (args) => runToolForMcp(getItemsTool, args, token),
  );

  server.registerTool(
    "search_items",
    {
      title: "Search Items",
      description:
        "Search items by words: every word must appear in the name, the description or the item's notes, in any order (\"style design contract\" finds \"style consistency and design contract\"). Items whose name holds every word come first. " +
        "Returns status, closed_reason and context_name. Closed items are left out unless status asks for them. Elements are left out unless include has 'elements'. Paging: limit (default 20, max 50) and offset; the NOTE gives the next offset.",
      inputSchema: {
        query: z.string().describe("Words to search for, matched separately against names, descriptions and notes"),
        status: z.array(z.enum(["someday", "active", "background", "closed"])).optional().describe("Statuses to include (default someday, active and background: closed left out)"),
        ...readOptions({ include: ["elements", "notes", "memberships"], archived: "exclude", noContext: true }),
      },
    },
    async (args) => runToolForMcp(searchItemsTool, args, token),
  );

  server.registerTool(
    "get_execution_history",
    {
      title: "Get Execution History",
      description:
        "Get execution history showing when intents were acted on. Use this to find when a recipe was last cooked, when a workout was done, etc. Can filter by intent, item, context, or date range. " +
        "Each row has status and outcome; is_completion is true only for status closed + outcome done. outcome skipped is a date passed over (or a recipe skipped in a menu cook): history, never a completion, so it never counts as last done. " +
        "Menus (get_groups): a cook is one execution on the menu's own intention (group_id set, item_ids empty) plus one per recipe with item_ids [recipe], intent_id and event_id null, and parent_execution_id = the menu's execution. Filter by item_id to find a recipe's cooks inside menus as well as on its own; event_date on a recipe row is the menu's date. [v23]",
      inputSchema: {
        intent_id: z.string().optional().describe("Filter by specific intent ID"),
        item_id: z.string().optional().describe("Filter by item ID: its intentions' executions and any execution carrying it in item_ids (a recipe's cooks inside menus)"),
        context_id: z.string().optional().describe("Filter by context ID"),
        date_from: z.string().optional().describe("Start date filter (YYYY-MM-DD)"),
        date_to: z.string().optional().describe("End date filter (YYYY-MM-DD)"),
        limit: z.number().optional().describe("Max results to return (default 20, hard cap 50)"),
      },
    },
    async (args) => runToolForMcp(getExecutionHistoryTool, args, token),
  );

  server.registerTool(
    "get_intents",
    {
      title: "Get Intents",
      description:
        "List intentions and item-intents (GTD tasks/reusable actions). Use to see active intents for briefings, recurrence review, or context planning. Returns intent rows with their status, description (previewed in lists; fetch by ids for all of it) and resolved context name. A row with group_id set is a group's own intention (see get_groups): it carries that menu's or project's dates and is shown in the app as the group, not as an intention. " +
        "include: 'notes', 'memberships' (its collection and the groups it belongs to). Paging: limit (default 20, max 50) and offset; the NOTE gives the next offset.",
      inputSchema: {
        context_id: z.string().optional().describe("Filter by context ID"),
        search_text: z.string().optional().describe("Search text to match against intent text (ILIKE)"),
        tags: z.array(z.string()).optional().describe("Filter intents that have ANY of these tags"),
        include_archived: z.boolean().optional().describe("Include archived intents (default false); same as archived: include"),
        recurring_only: z.boolean().optional().describe("Only return intents with a recurrence_config (default false)"),
        status: z.array(z.enum(["someday", "active", "background", "closed"])).optional().describe("Filter by status (intents matching ANY of these). someday = never live; active = live now; background = was active, not now; closed = done for good. Status is independent of archived."),
        ...readOptions({ include: ["notes", "memberships"], archived: "exclude", noContext: true }),
      },
    },
    async (args) => runToolForMcp(getIntentsTool, args, token),
  );

  server.registerTool(
    "get_events",
    {
      title: "Get Events",
      description:
        "List scheduled events (an intent placed on a date). Use for 'what's on today / this week' briefings. Returns events with resolved intent text and context name. An event with group_id set is a group's date (a menu or project, see get_groups); for a menu, item_ids are its recipes frozen at scheduling.",
      inputSchema: {
        date_from: z.string().optional().describe("Start date filter (YYYY-MM-DD, inclusive)"),
        date_to: z.string().optional().describe("End date filter (YYYY-MM-DD, inclusive)"),
        context_id: z.string().optional().describe("Filter by context ID"),
        intent_id: z.string().optional().describe("Filter by specific intent ID"),
        include_archived: z.boolean().optional().describe("Include archived events (default false); same as archived: include"),
        ...readOptions({ archived: "exclude", noContext: true }),
      },
    },
    async (args) => runToolForMcp(getEventsTool, args, token),
  );

  server.registerTool(
    "get_groups",
    {
      title: "Get Groups",
      description:
        "List live groups: menus (execution_mode together: cooked as one, each recipe recorded under the menu's execution), projects and series (separately: members are worked through their own intentions). " +
        "Each row: id, name (derived from members when name_is_derived), type { id, label, execution_mode }, context_id and context_name, status, pinned, last_completed_at (rolled up from members for projects), own_intention_id and scheduled_date (the group's own intention and its live date, or null), and members in position order (type item|intention, id, name, status). " +
        "Filter by context_id, status, or group_type (a type label such as Menu or Project, singular or plural). Rows also carry description and archived. include: 'notes' (notes on the group). Paging: limit (default 20, max 50) and offset; the NOTE gives the next offset. Tier 1.",
      inputSchema: {
        context_id: z.string().optional().describe("Filter by context ID"),
        status: z.array(z.enum(["someday", "active", "background", "closed"])).optional().describe("Filter by status (groups matching ANY of these)"),
        group_type: z.string().optional().describe("Filter by group type label, e.g. 'Menu' or 'Project' (singular or plural, any case)"),
        ...readOptions({ include: ["notes"], archived: "exclude", noContext: true }),
      },
    },
    async (args) => runToolForMcp(getGroupsTool, args, token),
  );

  server.registerTool(
    "get_records",
    {
      title: "Get Records",
      description:
        "Read rows from any table in Alfred's database that Claude may read (every registered table unless hidden; get_platform_contract lists them, get_database_schema shows their columns). Rows come back through row-level security, so you see what the signed-in user sees. Secret columns are never returned. " +
        "List reads cut text over about 200 characters to a marked preview and leave out heavy jsonb columns (a NOTE names them); fetch records by ids for full values. Newest first when the table has created_at. " +
        "Paging: limit (default 20, max 50) and offset; when more rows exist the NOTE gives the next offset. archived is exclude (default), include or only, where the table has archived. no_context: true for rows with no context. include: 'notes' (items, intents, item_groups) and 'memberships' (the collections and groups an item or intention belongs to). Tier 1, read only.",
      inputSchema: {
        table: z.string().describe("Table name, e.g. 'items', 'intents', 'notes', 'item_groups', 'wb_transactions'"),
        limit: z.number().optional().describe("Rows per page (default 20, max 50)"),
        offset: z.number().optional().describe("Rows to skip; the truncation NOTE gives the next page's offset"),
        ids: z.array(z.string()).optional().describe("Fetch these records (max 50) with full text and heavy columns"),
        include: z.array(z.string()).optional().describe("Related content: 'notes' (items, intents, item_groups), 'memberships' (items, intents)"),
        archived: z.enum(["exclude", "include", "only"]).optional().describe("Archived rows, where the table has archived (default exclude)"),
        no_context: z.boolean().optional().describe("Only rows with no context, where the table has context_id"),
        context_id: z.string().optional().describe("Filter by context ID, where the table has context_id"),
        status: z.array(z.string()).optional().describe("Filter by status (any of these), where the table has status"),
      },
    },
    async (args) => runToolForMcp(getRecordsTool, args, token),
  );

  server.registerTool(
    "get_collections",
    {
      title: "Get Collections",
      description:
        "List item collections (like grocery lists, packing lists). Collections group items together and can be shared. Can filter by context. Each carries items: its members in order (item_id, name, quantity). Up to 50 by default, archived ones included; the NOTE gives the next offset when there are more.",
      inputSchema: {
        context_id: z.string().optional().describe("Filter by context ID"),
        ...readOptions({ archived: "include", noContext: true }),
        limit: z.number().optional().describe("Rows per page (default 50, max 50)"),
      },
    },
    async (args) => runToolForMcp(getCollectionsTool, args, token),
  );

  server.registerTool(
    "get_inbox",
    {
      title: "Get Inbox",
      description:
        "Get pending inbox items that haven't been triaged yet. The inbox is a universal capture bucket where thoughts, emails, and tasks land before being organized into contexts. Results are capped (default 20, max 50) — the response NOTE tells you when there's more. " +
        "Archived items are left out unless archived says otherwise; get_recent_clips with include_archived is the better tool for handled clips. captured_text is always whole; other long text is previewed (fetch by ids for all of it). Paging: offset; the NOTE gives the next offset. " +
        "Each row carries source_app (its app id, see get_apps, or null) and outcome (the records it became; empty while open). " +
        "suggested_group_id is the group enrichment suggested the capture joins (any type: a Project, a Menu, a Series…), and suggested_group gives its id, name and type_label (null when there is none).",
      inputSchema: {
        ai_status: z
          .string()
          .optional()
          .describe(
            "Filter by AI enrichment status: 'not_started' (nothing has enriched it), 'in_progress' (an enrichment pass is running), 'enriched' (first pass, Sonnet), or 're_enriched' (second pass, Opus).",
          ),
        source_type: z
          .string()
          .optional()
          .describe(
            "Filter by how the capture arrived: 'manual' (typed into the Alfred app), 'email' (forwarded to the capture address), 'mcp' (created by Claude during a conversation), 'task' (created by a scheduled task run — these are NOT enriched and are waiting for a Claude session), 'clipboard' (a page clipped by the Chrome extension), or 'cli' (a report pushed by the Claude CLI). For clipboard and cli items, get_recent_clips is the better tool — it returns the actual page text and links, which the inbox row does not carry.",
          ),
        source_app: z
          .string()
          .optional()
          .describe(
            "Only items owned by this app, an id from get_apps; \"none\" for items no app owns yet. An app's skill reads only its own items; enrichment (the router) reads them all.",
          ),
        ...readOptions({ archived: "exclude" }),
      },
    },
    async (args) => runToolForMcp(getInboxTool, args, token),
  );

  server.registerTool(
    "get_tags",
    {
      title: "Get Tags",
      description:
        "Get all unique tags used across items and intents, with usage counts. Useful for understanding the user's taxonomy and suggesting consistent tags.",
      inputSchema: {},
    },
    async () => runToolForMcp(getTagsTool, {}, token),
  );

  server.registerTool(
    "create_inbox_item",
    {
      title: "Create Inbox Item",
      description:
        "Create a new item in Alfred's inbox with pre-filled AI suggestions. Use this when the user wants to capture something to Alfred — a task, recipe, reminder, grocery item, etc. The inbox item will appear in Alfred's UI for the user to review and approve. You should use the read tools (get_contexts, search_items, get_tags, get_collections) FIRST to look up the correct context_id, item_id, collection_id, and tags before creating the inbox item.",
      inputSchema: {
        captured_text: z.string().describe("The raw text being captured — what the user said or wants to remember"),
        source_type: z
          .enum(["mcp", "task"])
          .optional()
          .describe(
            "Where this capture came from. Omit it — the default 'mcp' is right for anything you are capturing during a conversation with the user. Pass 'task' ONLY when you are a scheduled task run rather than a live conversation: the row is then marked as needing a Claude session, shown with a task icon, and offers Copy rather than Process, because nothing has researched its suggestions yet. Do not pass 'task' to mean 'this is a to-do' — that is suggest_intent.",
          ),
        source_metadata: z
          // BOTH type arguments: zod v4's z.record requires the key type as well as
          // the value type. Five older call sites in this file still pass one and are
          // among its pre-existing type errors; this one does not join them.
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            "Extra facts about where the capture came from. REQUIRED for source_type 'task', which needs { task_name: string } — the name of the task that ran, because the inbox has nothing else to say what produced the row — and accepts { run_date: 'YYYY-MM-DD' }. Ignored shape-wise for 'mcp'.",
          ),
        source_app: z.string().optional().describe("The app this capture belongs to, as an id from get_apps (e.g. 'jobs', 'warren_buffet'). Pass it only when you KNOW the app — a job posting from the job-search flow, a scheduled task for one app. Never guess; leave it out and enrichment chooses later."),
        suggested_context_id: z.string().optional().describe("ID of an existing context to suggest (use get_contexts to find the right one)"),
        suggest_item: z.boolean().optional().describe("Should this become a reusable Item? (true for recipes, checklists, reference material)"),
        suggested_item_text: z.string().optional().describe("Suggested name for the new item"),
        suggested_item_description: z.string().optional().describe("Suggested description for the new item"),
        suggested_item_elements: z.array(z.unknown()).optional().describe("Structured elements array. Each element: {type: 'header'|'bullet'|'step', text: '...', collectable?: true, offsetMinutes?: number}. For recipes use an 'Ingredients' header with one collectable bullet per ingredient, then a 'Steps' header with step elements. Steps may carry offsetMinutes (a whole number of MINUTES to wait BEFORE that step, measured from when the PREVIOUS step is ticked off) — it turns the step into a timed push notification. Emit it in camelCase as offsetMinutes, never the snake_case offset_minutes. ONLY on 'step' elements, never a header or bullet. DEFAULT TO OMITTING IT: only when the captured text explicitly states a wait ('marinate 30 minutes' -> 30, 'every 6 hours' -> 360). Never infer one from steps merely being sequential, from a total time, or from a step that obviously takes a while but states no wait. If unsure, omit."),
        suggested_item_id: z.string().optional().describe("ID of an EXISTING item to link to (use search_items to find it). Use this when referencing a known item like 'make chicken tikka tonight'"),
        suggest_intent: z.boolean().optional().describe("Should this become an Intention/task? (true for action items, to-dos)"),
        suggested_intent_text: z.string().optional().describe("Suggested text for the intention (what the user intends to do)"),
        suggested_intent_description: z.string().optional().describe("Details for the intention: what the capture said beyond its name - the number to call, the reason, the constraint. Not the name, which is suggested_intent_text."),
        suggested_intent_recurrence: z.string().optional().describe("Recurrence pattern: 'once', 'daily', 'weekly', 'monthly', 'yearly'"),
        suggest_event: z.boolean().optional().describe("Is there a specific date associated? (true if user mentions a date/time)"),
        suggested_event_date: z.string().optional().describe("Suggested date in YYYY-MM-DD format. Resolve relative dates like 'tomorrow', 'next Tuesday' to absolute dates."),
        suggested_tags: z.array(z.string()).optional().describe("Suggested tags — use get_tags first to match existing taxonomy. Lowercase, spaces between words, no punctuation (e.g. \"whole foods\"). Normalised on save."),
        suggested_collection_id: z.string().optional().describe("ID of an existing collection to add to (use get_collections to find it). E.g., grocery list."),
        suggested_group_id: z.string().optional().describe("ID of an existing open group (any type: a Project, a Menu, a Series…; use get_groups) the capture clearly belongs in. Filing it adds the new intention, or else the item, to that group. Leave it out when unsure. A closed, archived or unknown group is refused."),
        suggested_status: z.enum(["someday", "active"]).optional().describe("Status for the item and/or intention this becomes. Default 'someday'. 'active' only for a deadline, a named date, an explicit commitment, or a health or money urgency signal."),
        ai_confidence: z.number().optional().describe("Your confidence in these suggestions, 0.0 to 1.0"),
        ai_reasoning: z.string().optional().describe("Brief explanation of why you made these suggestions"),
      },
    },
    async (args) => runToolForMcp(createInboxItemTool, args, token),
  );

  server.registerTool(
    "update_inbox_item",
    {
      title: "Update Inbox Item",
      description:
        "Update an inbox item with AI enrichment suggestions. Before calling this, read the alfred-enrich skill at /mnt/skills/user/alfred-enrich/SKILL.md and follow the enrichment methodology. Always use read tools (get_contexts, search_items, get_tags, get_collections) to research before writing suggestions. Required fields: inbox_id, ai_confidence, ai_reasoning.",
      inputSchema: {
        inbox_id: z.string().describe("ID of the inbox item to update"),
        ai_confidence: z.number().describe("Confidence score 0.0-1.0"),
        ai_reasoning: z.string().describe("Brief explanation of suggestions"),
        ai_status: z.enum(["enriched", "re_enriched"]).optional().describe("Set to 'enriched' for initial enrichment, 're_enriched' for re-enrichment"),
        source_app: z.string().nullable().optional().describe("The app this capture belongs to, as an id from get_apps, chosen from the app descriptions. Leave it out when nothing fits; null clears it."),
        suggested_context_id: z.string().optional().describe("ID of an existing context (use get_contexts to find it)"),
        suggest_item: z.boolean().optional().describe("Should this become a reusable Item? (true for recipes, checklists, reference material)"),
        suggested_item_text: z.string().optional().describe("Name for the new item"),
        suggested_item_description: z.string().optional().describe("Description for the new item"),
        suggested_item_elements: z.array(z.unknown()).optional().describe("Structured elements array. Each element: {type: 'header'|'bullet'|'step', text: '...', collectable?: true, offsetMinutes?: number}. Recipes: an 'Ingredients' header, one collectable bullet per ingredient, then a 'Steps' header with step elements. One purchasable product per ingredient bullet — split 'salt and pepper' into two. Steps may carry offsetMinutes (a whole number of MINUTES to wait BEFORE that step, measured from when the PREVIOUS step is ticked off) — it turns the step into a timed push notification. Emit it in camelCase as offsetMinutes, never the snake_case offset_minutes. ONLY on 'step' elements, never a header or bullet. DEFAULT TO OMITTING IT: only when the captured text explicitly states a wait ('marinate 30 minutes' -> 30, 'every 6 hours' -> 360). Never infer one from steps merely being sequential, from a total time, or from a step that obviously takes a while but states no wait. If unsure, omit."),
        suggested_item_id: z.string().optional().describe("ID of an EXISTING item to link to (use search_items to find it)"),
        suggest_intent: z.boolean().optional().describe("Should this become an Intention/task?"),
        suggested_intent_text: z.string().optional().describe("Text for the intention (what the user intends to do)"),
        suggested_intent_description: z.string().optional().describe("Details for the intention: what the capture said beyond its name — the number to call, the reason, the constraint. Not the name, which is suggested_intent_text."),
        suggested_intent_recurrence: z.enum(["once", "daily", "weekly", "monthly", "yearly"]).optional().describe("Recurrence pattern"),
        suggest_event: z.boolean().optional().describe("Is there a specific date associated?"),
        suggested_event_date: z.string().optional().describe("Date in YYYY-MM-DD format"),
        suggested_tags: z.array(z.string()).optional().describe("Suggested tags: lowercase, spaces between words, no punctuation (e.g. \"whole foods\"). Normalised on save. Use get_tags to match existing taxonomy."),
        suggested_collection_id: z.string().optional().describe("ID of an existing collection (use get_collections to find it)"),
        suggested_group_id: z.string().nullable().optional().describe("ID of an existing open group (any type; use get_groups) the capture clearly belongs in; null clears it. Leave it out when unsure. A closed, archived or unknown group is refused."),
        suggested_status: z.enum(["someday", "active"]).optional().describe("Status for the item and/or intention this becomes. 'someday' unless there is a deadline, a named date, an explicit commitment, or a health or money urgency signal."),
      },
    },
    async (args) => runToolForMcp(updateInboxItemTool, args, token),
  );

  server.registerTool(
    "get_database_schema",
    {
      title: "Get Database Schema",
      description:
        "Get schema information for Alfred's database tables including column names, types, defaults, and nullability. Use this to understand the data model before writing queries or making suggestions. Pass a specific table name or omit for all tables.",
      inputSchema: {
        table_name: z
          .string()
          .optional()
          .describe("Specific table name (e.g., 'items', 'intents', 'inbox') or omit for all public tables"),
      },
    },
    async (args) => runToolForMcp(getDatabaseSchemaTool, args, token),
  );

  server.registerTool(
    "check_platform_conformance",
    {
      title: "Check Platform Conformance",
      description:
        "Return the platform-layer conformance status — every registered public table checked against its declared platform contract (RLS enabled, correct grants, audit trigger attached, register_table entry present, etc.). Runs the platform.check_conformance() function via a public SECURITY DEFINER wrapper. Use this as the final step of any schema migration to confirm no drift was introduced.",
      inputSchema: {},
    },
    async () => runToolForMcp(checkPlatformConformanceTool, {}, token),
  );

  server.registerTool(
    "get_platform_contract",
    {
      title: "Get Platform Contract",
      description:
        "Returns the platform contract (rules for new tables and tools), the registry of platform-managed tables, and a live conformance report. Read this first before designing new tables or tools.",
      inputSchema: {},
    },
    async () => runToolForMcp(getPlatformContractTool, {}, token),
  );

  server.registerTool(
    "get_sam_songs",
    {
      title: "Get SAM Songs",
      description:
        "Get songs in the SAM music practice app. Returns song metadata (title, artist, key, default_bpm, and the goal tempo). Use search_text to find specific songs. Does not return measure data — use get_database_schema for full details if needed. TEMPO FIELDS: default_bpm is the tempo the song loads at and drifts whenever practice tempo is saved — it is NOT the target. goal_bpm is the goal in tempo-box units (quarter notes per minute) and goal_playback_speed its paired speed percent; goal_effective_bpm = round(goal_bpm * goal_playback_speed / 100) is the goal tempo actually heard, directly comparable with sam_passes.effective_bpm. goal_set_at is when the goal was confirmed; NULL means the goal is a placeholder. WARM-UP LADDER: a short range can be ramped up to tempo before it counts — a couple of passes at 70% of the target tempo, then 85%, then target. `warmup_ladder` is that ramp: an array of rungs {target_percent, accuracy_target, target_passes, consecutive}. NULL means this level sets none and the next one down applies (item, then snippet, then song, then the app default); [] means no warm-up here at all, inheriting nothing. A song's ladder is the fallback for every range of it. " + SAM_DATA_RULES,
      inputSchema: {
        search_text: z.string().optional().describe("Search song titles and artists"),
        ...readOptions({ archived: "exclude" }),
        limit: z.number().optional().describe("Rows per page (default 50, max 50); the NOTE gives the next offset when there are more"),
      },
    },
    async (args) => runToolForMcp(getSamSongsTool, args, token),
  );

  server.registerTool(
    "get_sam_sessions",
    {
      title: "Get SAM Practice Sessions",
      description:
        "Get practice sessions from the SAM music app. Sessions record when the user started and ended practicing a song or snippet plus a performance summary; elapsed time is derived from started_at and ended_at (there is no stored duration column). A session with ended_at NULL was abandoned mid-way and should not be counted toward practice totals. Returns most recent sessions first. Use date_from/date_to to filter by time period. Includes song and snippet titles in results. plan_id / plan_item_id record the practice plan active when the session began and the item matching its range (null before plans existed); they are history only — plan progress comes from get_sam_plan_progress. The `summary` carries accuracyPercent and avgTimingDeltaMs, and `settings.windowMs` is the matching window they were scored at. " + SAM_SCORING_RULES + " " + SAM_DATA_RULES,
      inputSchema: {
        song_id: z.string().optional().describe("Filter by song ID"),
        snippet_id: z.string().optional().describe("Filter by snippet ID"),
        date_from: z
          .string()
          .optional()
          .describe("Start date filter (ISO 8601 format, e.g. 2025-01-01)"),
        date_to: z.string().optional().describe("End date filter (ISO 8601 format)"),
        plan_id: z.string().optional().describe("Only sessions recorded while this practice plan was active"),
        plan_item_id: z.string().optional().describe("Only sessions recorded against this plan item"),
        ...readOptions(),
      },
    },
    async (args) => runToolForMcp(getSamSessionsTool, args, token),
  );

  server.registerTool(
    "get_sam_passes",
    {
      title: "Get SAM Passes",
      description:
        "Get completed playthroughs (passes) from the SAM music app. One row per complete playthrough of whatever range was loaded: snippet_id null means the whole song, otherwise that snippet. `bpm` is the score tempo at the instant the pass FINISHED; `effective_bpm` is what was actually heard (bpm scaled by playback_speed), so 60 at 80% reads 48. A NULL playback_speed means NOT RECORDED rather than 100: that column began recording when it was DEPLOYED, part-way through 2026-09-16, so passes from that day exist both with and without a value. effective_bpm is NULL wherever the speed is. `hits`, `misses` and `notes_played` record how the playthrough went, and `hand_mode` which hand was scored. IMPORTANT: `notes_played` 0 means nothing was played — a playback test — because a miss is raised on elapsed time without consulting MIDI, so a pass with no keyboard scores 0 hits and a full count of misses and is otherwise identical to playing badly. Use exclude_zero_note to drop test data rather than inferring it. `accuracy_percent` is NULL when unmeasurable and 0 when measured-and-all-wrong; never treat NULL as 0. NOTE ON THE FILTERS: notes_played has THREE states — a positive count (played), 0 (a playback test, nothing arrived), and NULL (never recorded). exclude_zero_note and only_zero_note are therefore NOT opposites and do NOT partition the result: rows with a NULL note count are returned by NEITHER, so the two filters together can account for a small fraction of the table. Call with no filter to see everything. A NULL does not mean the pass is from before 2026-09-16: notes_played began recording when it was DEPLOYED, part-way through that day, so passes from 2026-09-16 exist on both sides of the change and completed_at cannot be used to infer what a NULL should have been. The columns were deployed at different moments, so a pass can legitimately carry a playback_speed and still have no note count. Nothing writes a pass without a note count today — a NULL always means the row predates the column. Use this to check practice instructions of the form 'at 60, four to six passes'. Returns most recent passes first, with song and range titles. plan_id / plan_item_id record the practice plan active when the pass was recorded and the item matching its range; they are history only and are never rewritten — plan progress matches passes on song and snippet (get_sam_plan_progress), so a pass can count toward a plan it was not recorded under. warmup_rung and warmup_target_percent are set when the pass was part of a warm-up ladder run and null otherwise: the percent is of the target tempo, so 100 is the top rung and anything lower was played deliberately slowly and is not evidence about playing at tempo. Filter with warmup_only, no_warmup or top_rung_only. " + SAM_SCORING_RULES + " " + SAM_DATA_RULES,
      inputSchema: {
        song_id: z.string().optional().describe("Filter by song ID"),
        snippet_id: z.string().optional().describe("Filter by snippet ID"),
        whole_song_only: z
          .boolean()
          .optional()
          .describe("Only whole-song passes (rows where snippet_id is null)"),
        exclude_zero_note: z
          .boolean()
          .optional()
          .describe(
            "Return ONLY passes known to have been played (notes_played > 0). This is the filter for dropping playback tests. It ALSO drops every pass whose note count was never recorded (notes_played NULL), because unrecorded is not the same as zero — so it can drop far more rows than there are playback tests. It is NOT the complement of only_zero_note: rows with a NULL note count are returned by NEITHER filter.",
          ),
        warmup_only: z
          .boolean()
          .optional()
          .describe("Only passes that were part of a warm-up ladder run (warmup_rung is set)."),
        no_warmup: z
          .boolean()
          .optional()
          .describe("Only ordinary passes, with no warm-up rung."),
        top_rung_only: z
          .boolean()
          .optional()
          .describe(
            "Drop the deliberately slow ones: keeps ordinary passes and warm-up passes at the top rung (100% of target), and excludes every rung below it. This is the set that is evidence about playing the passage at tempo.",
          ),
        only_zero_note: z
          .boolean()
          .optional()
          .describe(
            "Return ONLY passes where notes_played is exactly 0 — playthroughs during which no MIDI note arrived. This is NOT the complement of exclude_zero_note, and NOT a way to audit what that filter drops: exclude_zero_note also drops every pass whose note count was never recorded (notes_played NULL), and those rows are returned by NEITHER filter. The two filters together can account for a small fraction of the table.",
          ),
        date_from: z.string().optional().describe("Start date filter (ISO 8601 format)"),
        date_to: z.string().optional().describe("End date filter (ISO 8601 format)"),
        plan_id: z.string().optional().describe("Only passes recorded while this practice plan was active"),
        plan_item_id: z.string().optional().describe("Only passes recorded against this plan item (history; progress does not use it)"),
        ...readOptions(),
      },
    },
    async (args) => runToolForMcp(getSamPassesTool, args, token),
  );

  server.registerTool(
    "get_sam_snippets",
    {
      title: "Get SAM Snippets",
      description:
        "Get practice snippets (sections of songs) from the SAM music app. Snippets define a range of measures within a song for focused practice. Includes song titles in results. WARM-UP LADDER: a short range can be ramped up to tempo before it counts — a couple of passes at 70% of the target tempo, then 85%, then target. `warmup_ladder` is that ramp: an array of rungs {target_percent, accuracy_target, target_passes, consecutive}. NULL means this level sets none and the next one down applies (item, then snippet, then song, then the app default); [] means no warm-up here at all, inheriting nothing. A snippet's ladder applies whenever that passage is loaded, unless the active plan's item for it sets its own.",
      inputSchema: {
        song_id: z.string().optional().describe("Filter by song ID"),
        search_text: z.string().optional().describe("Search snippet titles and notes"),
        ...readOptions({ archived: "exclude" }),
        limit: z.number().optional().describe("Rows per page (default 50, max 50); the NOTE gives the next offset when there are more"),
      },
    },
    async (args) => runToolForMcp(getSamSnippetsTool, args, token),
  );

  server.registerTool(
    "get_sam_song_measures",
    {
      title: "Get SAM Song Measures",
      description:
        "Read measures for a SAM song, with optional range filter. Returns measure notation (RH/LH events), metadata, any placed lyrics, and any placed RH fingerings (each with note_index, finger 1-5, and source 'manual'|'musicxml'). The `song` block carries `bpm` (default_bpm: the load tempo, not a target) and the goal tempo: goal_bpm, goal_playback_speed, goal_effective_bpm (the goal tempo actually heard) and goal_set_at (null = placeholder goal). " + SAM_DATA_RULES,
      inputSchema: {
        song_id: z.string().describe("UUID of the song"),
        start_measure: z.number().optional().describe("First measure number to return (inclusive)"),
        end_measure: z.number().optional().describe("Last measure number to return (inclusive)"),
      },
    },
    async (args) => runToolForMcp(getSamSongMeasuresTool, args, token),
  );

  server.registerTool(
    "get_sam_song_scores",
    {
      title: "Get SAM Song Scores",
      description:
        "Per-measure difficulty scores for one SAM song at a tempo, plus a rollup (median, p90 and max per metric) and the flagged measures. The same analysis as the sam-tools CLI. " +
        "⚠️ THIS get_* TOOL WRITES. Before reading, it brings the song's stored scores up to date: when the notation changed since they were computed, it recomputes and replaces the song's sam_song_scores rows. Those rows are derived data (the table's comment says they are safe to delete and recompute) and the table is NOT audited, so the refresh leaves no audit trail. This breaks the get_ = read-only naming convention on purpose, so that stale scores are never returned. `scores.status` reports what happened: fresh (nothing written), recomputed, no-measures or cleared. " +
        "TEMPO: `bpm` (quarter notes per minute) if given, otherwise the song's goal tempo (goal_effective_bpm); `tempo.source` says which (argument | goal). It never falls back to default_bpm, the load tempo. notes_per_second, the per-beat rates and the flags depend on the tempo; the other metrics do not. " +
        "RANGE AND LIMIT: by default the whole requested range is analyzed, up to 200 measures (the longest song is 160). The limit is high because a truncated list says it is partial; a rollup over a fragment does not. If `limit` or the cap cuts the range, the response says so: a leading NOTE line, `range.truncated: true`, `range.measures_in_range` (the total), `range.analyzed` names the measures actually covered, `rollup.covers` says the rollup describes only those, and `range.note` gives the start_measure for the next call. " +
        "FLAGGED_ONLY: lists only the flagged measures in `rows`. The rollup still covers EVERY analyzed measure, not just the rows shown. `rows.filter` and `rows.note` label this. " +
        "Rows are lean: measure, notes_per_second, rh/lh_notes_per_beat, rh/lh_stack, rh/lh_stretch, rh/lh_jump, rhythm_variety, accidentals (null when the key is unknown), flags. Tier 1.",
      inputSchema: {
        song_id: z.string().describe("UUID of the song"),
        start_measure: z.number().optional().describe("First measure number to analyze (inclusive). Omit to start at the beginning."),
        end_measure: z.number().optional().describe("Last measure number to analyze (inclusive). Omit to run to the end."),
        bpm: z.number().optional().describe("Tempo in quarter notes per minute. Omit to use the song's goal tempo (goal_effective_bpm). tempo.source says which was used."),
        limit: z.number().optional().describe("Max measures to analyze. Default: the whole requested range. Cap 200. A cut range is reported as truncated, and the rollup then covers only the analyzed measures."),
        flagged_only: z.boolean().optional().describe("Return only flagged measures in `rows`. The rollup still covers every analyzed measure. Default false."),
      },
    },
    async (args) => runToolForMcp(getSamSongScoresTool, args, token),
  );

  // ---- SAM practice plans and goals (practice plans spec §6) ----------------

  server.registerTool(
    "get_sam_practice_plan",
    {
      title: "Get SAM Practice Plan",
      description:
        "Read one practice plan in full — Claude's view, including internal_notes and review_instructions. Defaults to the ACTIVE plan; with no active plan it returns { plan: null } (not an error). Returns `plan` (every column: status, starts_on, ended_at, supersedes_plan_id, day_note, internal_notes, review_instructions, review_note, review_noted_at, timestamps), `songs` in position order (song_title, song_note, internal_notes, has_audio, default_bpm, goal_effective_bpm, goal_set_at) and `items` in checklist order (every item column plus song_title, snippet_title, start_measure, end_measure, hand_mode; a null snippet_id is \"Whole song\" with null range fields). Plans are never edited: a change is a new plan via create_sam_practice_plan. WARM-UP LADDER: a short range can be ramped up to tempo before it counts — a couple of passes at 70% of the target tempo, then 85%, then target. `warmup_ladder` is that ramp: an array of rungs {target_percent, accuracy_target, target_passes, consecutive}. NULL means this level sets none and the next one down applies (item, then snippet, then song, then the app default); [] means no warm-up here at all, inheriting nothing. An item's ladder wins over the snippet's and the song's while the plan is active. goal_is_warmup true means finishing the ladder IS the item's goal for the day, instead of reaching target_passes. consecutive true means its target_passes must be met as a streak inside one sitting rather than added up across the day. Tier 1. " + SAM_DATA_RULES,
      inputSchema: {
        plan_id: z.string().optional().describe("UUID of the plan. Omit for the active plan."),
      },
    },
    async (args) => runToolForMcp(getSamPracticePlanTool, args, token),
  );

  server.registerTool(
    "get_sam_practice_plans",
    {
      title: "Get SAM Practice Plans",
      description:
        "Plan history, newest first: plan headers (every plan column) without items. With song_id, only plans that contain that song, each with `song` (that song's plan-song row: song_note, internal_notes, position) and `items` (that song's items in the plan, with snippet title and measure range) — use this to answer how a song has gone across plans, together with get_sam_plan_progress per plan. Tier 1. " + SAM_DATA_RULES,
      inputSchema: {
        status: z.enum(["active", "superseded"]).optional().describe("Filter by plan status"),
        song_id: z.string().optional().describe("Only plans containing this song; attaches that song's notes and items"),
        ...readOptions(),
        limit: z.number().optional().describe("Max plans to return (default 20, max 50)"),
      },
    },
    async (args) => runToolForMcp(getSamPracticePlansTool, args, token),
  );

  server.registerTool(
    "get_sam_plan_progress",
    {
      title: "Get SAM Plan Progress",
      description:
        "Progress on a practice plan, computed by the database exactly as the app's checklist computes it. `items`: one row per plan item per Pacific day with at least one attempt — attempts, qualifying, best_accuracy, best_effective_bpm, last_completed_at — joined to the item's position, song_title, snippet_title and targets. An ATTEMPT is a pass on the item's exact song and snippet (null = whole song) with notes_played > 0; it QUALIFIES when effective_bpm >= target_effective_bpm and, unless Free Play, accuracy_percent >= accuracy_target. Matching ignores the plan_item_id stored on passes, so passes played under an earlier plan count if they fit. WHICH NUMBER DECIDES \"DONE\" DEPENDS ON THE ITEM: a warm-up item (goal_is_warmup) is done when ladder_completions >= 1 that day; a consecutive item is done when longest_qualifying_streak >= target_passes; every other item is done when qualifying >= target_passes. All three numbers come back on every row and the database chooses between none of them — read the item's own flags, which get_sam_practice_plan returns. longest_qualifying_streak is the longest run of qualifying passes with no failure between them WITHIN ONE SITTING, so a stop or a pause ends it; ladder_completions counts how many times the warm-up ladder was finished that day. An item with no row for a day had no attempts that day (a skip — never a reason for concern on its own). `unplanned`: attempts per song, snippet and day that match no item in the plan (improvised practice). `range`: the dates actually read. Defaults: date_from = the plan's starts_on; date_to = today (Pacific) for an active plan, or the Pacific date it ended for a superseded one. At most 31 days: a longer range keeps the LATEST 31 and `range.capped` / `range.note` say so. Defaults to the active plan; no active plan returns { plan: null }. Tier 1. " + SAM_SCORING_RULES + " " + SAM_DATA_RULES,
      inputSchema: {
        plan_id: z.string().optional().describe("UUID of the plan. Omit for the active plan."),
        date_from: z.string().optional().describe("Pacific date YYYY-MM-DD. Default: the plan's starts_on."),
        date_to: z.string().optional().describe("Pacific date YYYY-MM-DD. Default: today (active plan) or the day the plan ended."),
      },
    },
    async (args) => runToolForMcp(getSamPlanProgressTool, args, token),
  );

  server.registerTool(
    "get_sam_goals",
    {
      title: "Get SAM Goals",
      description:
        "The learning goals list: songs to learn, techniques and chord progressions, each with a status (someday | active | done | dropped), optional song link (with song_title), notes and completed_at. Newest-updated first. Tier 1. " + SAM_DATA_RULES,
      inputSchema: {
        status: z.enum(["someday", "active", "done", "dropped"]).optional().describe("Filter by status"),
        kind: z.enum(["song", "technique", "progression"]).optional().describe("Filter by kind"),
        song_id: z.string().optional().describe("Only goals linked to this song"),
        ...readOptions(),
        limit: z.number().optional().describe("Max goals to return (default 50, max 50)"),
      },
    },
    async (args) => runToolForMcp(getSamGoalsTool, args, token),
  );

  server.registerTool(
    "create_sam_practice_plan",
    {
      title: "Create SAM Practice Plan",
      description:
        "Create a new practice plan in ONE call. Call ONLY after Alex has explicitly said yes to the plan in conversation. The new plan is active immediately and SUPERSEDES the current active plan (which stays readable in history). Plans are never edited; any change is a new plan. " +
        "Tier 3: the first call (without confirmed) writes nothing and returns a readable `proposal` (day note, review instructions, each song with its song note, each item with snippet and measure range, target heard tempo, passes, accuracy or Free Play, instruction, and which plan it supersedes) — show it to Alex, and call again with `confirmed: true` only after he approves. The whole plan is validated before the proposal and again by the database on confirm; any failure rejects the whole plan, and database refusals arrive as `validation error:` with the database's own message. On success returns the new plan as get_sam_practice_plan does. " +
        "RULES: every song and snippet must exist and not be archived, and each snippet must belong to its song. A song may appear once in songs; put all its items under it. Its items may repeat a range — the same snippet (or the whole song) twice, e.g. a warm-up early and the same bars as a climb at the end — and each pass counts for the item it was opened from. ORDER: give every item a `position` (whole numbers from 1, no two alike) and the checklist runs in that order across the whole plan, independent of song order; give none and items are checklist-ordered by array order, song by song; giving some but not all is refused. At most 20 items. Non-free-play items need target_bpm and accuracy_target (1-100). Free Play items must not have accuracy_target; their tempo defaults to the song's goal pair when omitted. TEMPO (§4): for a song WITH audio, target_bpm must equal the song's default_bpm and the target is expressed through target_playback_speed; for a song WITHOUT audio, target_playback_speed is 100 (or omitted) and target_bpm is the target. A pass counts only at or above the heard target tempo AND (unless Free Play) at or above the accuracy target. WARM-UP (optional, per item): warmup_ladder sets the ramp, goal_is_warmup makes finishing the ramp the item's goal for the day, and consecutive makes target_passes a streak inside one sitting. Two refusals to know about: goal_is_warmup cannot be combined with is_free_play (a warm-up item needs an accuracy target and free play forbids one), and goal_is_warmup is refused when the range resolves to NO ramp — the item's own, then the snippet's, then the song's, then the app default, where an empty array at any level stops the chain. Use played measure numbers in all text. day_note and song_note are shown to Alex in the app; internal_notes and review_instructions are Claude-only. review_instructions tell the daily review job, in plain language, when to post a review note. " + SAM_DATA_RULES,
      inputSchema: {
        day_note: z.string().optional().describe("VISIBLE on the Sam tab: the day's goal in one short line."),
        internal_notes: z.string().optional().describe("Claude only: reasoning behind the plan."),
        review_instructions: z.string().describe("Required. Claude only: when the daily review job should post a review note."),
        songs: z
          .array(
            z.object({
              song_id: z.string().describe("UUID of the song"),
              song_note: z.string().optional().describe("VISIBLE in the player: the song goal, played measure numbers."),
              internal_notes: z.string().optional().describe("Claude only."),
              items: z
                .array(
                  z.object({
                    snippet_id: z.string().optional().describe("UUID of a snippet of this song. Omit for the whole song. The same range may appear in more than one item."),
                    position: z.number().optional().describe("Plan-wide checklist position, 1 = first. Give it on every item or on none; no two alike."),
                    is_free_play: z.boolean().optional().describe("Optional Free Play item: tempo target, no accuracy target. Default false."),
                    target_bpm: z.number().optional().describe("Tempo-box BPM. Required unless Free Play. Songs with audio: must equal default_bpm."),
                    target_playback_speed: z.number().optional().describe("Speed percent, default 100. Songs without audio: must be 100."),
                    target_passes: z.number().describe("Qualifying passes needed today."),
                    accuracy_target: z.number().optional().describe("1-100. Required unless Free Play; forbidden for Free Play."),
                    instruction: z.string().optional().describe("VISIBLE: one short line, e.g. 'Count out loud.'"),
                    warmup_ladder: z
                      .array(
                        z.object({
                          target_percent: z.number().describe("Percent of this item's target tempo, 10-100 whole. The last rung must be 100."),
                          accuracy_target: z.number().nullable().describe("Accuracy this rung demands, 1-100, or null to use the item's own accuracy_target."),
                          target_passes: z.number().describe("Good passes needed before the tempo goes up. 1 or more."),
                          consecutive: z.boolean().describe("true = the passes must be in a row; a stop or pause resets the count."),
                        }),
                      )
                      .optional()
                      .describe(
                        "Optional. A ramp for this item, overriding the snippet's and the song's for as long as this plan is active: a couple of passes at 70% of target, then 85%, then target. 2 to 6 rungs, ascending, the last one 100. Omit it and the item uses the snippet's ramp, then the song's, then the app default. Pass [] for no warm-up on this item.",
                      ),
                    goal_is_warmup: z
                      .boolean()
                      .optional()
                      .describe(
                        "Optional, default false. true = finishing the warm-up ramp IS the work for the day, instead of reaching target_passes at tempo. Use it when the week's goal is the ramp itself — getting a passage he cannot play cold up to tempo at all. Refused with is_free_play, and refused when no ramp applies to the range.",
                      ),
                    consecutive: z
                      .boolean()
                      .optional()
                      .describe(
                        "Optional, default false. true = the target_passes must come IN A ROW inside one sitting, with no bad pass between them; stopping or pausing starts the count again. false (the default) counts good passes cumulatively across the Pacific day, which is how every item has always worked.",
                      ),
                  }),
                )
                .optional()
                .describe("Checklist items for this song, in order. May be empty (song note only)."),
            }),
          )
          .describe("Songs in plan order, each with its items."),
        confirmed: z
          .boolean()
          .optional()
          .describe("Tier-3 gate. Omit on the first call to get the proposal; set to true only after Alex approves it."),
      },
    },
    async (args) => runToolForMcp(createSamPracticePlanTool, args, token),
  );

  server.registerTool(
    "update_sam_plan_review_note",
    {
      title: "Update SAM Plan Review Note",
      description:
        "Write the review note on the ACTIVE practice plan, once, when its review_instructions are met — the signal that a plan conversation is due. Refuses a superseded plan. NEVER overwrites: if the plan already has a review note, nothing is written and the result is { already_noted: true, review_note, review_noted_at } with the existing note. Otherwise returns { already_noted: false, plan_id, review_note, review_noted_at }. Skipped items alone are never a reason for a note. Tier 2. " + SAM_DATA_RULES,
      inputSchema: {
        plan_id: z.string().describe("UUID of the active plan"),
        review_note: z.string().describe("The note: what was observed and why a new plan is due. Non-empty."),
      },
    },
    async (args) => runToolForMcp(updateSamPlanReviewNoteTool, args, token),
  );

  server.registerTool(
    "update_sam_song_goal",
    {
      title: "Update SAM Song Goal",
      description:
        "Set or confirm a song's goal tempo, always with Alex's agreement. Pass song_id plus EXACTLY ONE of: goal_bpm (songs WITHOUT audio only; speed is set to 100), goal_playback_speed (songs WITH audio only; goal_bpm is held at the song's default_bpm, the scroll-sync calibration), or confirm_only: true (mark the current goal as a real target, applying the same rule). The wrong field for the song's audio state is a validation error that says which field to use. Every write sets goal_set_at = now, which is what makes a goal confirmed; a goal with null goal_set_at is a placeholder. Tier 3: the first call (without confirmed) writes nothing and returns a `proposal` with the song title, current heard goal and whether it is a placeholder, and the new heard goal. Returns the updated song goal fields. " + SAM_DATA_RULES,
      inputSchema: {
        song_id: z.string().describe("UUID of the song"),
        goal_bpm: z.number().optional().describe("New goal BPM. Songs without audio only."),
        goal_playback_speed: z.number().optional().describe("New goal speed percent. Songs with audio only."),
        warmup_ladder: z
          .array(
            z.object({
              target_percent: z.number().describe("Percent of the TARGET tempo for this rung, 10-100 whole. The last rung must be 100."),
              accuracy_target: z.number().nullable().describe("Accuracy this rung demands, 1-100, or null to use the plan item's own target (85% off plan)."),
              target_passes: z.number().describe("Good passes needed before the tempo goes up. 1 or more."),
              consecutive: z.boolean().describe("true = the passes must be in a row without a failure between them; a stop or pause resets the count."),
            }),
          )
          .optional()
          .describe(
            "Optional. The song's default warm-up ramp, used by every range of it that has none of its own — because a rung is a percentage OF this goal, the two belong together. Pass [] for no warm-up anywhere in this song. Sending this alone changes only the ramp and leaves the goal tempo and its confirmation untouched.",
          ),
        confirm_only: z.boolean().optional().describe("true = confirm the current goal as a real target without changing it (beyond applying the audio rule)."),
        confirmed: z
          .boolean()
          .optional()
          .describe("Tier-3 gate. Omit on the first call to get the proposal; set to true only after Alex approves it."),
      },
    },
    async (args) => runToolForMcp(updateSamSongGoalTool, args, token),
  );

  server.registerTool(
    "create_sam_goal",
    {
      title: "Create SAM Goal",
      description:
        "Add a learning goal: a song to learn, a technique, or a chord progression. Status defaults to someday; done sets completed_at. Returns the goal with song_title. Tier 1. " + SAM_DATA_RULES,
      inputSchema: {
        title: z.string().describe("e.g. 'Play Someone Like You start to finish'"),
        kind: z.enum(["song", "technique", "progression"]).describe("What kind of goal"),
        status: z.enum(["someday", "active", "done", "dropped"]).optional().describe("Default someday"),
        song_id: z.string().optional().describe("UUID of the song this goal is about"),
        notes: z.string().optional().describe("Free text"),
      },
    },
    async (args) => runToolForMcp(createSamGoalTool, args, token),
  );

  server.registerTool(
    "update_sam_goal",
    {
      title: "Update SAM Goal",
      description:
        "Change a learning goal: goal_id plus at least one of title, status, song_id (null unlinks), notes. Changing status to done sets completed_at; changing it away from done clears completed_at. There is no delete — use status dropped. Returns the goal with song_title. Tier 2. " + SAM_DATA_RULES,
      inputSchema: {
        goal_id: z.string().describe("UUID of the goal"),
        title: z.string().optional().describe("New title"),
        status: z.enum(["someday", "active", "done", "dropped"]).optional().describe("New status"),
        song_id: z.string().nullable().optional().describe("UUID of the song to link, or null to unlink"),
        notes: z.string().optional().describe("New notes (replaces the old)"),
      },
    },
    async (args) => runToolForMcp(updateSamGoalTool, args, token),
  );

  server.registerTool(
    "create_sam_snippet",
    {
      title: "Create SAM Snippet",
      description:
        "Find or create the SAM snippet for a measure range of one song, exactly as the app's Save New does, and return it. The returned `id` is the `snippet_id` to use in create_sam_practice_plan. " +
        "INTENDED FLOW: Alex approves a plan in conversation; Claude creates any snippets the plan needs with this tool; then Claude calls create_sam_practice_plan with their ids. " +
        "SAFE TO REPEAT, NEVER DUPLICATES: a snippet is its song + start_measure + end_measure + rest_measures + hand_mode. If a live snippet already matches, it is returned unchanged (created: false, restored: false); if only an archived one matches, it is restored with its original id and history (restored: true); only otherwise is a new one inserted (created: true). " +
        "MEASURE NUMBERS ARE PLAYED NUMBERS (repeats written out) — the numbers get_sam_song_measures and the score use; end_measure may not pass the song's last measure. " +
        "A new snippet gets the app's standard title (e.g. 'Measures 17-17 RH No Rest') and stores only its hand mode: tempo, timing window and chord grouping always come from the song's own defaults. " +
        "Refuses an archived or missing song, or a song with no measures. Tier 1. " + SAM_DATA_RULES,
      inputSchema: {
        song_id: z.string().describe("UUID of the song"),
        start_measure: z.number().describe("First measure (played number), 1 or more"),
        end_measure: z.number().describe("Last measure (played number), not before start_measure and not past the song's last measure"),
        hand_mode: z.enum(["both", "lh", "rh"]).optional().describe("Which hand is scored. Default 'both'."),
        warmup_ladder: z
          .array(
            z.object({
              target_percent: z.number().describe("Percent of the TARGET tempo for this rung, 10-100 whole. The last rung must be 100."),
              accuracy_target: z.number().nullable().describe("Accuracy this rung demands, 1-100, or null to use the plan item's own target (85% off plan)."),
              target_passes: z.number().describe("Good passes needed before the tempo goes up. 1 or more."),
              consecutive: z.boolean().describe("true = the passes must be in a row without a failure between them; a stop or pause resets the count."),
            }),
          )
          .optional()
          .describe(
            "Optional. A ramp for working this passage up to tempo: a couple of passes at 70% of the target, then 85%, then target, before it counts. 2 to 6 rungs, ascending, the last one 100. Omit it and this passage uses the song's ramp, or the app default. Pass [] to say this passage should never warm up. Only settable when the snippet is CREATED — this tool finds or creates, it does not edit, so change an existing passage's ramp in the app's snippet panel.",
          ),
        rest_measures: z.number().optional().describe("Silent measures between loop repetitions, 0 or more. Default 0."),
      },
    },
    async (args) => runToolForMcp(createSamSnippetTool, args, token),
  );

  server.registerTool(
    "get_sam_measure_stats",
    {
      title: "Get SAM Measure Stats",
      description:
        "Per-measure practice telemetry for one song: which measures are missed, whether they are played early or late, and what is being hit instead. Reads sam_session_events (one row per beat per attempt). " +
        "PER MEASURE: attempts (scored beats), TWO HIT RATES (below), counts of hit/miss/partial/extra, mean and median timing offset split into ENTRY and MID-PHRASE (below), how many sessions, Pacific days and LOOP ITERATIONS contributed (so heavy drilling on one bar is visible rather than silently dominating), and recurring wrong notes. Measure numbers are PLAYED numbers with the printed number (sam_song_measures.source_measure) alongside, since repeats make them differ. " +
        "⚠️ THREE HIT RATES, THREE DIFFERENT QUESTIONS, NEVER INTERCHANGEABLE. `hit_rate_all` = \"how did it go overall\", counting every loop iteration. `hit_rate_attempted` = \"how did it go when he played\", excluding `sat_out_iterations` — cycles where EVERY beat of the measure was a miss with nothing struck at all, which is what a loop left running while he resets his hands records. `hit_rate_settled` = \"IS THIS BAR HARD\", excluding the FIRST ATTEMPT OF EACH SITTING as well: a cold first run dominates the pooled average on a short snippet, which is why m26 read 78% off passes that actually ran 29, 94, 94, 100, 100, 100, 100. All three are true. weakest_measures ranks on hit_rate_settled where there are enough settled beats and on hit_rate_attempted otherwise, and every row says which under `ranked_on`. Never quote hit_rate_all without sat_out_iterations beside it. " +
        "WRONG NOTES come from `extra` rows (a keystroke that matched no beat) and from the pitches carried on `miss` rows (a wrong attempt AT a beat), counting ONLY pitches the beat did NOT expect — a failing chord records every key struck, the correct ones included, and those are the part he got right. THE UNIT IS THE PASS AND THE SITTING: each pitch carries `passes` (distinct session plus loop iteration), `sessions` and `days`, counted once per pitch per pass, so hammering one key is one occurrence and one fumble is never counted twice. A pitch is HEADLINED in recurring_wrong_notes only when it appears in at least 3 distinct passes AND at least 2 distinct SITTINGS — several passes can be one minute of drilling, so separate sittings are what make it a pattern rather than one bad run. Everything below that bar stays visible in each measure's `all_wrong_notes` with its raw counts. " +
        "TIED-OVER NOTES ARE NOT MISTAKES: a note tied into a bar is sounding but never struck, so the score never asks him to play it. Playing a snippet that begins mid-phrase he strikes those notes to place his hand — Autumn Leaves m15 listed D3 and F#3 in about 50 passes each on exactly this. Pitches tied into a bar (tie \"end\" OR \"both\", judged PER NOTE so a chord holding a tied note under a freshly struck one works) now count as expected: they are neither wrong notes nor extras, and are reported separately as `tied_in_strikes`. " +
        "⚠️ THE WRONG-NOTE LIST IS ONLY AS GOOD AS THESE RULES, and every pattern investigated so far has turned out to be a MEASUREMENT ARTEFACT rather than a real mistake. It depends on three fixes: (1) only pitches the beat did not expect are counted, so a failed chord no longer lists the notes he got right; (2) pitches tied into a bar are treated as expected; (3) the count is distinct passes AND distinct sittings, not rows. CHECK ANY PATTERN AGAINST THE SCORE before reporting it as a mistake. " +
        "ENTRY VERSUS MID-PHRASE TIMING: coming in after a rest or a loop restart is a different skill from playing inside a phrase, and the two run at very different offsets (live evidence: 120–225 ms late on entries, near zero mid-phrase), so mixing them corrupts both numbers. A beat is an ENTRY when it is the first struck beat of a pass or its previous struck beat sat two or more measures back. `most_late` and `most_early` rank on MID-PHRASE beats alone, because ranked on everything they simply find the bars he enters on. `most_early` is EMPTY when no measure had a positive mean offset, rather than showing the least late one. " +
        "MEASUREMENT FLOOR: offsets are quantised by the animation frame that reads the clock, about 17 ms at 60 Hz, so an interval spread or a difference between measures under roughly 20 ms is measurement noise and must not be reported as a finding. " +
        "⚠️ TIMING: MEAN OFFSET IS CALIBRATION PLUS ERROR — MIDI and audio latency, where the eye aims against the scrolling line, and genuine rushing, all added together. A constant offset shifts every note equally, so a large mean offset is NOT evidence of bad playing on its own. What isolates the error is `interval_ratio` (the gaps between struck notes against the gaps the score asks for: below 1 = genuinely faster than the tempo, above 1 = slower, and a constant offset cancels out) and `drift` (offset last third minus first third of a pass, which a constant offset cannot produce). Intervals are taken only between beats that were both struck, adjacent in the sequence — a miss breaks the chain — and inside one measure and one loop iteration, so no barline, repeat or time signature enters the arithmetic; sessions whose tempo moved mid-sitting are excluded and counted under `timing.skipped`. " +
        "SCOPE: sessions with no MIDI and zero-note sessions are excluded; WARM-UP SITTINGS ARE EXCLUDED BY DEFAULT — a warm-up ladder plays a passage at 70% of target before it plays it at target, and a bar hit cleanly at 70% is not evidence that it is clean at tempo, so mixing them would quietly make the passage look easier than it is. A sitting is dropped when it contains a warm-up pass heard BELOW the song's confirmed goal tempo (or, with no confirmed goal, below the top rung), and the count appears as `sessions.excluded.warmup_below_target`. The unit is the SITTING and not the pass, because this tool reads per-beat events whose loop counter restarts every time the ladder changes tempo — a 70% pass and a 100% pass in the same sitting cannot be told apart. Pass include_warmup: true to read them anyway, which is the right call when the question is about the warm-up itself rather than about playing at tempo; `extra` rows never count toward attempts or hit rate; a snippet or measure-range filter also drops rows outside that range — because the rest measures a loop appends can take numbers belonging to real measures — and reports how many under `range.rows_outside_range`. The most recent 30 eligible sessions are read. " +
        "The session windows are reported, and the result says plainly when they differ — accuracy is not comparable across different matching windows. Tier 1, read-only. " + SAM_SCORING_RULES,
      inputSchema: {
        song_id: z.string().describe("UUID of the song"),
        start_measure: z.number().optional().describe("First measure (played number) to include"),
        end_measure: z.number().optional().describe("Last measure (played number) to include"),
        snippet_id: z.string().optional().describe("Only sessions practising this snippet, and only rows inside its measure range"),
        date_from: z.string().optional().describe("Pacific date YYYY-MM-DD, inclusive"),
        date_to: z.string().optional().describe("Pacific date YYYY-MM-DD, inclusive"),
        limit: z.number().optional().describe("Max measures returned (default 20, cap 50)"),
        include_warmup: z
          .boolean()
          .optional()
          .describe(
            "Default false. Keep the warm-up sittings in — those where a ladder played the passage below its target tempo. Only do this when the question is about the warm-up itself; for 'is this bar hard at tempo', leaving it out is the answer you want.",
          ),
      },
    },
    async (args) => runToolForMcp(getSamMeasureStatsTool, args, token),
  );

  server.registerTool(
    "get_sam_lyric_workspace",
    {
      title: "Get SAM Lyric Workspace",
      description:
        "Get the current lyric placement workspace — returns the next block of measures that need lyrics and the next batch of unplaced syllables. Designed for the iterative lyric placement workflow.",
      inputSchema: {
        song_id: z.string().describe("UUID of the song"),
        batch_size: z.number().optional().describe("Number of measures to return (default 8)"),
      },
    },
    async (args) => runToolForMcp(getSamLyricWorkspaceTool, args, token),
  );

  server.registerTool(
    "place_sam_lyrics",
    {
      title: "Place SAM Lyrics",
      description:
        "Place syllables onto specific notes in a song. Validates monotonic ordering and RH index bounds. Triggers recompilation.",
      inputSchema: {
        song_id: z.string().describe("UUID of the song"),
        starting_word_order: z.number().describe("First word_order being placed (must be the next unplaced syllable)"),
        placements: z.array(z.array(z.number()).length(2)).describe("Array of [measure_num, rh_index] pairs"),
      },
    },
    async (args) => runToolForMcp(placeSamLyricsTool, args, token),
  );

  server.registerTool(
    "update_sam_song_measures",
    {
      title: "Update SAM Song Measures",
      description:
        "Update metadata fields on song measures. Can set chord, section, and audio_offset_ms. CANNOT modify rh, lh, or time_signature.",
      inputSchema: {
        song_id: z.string().describe("UUID of the song"),
        updates: z.array(z.object({
          measure_num: z.number().describe("Measure number to update"),
          chord: z.string().optional().describe("Chord symbol (e.g. 'Am', 'G7')"),
          section: z.string().optional().describe("Section label (e.g. 'Verse 1', 'Chorus')"),
          audio_offset_ms: z.number().optional().describe("Audio file timestamp for this measure (ms)"),
        })).describe("Array of measure updates"),
      },
    },
    async (args) => runToolForMcp(updateSamSongMeasuresTool, args, token),
  );

  server.registerTool(
    "load_sam_lyrics",
    {
      title: "Load SAM Lyrics",
      description:
        "Load pre-split syllables for a song. Inserts rows into sam_song_lyrics with word_order assigned. All rows start unplaced (measure_num and rh_index are NULL). Use replace=true to clear existing lyrics first.",
      inputSchema: {
        song_id: z.string().describe("UUID of the song"),
        syllables: z.array(z.string()).describe("Pre-split syllables in order, e.g. ['Nev-', 'er', 'mind']"),
        replace: z.boolean().optional().describe("If true, delete existing lyrics first (default false)"),
      },
    },
    async (args) => runToolForMcp(loadSamLyricsTool, args, token),
  );

  server.registerTool(
    "create_sam_song",
    {
      title: "Create SAM Song",
      description:
        "Create an empty SAM song row (no notation). Use this before append_sam_measures to lay down a song shell — title, artist, key, time signature, default BPM, goal tempo, and lineage (song_type, parent_song_id, difficulty_tier, generation_notes). GOAL TEMPO: pass goalBpm (and optionally goalPlaybackSpeed) only when a goal is actually known. When goalBpm is omitted, a simplified song inherits its parent's goal pair, and any other song gets goal_bpm = its default BPM (set by the database). This tool does NOT write any measures; call append_sam_measures afterward, and it cannot edit an existing song's goal. Tier 3 — requires `confirmed: true` in args to actually write.",
      inputSchema: {
        title: z.string().describe("Song title (required)"),
        songType: z
          .enum(["original", "simplified", "drill"])
          .describe(
            "Kind of song. 'original' = standalone piece. 'simplified' = easier variant of a parent (parentSongId required). 'drill' = practice exercise; parent optional."
          ),
        artist: z.string().optional().describe("Composer or arranger. Optional."),
        parentSongId: z
          .string()
          .optional()
          .describe(
            "UUID of the parent song. Required when songType='simplified'; allowed for 'drill'; ignored for 'original'."
          ),
        difficultyTier: z
          .number()
          .int()
          .min(1)
          .max(9)
          .optional()
          .describe("1-9. Only meaningful when songType='simplified'."),
        generationNotes: z
          .record(z.unknown())
          .optional()
          .describe(
            "Free-form JSON receipt of how / why this song was generated. For human reading; not source for a build step."
          ),
        key: z.string().optional().describe("Key signature, e.g. 'C major', 'A minor'."),
        timeSignature: z
          .string()
          .optional()
          .describe("Song-level default in 'N/M' form, e.g. '4/4'. Per-measure timeSignature overrides."),
        defaultBpm: z.number().optional().describe("Default tempo. Defaults to 68."),
        goalBpm: z
          .number()
          .int()
          .positive()
          .optional()
          .describe(
            "Goal tempo in tempo-box units (quarter notes per minute). Separate from defaultBpm, which is only the load tempo. Omit unless a goal is actually known: a simplified song then inherits its parent's goal, anything else gets its default BPM."
          ),
        goalPlaybackSpeed: z
          .number()
          .int()
          .positive()
          .optional()
          .describe(
            "Playback speed percent paired with goalBpm (100 = full speed). Only used when goalBpm is given; defaults to 100."
          ),
        confirmed: z
          .boolean()
          .optional()
          .describe("Tier-3 gate. Set to true on the second call to actually write. Omit / false on the first call to see a proposal."),
      },
    },
    async (args) => runToolForMcp(createSamSongTool, args, token),
  );

  server.registerTool(
    "append_sam_measures",
    {
      title: "Append SAM Measures",
      description:
        "Append validated measures to an existing SAM song's sam_song_measures rows. Continues numbering from max(number) for that song; sets measures_edited_at (leaves measures_compiled_at NULL so the React app recompiles the blob from rows on next open). This is the ONLY MCP tool that writes rh/lh notation — update_sam_song_measures is metadata-only (chord, section, audio offset) and cannot touch notation. Each measure is validated against the shared JSON Schema (structural) plus midi/name agreement and duration-sum-per-hand (semantic); the entire batch is rejected on any failure. Per-call cap: 100 measures — larger batches are truncated with a NOTE. Tier 3 — requires `confirmed: true` in args to actually write.",
      inputSchema: {
        songId: z.string().describe("UUID of the song to append to."),
        measures: z
          .array(z.record(z.unknown()))
          .describe(
            "Array of Measure objects per docs/technical-spec-sam-drills-and-lineage.md §4: each has rh[], lh[], timeSignature {beats, beatType}, plus optional number, chord, section, audioOffsetMs. Voice events use VexFlow duration tokens (w/h/q/8/16/32 + optional 'd' per dot); notes have midi + name that must agree; [] on notes means a rest. No `beats[]` (legacy); no inline `lyric` (lyrics live in sam_song_lyrics)."
          ),
        confirmed: z
          .boolean()
          .optional()
          .describe("Tier-3 gate. Set to true on the second call to actually write. Omit / false on the first call to see a proposal."),
      },
    },
    async (args) => runToolForMcp(appendSamMeasuresTool, args, token),
  );

  // --- DJ courier (spec §2) -------------------------------------------------

  server.registerTool(
    "record_dj_plays",
    {
      title: "Record DJ Plays",
      description:
        "Write listening history to the durable record: upserts dj_tracks and inserts dj_plays in ONE call. Pass the plays exactly as `get_dj_history` returned them (mapping `artists` to an array of names and `album` to its name string) plus a top-level `poll_date` — the handler derives match_key, played_on and precision server-side so grouping stays identical across every import path. IMPORTANT: the poll can only write the PRECISE buckets 'Today' and 'Yesterday'; 'This week' and 'Last week' are REJECTED, because they resolve to a date relative to poll_date and that date moves every day, so the same play would re-insert under a new one. Read the coarse buckets for gap detection and import older history from Takeout, which carries real timestamps. dj_tracks is INSERT-ONLY: a re-poll of a known track changes nothing and can never clobber hand-curated canonical grouping. Deduping is a database guarantee, not arithmetic — the unique index on (user_id, track_id, played_on, occurrence, source) absorbs rows already held, so re-running the same sync inserts zero rows. Note occurrence will always be 1 from polling: YouTube's feed carries one entry per track per bucket, so repeats do not stack and play counts are NOT obtainable this way. Returns counts plus `canonical_links` for review. NOTE `albums_discarded` is a POLICY counter, not a filter-quality signal: the poll discards EVERY album unconditionally, so this simply equals the number of submitted plays that carried one. It tells you how much album data was dropped; it can never indicate whether the rule is working. Per-call cap 500 plays; over that the call is REJECTED rather than truncated, because a silently-dropped tail would be stamped as a successful run. Tier 1.",
      inputSchema: {
        plays: z
          .array(z.record(z.unknown()))
          .describe(
            "Array of plays. Each: video_id (required), title (required), artists (string[] — the FIRST is used for match_key, the rest are stored), album, duration_seconds, occurrence (default 1), and EITHER played_bucket ('Today'|'Yesterday'|'This week'|'Last week', needing poll_date) OR an explicit played_on (YYYY-MM-DD) + precision ('exact'|'day'|'week'|'fortnight') for Takeout/manual rows.",
          ),
        poll_date: z
          .string()
          .optional()
          .describe(
            "YYYY-MM-DD, the local date the poll ran. Required when any play uses played_bucket. Coarse buckets resolve against it: 'This week' → poll_date − 2 days, 'Last week' → − 9, skewed to the recent end of the bucket deliberately (spec §4.2).",
          ),
        source: z
          .enum(["poll", "takeout", "manual"])
          .optional()
          .describe("Provenance of these rows. Defaults to 'poll'. Part of the dedupe key."),
      },
    },
    async (args) => runToolForMcp(recordDjPlaysTool, args, token),
  );

  server.registerTool(
    "create_platform_run",
    {
      title: "Create Platform Run",
      description:
        "Stamp one attempted job run — scheduled or on-demand — in platform_runs. Append-only. Call this on EVERY run including failures: a poll that could not reach YouTube still writes status 'failed' or 'auth_expired', and that row is what staleness detection and the phase-6 failure tests read. Absence of a row is the only signal for both 'the task never fired' and 'it fired but could not reach Supabase', so a missing stamp is indistinguishable from a missing run. Tier 1.",
      inputSchema: {
        app: z.string().describe("Which app this job belongs to: an app id from get_apps, e.g. 'dj' or 'drive_mix'. An unknown id is refused."),
        job: z.string().describe("Job name, e.g. 'daily_history_sync'. Stable across runs — staleness queries group on it."),
        executor: z.enum(["workshop", "claude", "alfred"]).describe("Who actually ran it. Different executors fail in different ways."),
        status: RUN_STATUS
          .describe("'running' = OPEN: stamp this BEFORE the work starts so a task that dies mid-flight leaves a trace; only update_platform_run can move a run out of it, and an open run may not carry finished_at or coverage. 'partial' = ran and wrote something but not everything. 'auth_expired' is separate because it is the one status with a human remedy rather than a retry."),
        host: z.string().optional().describe("Which host ran it, e.g. 'desktop' or 'surface'."),
        started_at: z.string().optional().describe("ISO timestamp of when the run BEGAN. Pass this to get a real duration — record it before the work starts. Omitted, it defaults to the same instant as finished_at (duration zero), because a run whose start is unknown should not report a made-up interval."),
        finished_at: z.string().optional().describe("ISO timestamp. Defaults to now. Must not be earlier than started_at — the call is rejected if it is."),
        covered_from: z.string().optional().describe("YYYY-MM-DD — earliest date this run covered. Compared against the previous run to detect a lost window."),
        covered_to: z.string().optional().describe("YYYY-MM-DD — latest date this run covered."),
        details: z.record(z.unknown()).optional().describe("Free-form JSON receipt, e.g. row counts, page_full, buckets seen."),
        error_message: z.string().optional().describe("What broke, when status is not 'ok'."),
        notified_at: z.string().optional().describe("ISO timestamp set once the failure has been surfaced to the human. Stops one broken credential minting an identical inbox item every day."),
      },
    },
    async (args) => runToolForMcp(createPlatformRunTool, args, token),
  );

  server.registerTool(
    "get_platform_runs",
    {
      title: "Get Platform Runs",
      description:
        "Read the job run log, most recent first. The gap-detection read: call with app, job and status 'ok', limit 1 to get the newest successful run, then backfill anything between its covered_to and today. Also the staleness and failure-triage read. Tier 1.",
      inputSchema: {
        app: z.string().optional().describe("Filter to one app: an app id from get_apps."),
        job: z.string().optional().describe("Filter to one job name."),
        status: RUN_STATUS.optional().describe("Filter by outcome. Use 'ok' for gap detection; use 'running' to find ORPHANS - runs that opened and never closed because the task died mid-flight. Nothing closes those automatically."),
        unnotified_only: z.boolean().optional().describe("Only runs whose failure has not yet been surfaced (notified_at is null)."),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows (default 20, cap 50)."),
      },
    },
    async (args) => runToolForMcp(getPlatformRunsTool, args, token),
  );

  server.registerTool(
    "record_dj_playlist",
    {
      title: "Record DJ Playlist",
      description:
        "Record a managed playlist and its membership: writes dj_playlists and dj_playlist_tracks in ONE call, resolving every video_id to a dj_tracks row server-side (creating tracks and canonical groupings as needed, via the same shared resolver record_dj_plays uses). Re-recording the same yt_playlist_id UPDATES it — that is how the yt_set_video_id cache gets refreshed, which any later move or remove depends on. A track may hold one row per ZONE, so the same song legitimately appears in both cram and body; twice in the same zone is rejected. Rendered YouTube order is every cram row by position, then every body row by position. " +
        "⚠️ OMITTING A FIELD AND PASSING IT AS NULL ARE DIFFERENT INSTRUCTIONS. Omit `concert_id` or `description` and the stored value is left ALONE; pass either explicitly as null to CLEAR it. Omit `tracks` (or send an empty array) and membership is left alone entirely — the response says `membership_mode: \"untouched\"` rather than reporting 0 rows written, because 'nothing to do' and 'nothing given' are different answers. " +
        "⚠️ MEMBERSHIP IS UPSERT-ONLY: NOTHING HERE EVER DELETES A ROW, so the recorded body can grow but never shrink. If a track was removed from the YouTube playlist, its row survives and the response reports it as `stale_rows` with a `stale_sample` — reported, never acted on, because silently dropping membership on a re-record is a destructive side effect and this is a tier-2 tool. Reconcile deliberately. Tier 2.",
      inputSchema: {
        yt_playlist_id: z.string().describe("YouTube's playlist id, from create_dj_playlist or get_dj_playlists."),
        name: z.string().describe("Playlist name."),
        kind: z.enum(["concert", "artist", "jazz", "discovery", "utility"]).describe("Only 'concert' has a setlist body and a cram block; the others are flat. `kind` decides how much of DJ applies: concert gets the weekly setlist diff and cram list; artist/jazz/discovery get engagement metrics and occasional proposals; utility gets metrics ONLY and is never proposed against — running, yoga, massage, sleep, party and soundtrack playlists. ⚠️ Do not file an activity playlist as 'discovery' to avoid picking: discovery is the category DJ uses to FIND NEW ARTISTS, and filling it with running playlists makes that signal wrong rather than weak."),
        concert_id: z.string().optional().describe("UUID from create_dj_concert. Only allowed when kind is 'concert'."),
        description: z.string().optional().describe("Optional description."),
        cram_cap: z.number().optional().describe("Max songs in the cram block. Defaults to 8 — past roughly that, cram stops focusing attention and becomes the playlist again."),
        tracks: z
          .array(z.record(z.unknown()))
          .optional()
          .describe(
            "Membership. Each: video_id, title, artists (string[]), album, duration_seconds, role ('body'|'cram'), position (integer, ordering WITHIN the zone), yt_set_video_id (from a fresh contents read — a cache, refresh it), added_reason ('new_setlist'|'neglected'|'manual'|'import')."
          ),
      },
    },
    async (args) => runToolForMcp(recordDjPlaylistTool, args, token),
  );

  server.registerTool(
    "create_dj_concert",
    {
      title: "Create DJ Concert",
      description:
        "Create a concert row covering the whole pipeline from screening to attended. The artist is resolved BY NAME and created if unknown — dj_concerts.artist_id is NOT NULL with ON DELETE RESTRICT, so a concert cannot exist without one, and sequencing that is not the caller's problem. Leave ends_on null for a single night; fill it for a residency, where the run is starts_on..ends_on. " +
        "⚠️ A CONCERT ROW DOES NOT NEED A PLAYLIST, AND DOES NOT NEED A DATE. `starts_on` is optional: omit it for history whose date is lost, or for an undated 'screening' row, which is a standing watchlist entry — an act worth seeing whenever they tour. Only 'interested' and 'committed' require a date, because only those mean a specific show. Undated rows are inert for past/upcoming filters by construction, so they cannot land wrongly in either. Tier 2.",
      inputSchema: {
        artist_name: z.string().describe("Artist name. Matched exactly against dj_artists, created if absent."),
        artist_tags: z.array(z.string()).optional().describe("Only used when the artist is newly created. Era and genre descriptors for discovery, e.g. ['90s','alt-rock']."),
        starts_on: z.string().optional().describe("YYYY-MM-DD. First (or only) night. OPTIONAL: omit it for a show whose date is not known — either history whose date is lost, or an undated 'screening' row, which is a standing watchlist entry meaning an act worth seeing whenever they tour. ⚠️ NEVER pass an approximate date to fill the gap: once written, a guessed date is indistinguishable from a checked one, and undated rows are handled correctly everywhere by design."),
        ends_on: z.string().optional().describe("YYYY-MM-DD. Null for a single night; set for a residency."),
        status: z
          .enum(["screening", "interested", "committed", "attended", "missed", "rejected"])
          .describe("screening = deciding whether it is worth going — WITH a date that is a specific show, WITHOUT one it is a standing watchlist entry for an act worth seeing whenever they tour. interested = want to, not committed. committed = going. attended = went. missed = did NOT go but still want to see them. rejected = not for me. ⚠️ 'interested' and 'committed' both mean a SPECIFIC show and are REFUSED without `starts_on`; if you do not know the date, the accurate status is 'screening', not a guessed date."),
        tour_name: z.string().optional().describe("e.g. 'WEEZER: The Gathering'."),
        venue_id: z.string().optional().describe("UUID of an existing dj_venues row. There is no venue-creation tool yet — put the location in `notes` until there is."),
        notes: z.string().optional().describe("Free text about this show."),
      },
    },
    async (args) => runToolForMcp(createDjConcertTool, args, token),
  );

  server.registerTool(
    "get_dj_concerts",
    {
      title: "Get DJ Concerts",
      description:
        "Read concert rows — the pipeline from screening through to what happened. Three modes. `list` filters by status, artist, date range, or `undated: true`. `needs_status` returns shows whose date has PASSED while the status still says undecided (screening/interested/committed) — 'did you go?'. `undecided` returns UNDATED screening rows with their playlist engagement joined — 'still interested?'. " +
        "Each row carries `artist_name` joined in, `when` (past | upcoming | undated), `days_until`, and `decision_pending` so callers do not redo date maths. " +
        "🛑 THREE DIFFERENT QUESTIONS SHARE THE WORD 'screening' AND MERGING THEM IS THE DOCUMENTED FAILURE (§12.8). `needs_status`: the date passed, did you go. `undecided`: no date at all, a standing watchlist entry nobody ever ruled on — Oasis and Black Eyed Peas are the live cases, and neither appears in any other mode. `decision_pending: true`: a DATED screening row still AHEAD, which belongs in the upcoming-concerts section rather than the watchlist because it is a show he is probably going to. Smashing Pumpkins (2026-10-30, screening, 10 runs in 90 days) is that row, and the first weekly run got it wrong by reading it as a watchlist entry. " +
        "⚠️ `decision_pending` FIRES BEFORE THE DEADLINE AND `needs_status` ONLY AFTER IT. A screening row with a future date is answerable now and unanswerable later; without this field nothing raises it until the day it stops being a question. " +
        "⚠️ `undecided` APPLIES NO THRESHOLD, deliberately — the population is tiny and self-clearing (answering moves the row out of `screening`), so it is ordered by `quiet_for_days` rather than filtered by a cutoff nobody wrote down. " +
        "⚠️ `starts_on` MAY BE NULL, legitimately, in two shapes: a historical show whose date is lost, and an undated 'screening' row. Undated rows are neither past nor upcoming and are excluded from `needs_status` by construction — a watchlist entry is not a show you might have attended. Tier 1, read-only.",
      inputSchema: {
        mode: z.enum(["list", "needs_status", "undecided"]).optional().describe("Defaults to 'list'. 'needs_status' asks 'did you go?' about shows whose date has passed. 'undecided' asks 'still interested?' about undated screening rows, with playlist engagement joined."),
        status: z.union([z.string(), z.array(z.string())]).optional().describe("list: one status or several. screening | interested | committed | attended | missed | rejected."),
        artist_id: z.string().optional().describe("list: filter to one artist."),
        from_date: z.string().optional().describe("list: YYYY-MM-DD, inclusive, on starts_on."),
        to_date: z.string().optional().describe("list: YYYY-MM-DD, inclusive, on starts_on."),
        undated: z.boolean().optional().describe("list: return ONLY rows with no starts_on — the watchlist plus undated history."),
        reviewed_within_days: z.coerce.number().optional().describe("undecided: hide rows confirmed within this many days (default 90). ⚠️ NOT a threshold on interest — §14.17 records that filtering on went_quiet is what made Oasis invisible. This hides rows whose QUESTION HAS BEEN ANSWERED. A row with reviewed_on null has never been asked and always surfaces."),
        limit: z.coerce.number().optional().describe("Max rows (default 20, cap 50)."),
      },
    },
    async (args) => runToolForMcp(getDjConcertsTool, args, token),
  );

  server.registerTool(
    "update_dj_concert",
    {
      title: "Update DJ Concert",
      description:
        "Change an existing concert row: status, dates, tour name, notes, venue. " +
        "⚠️ THIS IS WHAT MAKES §12.8's SECTION 1 REAL. Until 2026-09-01 dj_concerts was write-once through MCP — every row was frozen at the status it was born with, so asking 'did you go?' had nowhere to put the answer. " +
        "Omitting a field leaves it alone; passing it as null clears it. Validity is judged on the RESULTING row, not the patch, because a status change and a date change can arrive in separate calls: 'interested' and 'committed' both mean a specific show and are refused without a `starts_on`. " +
        "⚠️ It will NOT create a row — a typo'd id that silently created a second concert is how a wrong date gets duplicated instead of corrected. " +
        "When a status becomes 'missed' the response carries `feedback_owed`: per the column comment, missed means did NOT go but STILL WANT to see them, and that want is a fact about the ARTIST, so it belongs in a dj_feedback row. This tool surfaces it rather than writing it — a second write smuggled into a status change is one nobody remembers happened. Tier 2.",
      inputSchema: {
        concert_id: z.string().describe("UUID of the concert to change. From get_dj_concerts."),
        status: z.enum(["screening", "interested", "committed", "attended", "missed", "rejected"]).optional().describe("screening = deciding, and undated it is a standing watchlist entry. interested = want to. committed = going. attended = went. missed = did NOT go but still want to see them. rejected = not for me."),
        reviewed: z.boolean().optional().describe("Stamp reviewed_on with today and change NOTHING else — how 'yes, still interested' is recorded for an undated screening row. It counts as a patch on its own, because confirming a watchlist entry is not a status change. The date is set server-side so a review cannot be back-dated to silence a row. After it, get_dj_concerts mode=undecided hides the row for 90 days."),
        starts_on: z.string().optional().describe("YYYY-MM-DD, or null to clear. Required by 'interested' and 'committed'."),
        ends_on: z.string().optional().describe("YYYY-MM-DD, or null. Set only for a residency."),
        tour_name: z.string().optional().describe("e.g. 'WEEZER: The Gathering'."),
        notes: z.string().optional().describe("Free text about this show. The place to put a venue until dj_venues has tools."),
        venue_id: z.string().optional().describe("UUID of an existing dj_venues row."),
      },
    },
    async (args) => runToolForMcp(updateDjConcertTool, args, token),
  );

  server.registerTool(
    "record_dj_feedback",
    {
      title: "Record DJ Feedback",
      description:
        "Append a stated preference about ONE subject — an artist, concert, album, track or venue. " +
        "⚠️ APPEND-ONLY: a changed opinion is a NEW row, never an edit. How Alex feels about something is the newest row, which is why dj_artists deliberately holds no stance column — there is exactly one place that truth lives. " +
        "`sentiment` is love | like | neutral | dislike | curious. 'curious' means WANTING MORE rather than having judged: it is the right one for an act missed live but still wanted, which is the case update_dj_concert flags as `feedback_owed` when a concert becomes 'missed'. " +
        "Exactly one subject id, and at least one of sentiment or note. Tier 1 — an append to an append-only log.",
      inputSchema: {
        artist_id: z.string().optional().describe("Subject: an artist. Exactly one subject."),
        concert_id: z.string().optional().describe("Subject: one night."),
        album_id: z.string().optional().describe("Subject: an album."),
        track_id: z.string().optional().describe("Subject: one track."),
        venue_id: z.string().optional().describe("Subject: a venue."),
        sentiment: z.enum(["love", "like", "neutral", "dislike", "curious"]).optional().describe("'curious' = wanting more rather than having judged."),
        note: z.string().optional().describe("Free text. Required if no sentiment."),
        occurred_on: z.string().optional().describe("YYYY-MM-DD. Defaults to today."),
        source: z.enum(["chat", "weekly_review", "manual", "import"]).optional().describe("Defaults to 'chat'."),
      },
    },
    async (args) => runToolForMcp(recordDjFeedbackTool, args, token),
  );

  server.registerTool(
    "get_dj_albums",
    {
      title: "Get DJ Albums",
      description:
        "Albums with 'how much of this have I heard' computed. The Jazz thread's memory: what has been suggested, accepted, heard, or declined. " +
        "🛑 COVERAGE IS A FRACTION, NEVER A BOOLEAN. Report `tracks_heard / tracks_playable`. Albums are 8-12 tracks and three may have been heard; '3 of 9' needs no caveat and 'unheard: false' needs a paragraph (spec 12.12). " +
        "⚠️ WHEN `tracks_total` EXCEEDS `tracks_playable`, SAY SO. The difference is region-blocked tracks that YouTube gives no videoId for — real tracks that can never match a play. Reporting '7 of 7' on an album whose total is 9 tells him it is finished when two were never checkable. `albums_partly_unmeasurable` counts these. " +
        "⚠️ COUNTS CANONICAL GROUPS, so a play of ANY upload counts: this measures the MUSIC, not the RECORD. It does NOT answer 'have I sat through this album as an album' and would answer that confidently and wrongly. " +
        "⚠️ `status` is QUEUE POSITION, not feeling (that is dj_feedback): proposed | queued | listening | known | dismissed. 'dismissed' means asked and answered NO and must never be proposed again. `suggested_on` is how a later session knows an album was already put forward — the canon lives in these rows, not in the model. Tier 1, read-only.",
      inputSchema: {
        status: z.enum(["proposed", "queued", "listening", "known", "dismissed"]).optional().describe("Filter by queue position. Omit for all."),
        tag: z.string().optional().describe("Filter to albums carrying this tag, e.g. 'canon' or 'latin-jazz'."),
        limit: z.coerce.number().optional().describe("Max albums (default 20, cap 50)."),
      },
    },
    async (args) => runToolForMcp(getDjAlbumsTool, args, token),
  );

  server.registerTool(
    "record_dj_album",
    {
      title: "Record DJ Album",
      description:
        "Record an album and its track list — the Jazz thread's write. Upserts on `yt_album_id` where there is one. " +
        "🛑 THIS WRITE IS THE MEMORY AND IS NOT OPTIONAL. The canon is knowledge the MODEL holds, not something the listening history contains, so a later session can suggest the same album again unless this row exists. A session that suggests without recording has silently broken the thing. " +
        "⚠️ `status` is where the album sits in the QUEUE, never how Alex feels about it (that is record_dj_feedback): proposed | queued | listening | known | dismissed. RECORD A 'dismissed' WHEN HE SAYS NO — without it a declined album is indistinguishable from one never mentioned and comes back every week (spec 11.7). An album can legitimately be tags=['canon'] AND dismissed. " +
        "⚠️ PASS THE FULL TRACK LIST FROM get_dj_album, INCLUDING TRACKS WITH NO video_id. Those are region-blocked: real tracks that lengthen the record and can never match a play. They are stored, counted in `tracks_total` and excluded from `tracks_playable`, which is what keeps the coverage fraction honest — dropping them would make a short album look finished. " +
        "⚠️ Track ids resolve through the SAME shared resolver record_dj_plays uses, creating dj_tracks rows and canonical groupings, so a play of any upload counts toward hearing the album. Tier 2 — it updates existing rows.",
      inputSchema: {
        title: z.string().describe("Album title."),
        artist: z.string().optional().describe("Album artist as a DISPLAY STRING (joined, e.g. 'Miles Davis, John Coltrane'). NOT a foreign key — dj_artists holds mbid-keyed concert acts and jazz musicians do not belong in it (spec 14.1, 14.23)."),
        yt_album_id: z.string().optional().describe("YouTube browseId (MPREb_...), from get_dj_album/get_dj_library_albums. Omit for an album recorded from knowledge before it is resolved — several such rows may coexist."),
        release_year: z.coerce.number().optional().describe("Release year."),
        status: z.enum(["proposed", "queued", "listening", "known", "dismissed"]).optional().describe("🛑 OMIT IT unless the thread is actually SUGGESTING this album. Omitted, it is DERIVED from coverage after the track list is written: every playable track heard -> 'known', otherwise 'queued'. 'proposed' is NEVER derived, because it asserts that a conversation happened — a BOOKMARK was never proposed, it is Alex's own curation. Seeding bookmarks as 'proposed' would claim the thread asked about records it never mentioned, and it would then suggest him albums he already knows. `suggested_on` is stamped server-side when proposed, so a suggestion cannot be back-dated."),
        tags: z.array(z.string()).optional().describe("What KIND of album: 'canon', 'latin-jazz', 'hard-bop'. Category, not decision — the decision is `status`."),
        notes: z.string().optional().describe("Why it was suggested. Free text."),
        tracks: z.array(z.object({
          video_id: z.string().nullable().optional(),
          title: z.string().optional(),
          artist: z.string().nullable().optional(),
          duration_seconds: z.coerce.number().nullable().optional(),
          position: z.coerce.number().optional(),
        })).optional().describe("The full track list from get_dj_album, in order. INCLUDE tracks whose video_id is null."),
      },
    },
    async (args) => runToolForMcp(recordDjAlbumTool, args, token),
  );

  server.registerTool(
    "get_dj_artist_tags",
    {
      title: "Get DJ Artist Tags",
      description:
        "Review the artist tag list — the curated allowlist that Section 3 of the weekly item is built on. Filter by `tag`, `status` or `source`; omit all three to see everything. " +
        "🛑 THIS IS THE ONLY WAY TO SEE A REJECTION. `status: 'rejected'` means an artist was considered and DECLINED, kept on purpose so the weekly item stops proposing him (§11.7). Those rows exist for no reason other than to be read back, and until this tool they could not be — 'what did I already say no to?' had no answer outside the SQL editor. They sort first. " +
        "⚠️ IT IS A REVIEW SURFACE, NOT A LISTENING REPORT. It answers 'what is on the list and who put it there', never 'what am I playing' — that is get_dj_plays mode=artists. Keeping the two apart is why §14.19 happened once and not twice. " +
        "⚠️ `source: 'playlist'` rows are DERIVED (the artist is on a track in a playlist whose kind matches the tag — migration 013's artist arm, stored rather than recomputed) and can be re-derived safely. `source: 'manual'` rows are human judgements and nothing may overwrite them automatically. " +
        "⚠️ `artist` is the EXACT dj_tracks.artist string — a match key, not a display name, and NOT dj_artists (§14.1). " +
        "⚠️ COMPARE `returned` AGAINST `total`: the list is ordered and cut at the limit, so a short read drops the END of it rather than a sample. Tier 1, read-only.",
      inputSchema: {
        mode: z.enum(["list", "review"]).optional().describe("Defaults to 'list'. 🛑 'review' orders tags by HOW LITTLE EVIDENCE exists that the string names an act — distinct_tracks, distinct_playlists, play_rows, distinct_days — weakest first. It makes NO claim about which are real and inspects no text; it is an ordering for a human. Use it to find what the playlist seeds got wrong: they tagged 'Dec 29, 2023' and 'Cavendish Music' as jazz, both true as membership and false as claims about an act (spec 14.9)."),
        window_days: z.coerce.number().optional().describe("mode=review: play window for the evidence columns. Default 90."),
        tag: z.string().optional().describe("Filter to one tag, e.g. 'jazz'. Omit for all tags."),
        status: z.enum(["active", "rejected"]).optional().describe("Omit to see BOTH, which is usually what you want — reviewing a curated list means seeing what was declined as well as what was kept."),
        source: z.enum(["playlist", "manual"]).optional().describe("'playlist' = derived fact, re-derivable. 'manual' = human judgement, never overwritten automatically."),
        limit: z.coerce.number().optional().describe("Max rows (default 20, cap 50)."),
      },
    },
    async (args) => runToolForMcp(getDjArtistTagsTool, args, token),
  );

  server.registerTool(
    "record_dj_artist_tag",
    {
      title: "Record DJ Artist Tag",
      description:
        "Tag (or un-tag) an artist STRING for reporting. This is what makes the weekly item's Section 3 possible: it is `get_dj_plays mode=artists tag=jazz`, so an untagged artist is an invisible one. " +
        "🛑 THIS IS NOT dj_artists AND MUST NEVER BECOME A JOIN TO IT. `dj_artists.name` is an mbid-keyed concert-act IDENTITY (a null mbid means setlists cannot be read at all). `artist` here is a MATCH KEY: the EXACT dj_tracks.artist string, warts included — 'Eddie Higgins Trio', 'Oscar Peterson Trio', and at least one scraped channel byline reading 'Jazz and Blues Experience, 1.7M views' (§14.9). Copy the string verbatim from get_dj_plays mode=artists; the compare is exact and 'Eddie Higgins' matches nothing. " +
        "⚠️ AN UNKNOWN ARTIST STRING IS REFUSED AND NOTHING IS WRITTEN — not even the rows that would have matched. A partial write would look like a decision not to tag the rest. " +
        "🛑 status 'rejected' IS A DECISION, NOT A DELETION, AND YOU MUST RECORD ONE. When Alex says no to a proposed artist, write it with status='rejected' — otherwise the same name is proposed again next week and every week after, which is §11.7's flag that fires on the normal case and gets ignored. Absence means 'not yet asked'; it is the only state that does. " +
        "⚠️ `source` IS DERIVED SERVER-SIDE AND CANNOT BE PASSED. 'playlist' means the artist is on a track in a playlist whose kind matches the tag — a FACT, and the stored form of what migration 013's artist arm used to recompute. 'manual' means a human decided. A caller asserting provenance could launder a guess into a fact. " +
        "Nothing hard-deletes, so the audit log can reverse any of this. Tier 2 — it updates existing rows, and a curated allowlist that cannot be un-curated is not curated.",
      inputSchema: {
        artists: z.array(z.string()).optional().describe("Artist strings, EXACTLY as get_dj_plays mode=artists spells them. Max 50 in one call — the whole of a weekly proposal is one call and one approval."),
        artist: z.string().optional().describe("One artist string, if you prefer. Same rules as `artists`."),
        tag: z.string().optional().describe("Defaults to 'jazz'. A tag matching a dj_playlists.kind ('jazz') also drives the derivable/fact rule."),
        status: z.enum(["active", "rejected"]).optional().describe("Defaults to 'active'. 'rejected' records that the artist was CONSIDERED AND DECLINED, so the weekly item stops proposing him. Write one whenever Alex says no."),
        note: z.string().optional().describe("Why. Strongly encouraged on a rejection — 'scraped byline, not an artist' is the difference between a decision and a gap."),
      },
    },
    async (args) => runToolForMcp(recordDjArtistTagTool, args, token),
  );

  server.registerTool(
    "get_dj_plays",
    {
      title: "Get DJ Plays",
      description:
        "Read the durable listening record. Three modes. `plays` returns raw rows newest-first with each track inlined. `familiarity` returns one row per CANONICAL GROUP sorted LEAST FAMILIAR FIRST — which is cram order directly (spec §5). `artists` returns what was actually played, BY ARTIST, over a trailing window — the weekly review's Section 4 headline. " +
        "🛑 `artists` IS NOT AN ARTIST IDENTITY (spec §14.1). It groups dj_tracks.artist as an EXACT STRING: 'Oscar Peterson Trio' and 'Oscar Peterson' do not unify, collaborations appear under their full joined billing as one row, and at least one artist in the data reads 'Jazz and Blues Experience, 1.7M views' — a scraped channel byline that will appear looking like an artist. The response ships `gaps` saying so, and any report quoting these numbers must state it too. " +
        "⚠️ `distinct_days` is DISTINCT DAYS PLAYED, NOT a play count: YouTube's feed carries one entry per track per bucket, so repeats do not stack and true counts are unobtainable by polling (spec §5). `play_rows` is returned alongside so the difference stays visible. " +
        "ZERO-PLAY TRACKS COME BACK: when you pass `video_ids`, every id gets an entry, including ids unknown to dj_tracks entirely (`known_track: false`) — a never-played song belongs at the TOP of a cram list, and making the caller reconstruct the missing ones is exactly the logic that goes quietly wrong. `distinct_days: 0` is a FACT; `days_since_last: null` means NEVER — the null-vs-zero distinction is deliberate. " +
        "`familiarity` refuses to run unbounded: pass `video_ids` or a date range. It ERRORS rather than truncates above its scan cap, because a clamped aggregate returns a distinct_days that is wrong rather than short and the caller would sort by it. `estimated_days` counts days made only of coarse-bucket guesses — expected to be 0. Tier 1, read-only.",
      inputSchema: {
        mode: z.enum(["plays", "familiarity", "artists"]).optional().describe("Defaults to 'plays'. `artists` is the by-artist rollup — Section 4's headline, and NOT an identity (see the description)."),
        window_days: z.coerce.number().optional().describe("mode=artists: trailing window, default 90."),
        tag: z.string().optional().describe("mode=artists: filter to artists carrying this tag in dj_artist_tags (e.g. 'jazz'). Omit for every artist. `tags` and `untagged_in_result` are returned either way, so an untagged artist high in an unfiltered list is visible as the tag set being incomplete."),
        video_ids: z.array(z.string()).optional().describe("YouTube video ids, max 50. Resolved to canonical groups server-side, so a play by any variant counts. In familiarity mode EVERY id passed gets an entry, zero-played ones included."),
        from_date: z.string().optional().describe("YYYY-MM-DD, inclusive."),
        to_date: z.string().optional().describe("YYYY-MM-DD, inclusive."),
        source: z.enum(["poll", "takeout", "manual"]).optional().describe("Filter by provenance. Only 'takeout' rows can express true repeat counts."),
        as_of: z.string().optional().describe("YYYY-MM-DD basis for days_since_last. Defaults to today UTC; pass the local date if that differs."),
        limit: z.number().optional().describe("Max rows (plays) or groups (familiarity, date-range form only — an enumerated video_ids subject always returns every entry). Default 20, cap 50."),
      },
    },
    async (args) => runToolForMcp(getDjPlaysTool, args, token),
  );

  server.registerTool(
    "get_dj_managed_playlists",
    {
      title: "Get DJ Managed Playlists",
      description:
        "Read the SUPABASE record of managed playlists and their membership. " +
        "⚠️ NOT the same as Workshop's `get_dj_playlists`, which reads YOUTUBE. These return plausible-but-different data, so choosing the wrong one is a wrong answer that looks right: use THIS to see what was recorded, and `get_dj_playlists` to see what YouTube currently holds. Diffing the two is how phase 7 detects drift. " +
        "`list` returns managed playlists with per-role `track_counts` and `cram_headroom` (cram_cap minus current cram rows) so a caller can decide whether anything may be added without a second call. " +
        "`tracks` returns one playlist's recorded membership including `rendered_position` — the 0-indexed order YouTube SHOULD show, being every cram row by position then every body row by position (spec §5). That is computed here so callers never reimplement the rule; compare it directly against `position` from a live contents read. " +
        "Note `position` is per-ZONE, so cram 1 and body 1 are different entries and one track may legitimately hold a row in each — that duplication is what lets a cram clear leave the setlist intact. " +
        "⚠️ `yt_set_video_id` is a CACHE: stale by default and reused across playlists for DIFFERENT songs. `counts.missing_set_video_id` tells you how many rows cannot be moved or removed without a fresh read. Tier 1, read-only.",
      inputSchema: {
        mode: z.enum(["list", "tracks", "engagement", "cram"]).optional().describe("Defaults to 'list'. `engagement` returns §12.9's listening metrics per playlist — BOTH `runs` (have I learned this set: the CONCERT metric) and `touch_days` (is this still in rotation: everything else). `cram` returns §12.10's least-familiar-first order for ONE concert playlist, plus whether the block is stale, COMPLETE, or working."),
        yt_playlist_id: z.string().optional().describe("mode=tracks: YouTube's playlist id. Either this or playlist_id — Workshop only ever knows this one."),
        playlist_id: z.string().optional().describe("mode=tracks: the internal dj_playlists uuid."),
        kind: z.enum(["concert", "artist", "jazz", "discovery", "utility"]).optional().describe("mode=list or mode=engagement: filter by kind. 'utility' playlists are recorded and measured but never proposed against."),
        playlist_ids: z.array(z.string()).optional().describe("mode=engagement: restrict to these internal playlist uuids."),
        window_days: z.coerce.number().optional().describe("mode=engagement: trailing window, default 90. The warm-then-cold split for `went_quiet` uses a fixed 30-day recent half."),
        as_of: z.string().optional().describe("mode=cram: YYYY-MM-DD basis for days_since_last. Defaults to today UTC."),
        concert_id: z.string().optional().describe("mode=list: filter to playlists linked to one concert."),
        limit: z.number().optional().describe("mode=list: max playlists (default 20, cap 50)."),
      },
    },
    async (args) => runToolForMcp(getDjManagedPlaylistsTool, args, token),
  );

  server.registerTool(
    "update_platform_run",
    {
      title: "Update Platform Run",
      description:
        "CLOSE a run that is currently 'running', writing its outcome; or set `notified_at` on any run. THE RULE: a run that is OPEN can be closed, a run that is CLOSED cannot be rewritten. covered_from, covered_to, details and error_message are accepted ONLY on the transition out of 'running', and the guard is in the UPDATE's own WHERE clause so two writers cannot both win. app, job, executor and started_at are never editable — they are what the run IS. " +
        "A 'failed' or 'auth_expired' close is REFUSED without both `error_message` and `details.failure_kind`: a failure logged without its cause is indistinguishable from one that failed for no reason, and asking for it in a prompt was not enough (spec §11.11). " +
        "The field that genuinely must change after the fact is `notified_at`: it is set once a failure has actually been surfaced to the human, which is necessarily after the row exists, and it is what stops one broken credential minting an identical inbox item every day. Doing that by insert-order instead (notify first, stamp second) fails where it matters — if the stamp then fails, a notification exists describing a run with no row. " +
        "An id matching no run is an ERROR, not a silent no-op. Returns the full row plus a `changed` before/after, which is the only record of the edit since platform_runs is registered with audit off. Tier 2.",
      inputSchema: {
        id: z.string().describe("UUID of the run, from get_platform_runs."),
        status: RUN_STATUS.optional().describe("CLOSES a run that is currently 'running'. Cannot be set to 'running' — this tool closes runs, it cannot reopen one. 'partial' = ran and wrote something but not everything, what a run with an unfillable gap records."),
        notified_at: z.string().optional().describe("ISO timestamp: when this failure was surfaced to the human. Set it AFTER the inbox item exists. This is the ONE field settable on an already-closed run."),
        covered_from: z.string().optional().describe("YYYY-MM-DD, earliest day this run covered. Only accepted while CLOSING a running run."),
        covered_to: z.string().optional().describe("YYYY-MM-DD, latest day this run covered. Only accepted while CLOSING a running run."),
        details: z.record(z.any()).optional().describe("Free-form jsonb: by_bucket, page_full, artist_disagreements, orphaned_runs, manual, and failure_kind. REQUIRED to contain failure_kind when status is 'failed' or 'auth_expired'. Only accepted while CLOSING a running run."),
        error_message: z.string().optional().describe("The failure's own words, verbatim, plus the HTTP status if there was one. REQUIRED when status is 'failed' or 'auth_expired' — the write is refused without it. Only accepted while CLOSING a running run."),
      },
    },
    async (args) => runToolForMcp(updatePlatformRunTool, args, token),
  );

  server.registerTool(
    "get_dj_artists",
    {
      title: "Get DJ Artists",
      description:
        "Read artist identity rows for the DJ app. `mbid` is the MusicBrainz id and it is what setlist.fm keys its queries on — an artist with mbid null CANNOT have setlists read at all, because name search matches the wrong band and get_dj_setlists refuses names outright. " +
        "Pass `missing_mbid: true` to find the gaps. ⚠️ An empty result for a name you expected means THE ARTIST ROW DOES NOT EXIST, not that it lacks an mbid — those need different fixes, so check `returned` before concluding anything. Tier 1, read-only.",
      inputSchema: {
        name: z.string().optional().describe("Exact artist name (case-insensitive). Omit to list."),
        missing_mbid: z.boolean().optional().describe("Only artists with no mbid — the ones setlist reads cannot reach."),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows (default 20, cap 50). Page with offset; the NOTE gives the next one."),
      },
    },
    async (args) => runToolForMcp(getDjArtistsTool, args, token),
  );

  server.registerTool(
    "upsert_dj_artist",
    {
      title: "Upsert DJ Artist",
      description:
        "Create an artist row or update an existing one, matched on name. This is how `mbid` gets set, and without an mbid setlist.fm reads are impossible rather than merely degraded. " +
        "⚠️ CHANGING an mbid that is already set is REFUSED unless `replace_mbid: true`: one of the two is wrong, and silently taking the newer would repoint every future setlist read at a different band with nothing recording it. Setting one that was missing is routine and needs no flag. " +
        "A malformed mbid is rejected here rather than 404ing at setlist.fm, where it would read as 'this artist has no setlists' — a different and much more misleading answer. Tier 2: it can update an existing row.",
      inputSchema: {
        name: z.string().describe("Artist name. Matched case-insensitively; creates the row if absent."),
        mbid: z.string().optional().describe("MusicBrainz id, 8-4-4-4-12 hex. From musicbrainz.org, not guessed."),
        yt_channel_id: z.string().optional().describe("YouTube channel id, if known."),
        tags: z.array(z.string()).optional().describe("Free descriptors: era, genre, anything worth filtering on."),
        notes: z.string().optional().describe("Standing notes. NOT a stance or rating — those live in dj_feedback."),
        last_explored_at: z.string().optional().describe("YYYY-MM-DD: when a discovery pass last went deep on this artist."),
        replace_mbid: z.boolean().optional().describe("Required to overwrite an mbid that is already set. Verify against MusicBrainz first."),
      },
    },
    async (args) => runToolForMcp(upsertDjArtistTool, args, token),
  );

  server.registerTool(
    "create_platform_schedule",
    {
      title: "Create Platform Schedule",
      description:
        "Define what is SUPPOSED to run and how often. Stores the CADENCE, not materialised expected occurrences — materialising would need a job to create those rows, and that job could fail silently, which is the exact problem this table exists to detect (spec §4.5). Staleness is derived at read time by comparing the due occurrence against platform_runs. " +
        "Re-seeding the same (app, job) UPDATES its definition rather than duplicating: a schedule is a definition, unlike platform_runs which is an append-only log. " +
        "⚠️ `day_of_week` uses the POSTGRES convention where 0 = SUNDAY — not ISO, where 1 = Monday. Required for weekly, rejected for daily. Tier 2.",
      inputSchema: {
        app: z.string().describe("Which app this job belongs to: an app id from get_apps, e.g. 'dj' or 'drive_mix'. An unknown id is refused."),
        job: z.string().describe("Job name, matching the `job` used in create_platform_run — staleness queries join on it."),
        executor: z.enum(["workshop", "claude", "alfred"]).describe("Who is supposed to run it."),
        cadence: z.enum(["daily", "weekly"]).describe("How often."),
        day_of_week: z.number().optional().describe("0-6, POSTGRES convention where 0 = SUNDAY. Required for weekly, rejected for daily."),
        expected_by: z.string().optional().describe("HH:MM or HH:MM:SS. Defaults to 08:00."),
        grace_hours: z.number().optional().describe("How late before absence counts as a problem. Defaults to 6 — a job due at 08:00 should not alarm at 08:01. Set higher for a job on a machine that sleeps."),
        enabled: z.boolean().optional().describe("Defaults true. False suspends staleness checking WITHOUT deleting the definition, so a paused job neither alarms nor has to be reconstructed from memory later."),
        notes: z.string().optional().describe("Free text."),
      },
    },
    async (args) => runToolForMcp(createPlatformScheduleTool, args, token),
  );

  server.registerTool(
    "get_platform_schedules",
    {
      title: "Get Platform Schedules",
      description:
        "Read the cadence definitions — what is supposed to run. These are DEFINITIONS, not occurrences (spec §4.5). `day_of_week` uses the Postgres convention where 0 = SUNDAY. " +
        "⚠️ Staleness is deliberately NOT computed here: it needs the newest matching run from get_platform_runs AND a timezone to resolve `expected_by` against, and it must be reconciled against dj_plays rather than trusting the run log, which asserts coverage and cannot be audited against the data (spec §11.4). Tier 1, read-only.",
      inputSchema: {
        app: z.string().optional().describe("Filter to one app: an app id from get_apps."),
        job: z.string().optional().describe("Filter to one job name."),
        enabled: z.boolean().optional().describe("Filter to enabled or suspended definitions."),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows (default 20, cap 50)."),
      },
    },
    async (args) => runToolForMcp(getPlatformSchedulesTool, args, token),
  );

  // Job health (docs/technical-spec-job_health-t4m.md 8.1): the watchdog's view, through the get_job_health RPC.
  server.registerTool(
    "get_job_health",
    {
      title: "Get Job Health",
      description:
        "What the Alfred job-health watchdog knows: is it running, is a Claude outage open, which runs got stuck, and which scheduled runs were missed. " +
        "Call it (1) as step 2 of the scheduled job-health check, with no since, so each problem is reported once; (2) in chat when Alex says connections are back, " +
        "or asks to \"review missed jobs since <time>\" or whether the scheduled jobs are healthy: pass that time as since. " +
        "Returns one object: since (the window's start); " +
        "watchdog {last_run_at, minutes_since, healthy, last_error}: healthy is false when the watchdog has not run for more than 35 minutes, which means pg_cron or the database is down or the job is failing; last_error is the last run's failed part, verbatim; " +
        "outage {open, started_at, alerted_at, last_heartbeat_at, last_recovery_at, last_outage_started_at}: open means no Claude task has started for 2 hours inside 5 AM to 8 PM Pacific (the watchdog has already sent Alex the outage alert); last_outage_started_at is the start of the last closed outage, the time to review missed jobs from; " +
        "stuck_runs [{id, app, job, started_at, finished_at, error_message, ran_minutes, max_run_minutes, swept}]: swept true means the watchdog marked it failed as stuck in the window; swept false means it is still running past its limit now (only while the watchdog is down); " +
        "missed_runs [{app, job, executor, expected_at, catch_up, task_name}]: expected runs in the window with no run in their slot, counted once the slot has ended. catch_up says what to do: self, the next run covers it; skip, not worth running late; run_now, Alex runs task_name once by hand in claude.ai (offer to walk him through it). " +
        "Times are UTC; show them to Alex in 12-hour Pacific. Read-only, tier 1.",
      inputSchema: {
        since: z.string().optional().describe(
          "Window start, an ISO timestamp with a time zone, e.g. \"2026-11-17T09:40:00-08:00\". Default: the start of the previous finished job-health check run, else 24 hours ago."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getJobHealthTool, args, token),
  );

  // --- Ken -------------------------------------------------------------------
  // Handlers in _shared/tools/ken.ts. Each schema below advertises exactly the
  // args.* its handler reads — index.test.mjs checks that mechanically.

  server.registerTool(
    "get_ken_quiz_batch",
    {
      title: "Get Ken Quiz Batch",
      description:
        "Start or continue a quiz. Returns a weighted-random batch of askable Ken items PLUS their recent attempts and the active misconceptions touching them, in ONE call — enough for the next several questions with no further reads. Selection runs in Postgres (ken_select_batch), weighted by item priority and area priority; only active items are eligible. " +
        "Response: { items, attempts, misconceptions }. `attempts` are the most recent across the batch, capped at 5× the number of items overall — not a guaranteed five per item. `misconceptions` are the active ones touching the batch: anchored on a batch item on EITHER side of a confusion pair, or scoped only to a subtopic (no item) that a batch item sits in. Most recently updated first, capped at 50. ⚠️ A truncation NOTE on this tool always means the MISCONCEPTIONS list was cut (items and attempts never are); read the rest with get_ken_misconceptions by item_id or subtopic. " +
        "Items never carry tricky_fragments: call get_ken_lyric_fragments before quizzing a lyric item. Buffer results in the conversation and flush them with record_ken_attempts at natural seams, not after every question. Tier 1, read-only.",
      inputSchema: {
        area_id: z.string().optional().describe("Restrict the batch to one area (uuid from get_ken_areas). Omit to interleave across every area — the default, and usually right, because mixing cold topics in is the point."),
        mode: z.enum(["recall", "concept", "lyric", "procedure"]).optional().describe("Restrict to one mode. recall = hard facts said cold, graded near-exact. concept = vocabulary and fluency; you evaluate a free-text answer and the feedback is the teaching. lyric = fill-in-the-blank against Alex's OWN stored lyric text. procedure = a method run against an input you generate (e.g. Doomsday weekday); nothing is stored to compare against — compute the answer, never estimate."),
        limit: z.coerce.number().optional().describe("Items in the batch (default 20, cap 50). Attempts and misconceptions ride along for every item returned."),
      },
    },
    async (args) => runToolForMcp(getKenQuizBatchTool, args, token),
  );

  server.registerTool(
    "record_ken_attempts",
    {
      title: "Record Ken Attempts",
      description:
        "Flush buffered quiz results. One call appends a whole batch to ken_attempts and updates each item's mastery in place (via ken_record_attempts); returns the new mastery per item so you can see the move without a re-read. " +
        "Hold results in the conversation and flush at natural seams — a topic change, a pause, the batch running dry — NOT once per question. " +
        "⚠️ Max 50 attempts per call; over that the call is REJECTED and nothing is written, so flush more often rather than splitting after the fact. Tier 1 — an append plus own progress state.",
      inputSchema: {
        attempts: z.array(z.object({
          item_id: z.string().describe("uuid of the ken_items row that was asked."),
          result: z.enum(["hit", "partial", "miss"]).describe("hit = correct. partial = partly correct. miss = wrong, or no answer."),
          user_answer: z.string().optional().describe("What Alex actually answered. Worth keeping on a partial or miss: it is what lets a later session spot the SAME wrong answer recurring before it becomes a misconception."),
          ken_assessment: z.string().optional().describe("Your one-line judgement of the answer — what was right, what was confused. Shows up in get_ken_quiz_batch's attempts window for pattern-spotting."),
        })).describe("The buffered results, 1-50 per call, one entry per question asked."),
      },
    },
    async (args) => runToolForMcp(recordKenAttemptsTool, args, token),
  );

  server.registerTool(
    "create_ken_area",
    {
      title: "Create Ken Area",
      description:
        "Create a top-level subject area. FLAT BY DESIGN: an area holds items directly and ken_items.subtopic is the only sub-grouping — there are no nested areas, so never create an area to stand in for a subtopic. Check get_ken_areas first. Tier 1, additive.",
      inputSchema: {
        name: z.string().describe("Area name, e.g. 'Physics' or 'Music theory'."),
        description: z.string().optional().describe("What the area covers, in a sentence."),
        source_ref: z.string().optional().describe("The Alfred item id this area was seeded from (Alfred ids are text, not uuids). Omit for an area created directly in conversation. Unique per user — a second area with the same source_ref is REFUSED, which is what keeps the periodic Alfred seed check idempotent."),
        priority: z.coerce.number().optional().describe("Heat multiplier applied over every item in the area during quiz selection. Default 1.0; must be > 0. Lower it to cool a whole area — it can be cooled but never silenced, because the occasional ambush from a cold topic is the point of interleaving."),
      },
    },
    async (args) => runToolForMcp(createKenAreaTool, args, token),
  );

  server.registerTool(
    "update_ken_area",
    {
      title: "Update Ken Area",
      description:
        "Change an existing area: rename it, rewrite its description, re-heat it, or — the main reason this exists — set its source_ref. An area created in conversation has no source_ref, so the ken_seed_check job lists its Alfred seed as unseeded in every nudge until one is set here. " +
        "Omitting a field leaves it alone; passing description or source_ref as null clears it. An id matching no area is an error and nothing is written. Tier 2 — updates an existing row; audited and reversible.",
      inputSchema: {
        id: z.string().describe("uuid of the area, from get_ken_areas."),
        name: z.string().optional().describe("New area name."),
        description: z.string().nullable().optional().describe("New description, or null to clear it."),
        source_ref: z.string().nullable().optional().describe("The Alfred item id this area was seeded from — text like 'mtw2g9lb8cbs0xhsdij', NOT a uuid. Set it to link an area created in conversation to its seed; null unlinks it. Unique per user: an id already on another area is REFUSED."),
        priority: z.coerce.number().optional().describe("Heat multiplier over every item in the area during quiz selection; must be > 0. Lower it to cool the whole area — it can be cooled, never silenced."),
      },
    },
    async (args) => runToolForMcp(updateKenAreaTool, args, token),
  );

  server.registerTool(
    "create_ken_item",
    {
      title: "Create Ken Item",
      description:
        "Add one quizzable unit — a fact, concept, lyric line or procedure — to an area. Check get_ken_items first to avoid a near-duplicate. " +
        "Defaults are applied by this tool, not the database, and any of them can be overridden: `accuracy` is 'loose' for concept and 'strict' for recall, lyric and procedure; `volatility` is 'stable' on strict items and FORCED to null on loose ones. " +
        "⚠️ A strict recall item saved without a ground_truth is NOT ASKABLE — get_ken_quiz_batch skips it until it has one. Capture is deliberately friction-free; the strict guarantee is enforced at the point of asking. " +
        "⚠️ To change the answer of an EXISTING fact, do not create a second item — use propose_ken_fact_update, which keeps the old answer as history. Tier 1, additive.",
      inputSchema: {
        area_id: z.string().describe("uuid of the area, from get_ken_areas or create_ken_area."),
        mode: z.enum(["recall", "concept", "lyric", "procedure"]).describe("recall = a hard fact said cold, graded near-exact. concept = vocabulary and fluency; you evaluate free text and the feedback IS the teaching. lyric = fill-in-the-blank against Alex's OWN lyric text, stored in `prompt` — never reproduce lyrics from the web or from model memory. procedure = a method executed against an input you generate (Doomsday weekday, interval spelling, unit conversion); you invent the question and compute the answer, so there is nothing stored to compare against."),
        prompt: z.string().describe("The question or cue. For a lyric item, the lyric text itself, as Alex supplied it. For a procedure item, the method — the concrete question is generated fresh each time."),
        accuracy: z.enum(["strict", "loose"]).optional().describe("strict = you must be right: back every checkable claim with the stored ground_truth or a live search, never from memory alone (on a procedure: compute deterministically, never estimate). loose = directionally right is fine. Omit to take the mode default: loose for concept, strict for everything else."),
        volatility: z.enum(["stable", "volatile"]).optional().describe("Strict items only — IGNORED and stored as null when accuracy is loose. stable = true once and done (historical dates, settled science). volatile = the value drifts; store the last-known answer with verified_at so it can be re-checked on age ('as of March it was X — still current?'). Defaults to stable."),
        ground_truth: z.string().optional().describe("The verified answer for a strict item. Omit if not yet verified — the item is saved but not asked until it has one. IGNORED for mode=procedure, which has no stored answer by design."),
        verified_at: z.string().optional().describe("ISO timestamp of when ground_truth was checked. Pass it whenever you supply a verified answer, and always for a volatile fact — it is what re-checking on age reads."),
        subtopic: z.string().optional().describe("Free-text grouping within the area, e.g. 'wave mechanics'. The ONLY sub-grouping Ken has, and mastery rollups are derived by it — reuse an existing spelling (see get_ken_items) rather than coining a near-duplicate."),
        tags: z.array(z.string()).optional().describe("Cross-cutting labels. get_ken_items filters on them with any-of matching."),
        tricky_fragments: z.unknown().optional().describe("Lyric items only; leave it out everywhere else. JSON marking the mondegreen-prone words to blank — 'kiss the sky', not 'kiss this guy'. Heavy: never returned by list reads, fetched on demand with get_ken_lyric_fragments."),
        priority: z.coerce.number().optional().describe("Item heat within rotation. Default 1.0; must be > 0. Lower it to cool an item without hiding it — a cooled item still turns up occasionally, by design."),
      },
    },
    async (args) => runToolForMcp(createKenItemTool, args, token),
  );

  server.registerTool(
    "get_ken_areas",
    {
      title: "Get Ken Areas",
      description:
        "List Ken's subject areas — id, name, description, source_ref, priority — alphabetically. Use it to resolve an area_id. " +
        "To ask WHICH ALFRED SEEDS ALREADY HAVE AN AREA, pass their ids as `source_refs` rather than reading every area: only the linked areas come back, and an id with no area is simply absent — that absence is what 'unseeded' means. source_ref is unique per user, so a source_refs read can never return more areas than ids passed and never truncates. " +
        "Capped by `limit`; the response NOTE says so when it cuts. Tier 1, read-only.",
      inputSchema: {
        source_refs: z.array(z.string()).optional().describe("Alfred item ids — text like 'mtw2g9lb8cbs0xhsdij', NOT uuids. Returns only areas whose source_ref is one of these. Max 50; more is refused. An empty array is the same as omitting it."),
        ...readOptions(),
        limit: z.coerce.number().optional().describe("Max areas (cap 50). Defaults to the number of source_refs when those are passed, otherwise 20."),
      },
    },
    async (args) => runToolForMcp(getKenAreasTool, args, token),
  );

  server.registerTool(
    "get_ken_items",
    {
      title: "Get Ken Items",
      description:
        "Browse or search Ken items, newest first. ACTIVE items only unless `status` says otherwise; every filter is applied in Postgres before the limit. tricky_fragments is never included (use get_ken_lyric_fragments). " +
        "Use it to find an item_id, to check for an existing item before creating one, or to review what an area holds. To QUIZ, use get_ken_quiz_batch — it selects, and brings attempts and misconceptions along. Tier 1, read-only.",
      inputSchema: {
        area_id: z.string().optional().describe("Filter to one area (uuid)."),
        subtopic: z.string().optional().describe("Filter to one subtopic — exact match."),
        mode: z.enum(["recall", "concept", "lyric", "procedure"]).optional().describe("Filter to one mode."),
        tags: z.array(z.string()).optional().describe("Items carrying ANY of these tags."),
        search_text: z.string().optional().describe("Case-insensitive substring match on `prompt` only — not ground_truth, not subtopic."),
        status: z.enum(["active", "deprecated"]).optional().describe("Defaults to 'active'. 'deprecated' returns retired items, including superseded facts whose superseded_by points at the replacement — the history that lets Ken un-teach an old answer."),
        ...readOptions(),
        limit: z.coerce.number().optional().describe("Max rows (default 20, cap 50)."),
      },
    },
    async (args) => runToolForMcp(getKenItemsTool, args, token),
  );

  server.registerTool(
    "get_ken_lyric_fragments",
    {
      title: "Get Ken Lyric Fragments",
      description:
        "Lazy-load the one heavy column for a single item: returns { id, prompt, tricky_fragments }. Call it only when about to quiz a lyric item — quiz batches and list reads deliberately leave tricky_fragments out. An item_id matching no item is an error. Tier 1, read-only.",
      inputSchema: {
        item_id: z.string().describe("uuid of the lyric item."),
      },
    },
    async (args) => runToolForMcp(getKenLyricFragmentsTool, args, token),
  );

  server.registerTool(
    "get_ken_misconceptions",
    {
      title: "Get Ken Misconceptions",
      description:
        "Read curated misconceptions — durable, qualitative error patterns ('often conflates timbre and tone; the distinction is X') — most recently updated first. ACTIVE only unless `status` says otherwise. A misconception is scoped to an item, a confusion PAIR of items, or a subtopic. " +
        "`item_id` matches EITHER side of a confusion pair — misconceptions anchored on the item and ones where it is the related_item_id half. Tier 1, read-only.",
      inputSchema: {
        item_id: z.string().optional().describe("uuid. Misconceptions touching this item on EITHER side of a confusion pair (item_id or related_item_id)."),
        subtopic: z.string().optional().describe("Misconceptions scoped to this subtopic — exact match."),
        status: z.enum(["active", "resolved"]).optional().describe("Defaults to 'active'. 'resolved' = patterns that stopped recurring, kept as history."),
        ...readOptions(),
        limit: z.coerce.number().optional().describe("Max rows (default 20, cap 50)."),
      },
    },
    async (args) => runToolForMcp(getKenMisconceptionsTool, args, token),
  );

  server.registerTool(
    "create_ken_misconception",
    {
      title: "Create Ken Misconception",
      description:
        "Record a durable misconception: a specific, RECURRING, qualitative error pattern — the part a mastery score cannot capture. Write sparingly and deliberately, once a pattern has actually recurred (the attempts window in get_ken_quiz_batch is where you spot it); never buffer single misses here. Check get_ken_misconceptions first and update an existing pattern rather than duplicating it. " +
        "⚠️ SCOPE IS REQUIRED: pass item_id, subtopic, or both — the database refuses a misconception with neither. For a confusion between two items pass item_id AND related_item_id; the pair is the unit. Tier 1, additive.",
      inputSchema: {
        note: z.string().describe("The pattern and its correction, in a sentence or two — e.g. 'often conflates timbre and tone; the distinction is X'."),
        item_id: z.string().optional().describe("uuid of the item the error is about."),
        related_item_id: z.string().optional().describe("The OTHER item in a confusion pair. Must differ from item_id. If that item is later removed the misconception survives, because it is still true of the one that remains."),
        subtopic: z.string().optional().describe("Scope to a subtopic when the error spans several items rather than one."),
      },
    },
    async (args) => runToolForMcp(createKenMisconceptionTool, args, token),
  );

  server.registerTool(
    "update_ken_misconception",
    {
      title: "Update Ken Misconception",
      description:
        "Revise a misconception's note, or mark it resolved once it has stopped recurring (resolved rows drop out of quiz batches and default reads but are kept). Pass `note`, `status`, or both — with neither, the only effect is bumping updated_at. Scope (item_id, related_item_id, subtopic) cannot be changed here; create a new misconception and resolve the old one. An id matching no row is an error. Tier 2 — updates an existing row; audited and reversible.",
      inputSchema: {
        id: z.string().describe("uuid of the misconception, from get_ken_misconceptions or a quiz batch."),
        note: z.string().optional().describe("Replacement text. REPLACES the whole note — it does not append."),
        status: z.enum(["active", "resolved"]).optional().describe("'resolved' = no longer recurring. 'active' re-opens one that came back."),
      },
    },
    async (args) => runToolForMcp(updateKenMisconceptionTool, args, token),
  );

  server.registerTool(
    "propose_ken_fact_update",
    {
      title: "Propose Ken Fact Update",
      description:
        "Supersede the answer to a fact that has CHANGED — a volatile value drifted, or a stored answer was wrong. NEVER an overwrite: writes a NEW active item carrying the new ground_truth (area, subtopic, tags, mode, accuracy, volatility and priority copied from the old one), then flips the old item to 'deprecated' with superseded_by pointing at the replacement. The old row is the history that lets Ken actively un-teach a drilled-in wrong answer. " +
        "🛑 TIER 3 — TWO CALLS. The first call, without `confirmed`, writes NOTHING and returns a proposal. Show Alex the change — old answer, new answer, and your source — and only after he agrees, call again with the same arguments plus `confirmed: true`. " +
        "⚠️ The replacement starts with fresh mastery (it is not copied) and does NOT carry tricky_fragments. Refused if the item is already deprecated. Not for procedure items, which have no stored answer.",
      inputSchema: {
        item_id: z.string().describe("uuid of the CURRENT active item whose answer changed."),
        ground_truth: z.string().describe("The new, verified answer."),
        prompt: z.string().optional().describe("Replacement question text, only if the wording must change too. Omit to keep the old prompt."),
        verified_at: z.string().optional().describe("ISO timestamp of when the new answer was verified. Defaults to now — pass it only if the check happened earlier."),
        confirmed: z
          .boolean()
          .optional()
          .describe("Tier-3 gate. Set to true on the second call, after Alex has agreed, to actually write. Omit / false on the first call to see a proposal."),
      },
    },
    async (args) => runToolForMcp(proposeKenFactUpdateTool, args, token),
  );

  // --- Job search -----------------------------------------------------------
  // Every description here ends with JOB_VOCAB, the ONE copy of the status /
  // fit / effort vocabulary and the source-is-lowercase rule. Four paraphrases
  // would drift apart the first time a status is added.

  server.registerTool(
    "get_job_applications",
    {
      title: "Get Job Applications",
      description:
        "List Alex's job applications — one row per application, newest applied_on first (ties broken by when it was logged). Every filter is applied in the database before the limit, so the counts you get back are counts of everything that matched, not of the page. All parameters are optional; with none, this is the most recent 20 applications. Returns every column except user_id. " +
        "`open_only` excludes rejected, closed_no_response, withdrawn and passed — the four terminal statuses — leaving what is still live, which INCLUDES `considering` (a role not yet decided about is still an open loop). `overdue` returns applications whose next_action_due is BEFORE today in America/Los_Angeles; something due today is due, not overdue, and a row with no next_action_due is never overdue. `org` is a case-insensitive PARTIAL match ('acme' finds 'Acme Corporation'); `source` and `fit` are exact. Passing `open_only` together with an explicit `status` intersects them. Results are capped (default 20, hard cap 50) — the response NOTE tells you when there is more. Tier 1. " +
        JOB_VOCAB,
      inputSchema: {
        status: z
          .union([JOB_STATUS, z.array(JOB_STATUS)])
          .optional()
          .describe("One status, or an array of them (matches ANY of the listed statuses)."),
        source: z
          .string()
          .optional()
          .describe("Exact match on where the role was found. Lowercased before matching, so 'LinkedIn' and 'linkedin' behave identically."),
        org: z
          .string()
          .optional()
          .describe("Case-insensitive PARTIAL match on the organisation name."),
        fit: JOB_FIT.optional().describe("Exact match on how good a fit the role is."),
        open_only: z
          .boolean()
          .optional()
          .describe("true = only applications still live: excludes rejected, closed_no_response, withdrawn and passed. `considering` counts as live."),
        overdue: z
          .boolean()
          .optional()
          .describe("true = only applications whose next_action_due is before today (America/Los_Angeles). Rows with no due date are excluded."),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows (default 20, hard cap 50)."),
      },
    },
    async (args) => runToolForMcp(getJobApplicationsTool, args, token),
  );

  server.registerTool(
    "create_job_application",
    {
      title: "Create Job Application",
      description:
        "Log ONE job application Alex has submitted — or, with status 'considering' or 'passed', ONE role he has seen but not applied to. org, role, source and fit are always required; everything else is optional. `applied_on` defaults to today in America/Los_Angeles — not the server's UTC date, so an application logged in the evening is still logged for today. `status` defaults to 'applied'. source, fit, effort and status are lowercased and trimmed before the write. " +
        "EFFORT IS CONDITIONALLY REQUIRED: pass `effort` for every status EXCEPT 'considering' and 'passed', where no application was written and effort should be omitted. Omitting it on any other status is refused and nothing is written. " +
        "DUPLICATE GUARD, UNCHANGED BY THE NEW STATUSES: if an application with the same org and role already exists (ignoring case) this writes NOTHING and returns an error naming that row's id, applied_on and status — use update_job_application on that id instead. Two rows for one application permanently distort that source's response rate. That includes a role already logged as 'considering': Alex deciding to apply to it is an UPDATE of that row to 'applied' (sending `effort` in the same call), never a second row. " +
        "DUPLICATES ARE LINKED, NOT DELETED. When Alex genuinely applied to the same job twice — through two different job boards, say — both rows stay and the later one carries `duplicate_of` pointing at the FIRST. The sources report then counts the application once while both sources keep their share of the story. NO CHAINS: a duplicate must point at a MAIN row (one whose own duplicate_of is null), and a row that other rows already point at cannot itself become a duplicate; both are refused with an explanation and nothing is written. " +
        "`posting_url` NEVER refuses anything. If another row already carries the same address, the response lists it in `posting_url_matches` and the row is still written — the same address can legitimately appear twice (a repost a year later, or a second deliberate application). Raise it with Alex and, if he says it is the same job, set duplicate_of on the later row. " +
        "Returns the inserted row plus `same_org_rows`: OTHER rows at what looks like the same organisation, matched case-insensitively as a partial match in either direction ('Acme' matches 'Acme Corporation' and vice versa), newest first, each with id, org, role, status and applied_on. Empty array when there are none. REPORT these to Alex when the array is non-empty — it means he has history with this org, which is context for the application and worth knowing before he chases it. Tier 1, no confirmation required. " +
        JOB_VOCAB,
      inputSchema: {
        org: z.string().describe("The organisation applied to. Stored as written — casing is preserved."),
        role: z.string().describe("The role title. Stored as written. If Alex applies to two roles at one org, the titles must differ or the duplicate guard will refuse the second."),
        source: z.string().describe("Where the role was found. Stored lowercase — REUSE an existing spelling (see get_job_application_sources) rather than inventing a new one."),
        fit: JOB_FIT.describe("How good a fit the role is: high | medium | low."),
        effort: JOB_EFFORT.optional().describe("How much work the application took: full (tailored CV and cover letter) | quick (light-touch submission). REQUIRED for every status except 'considering' and 'passed' — omit it for those two, where nothing was submitted."),
        applied_on: z.string().optional().describe("YYYY-MM-DD. Defaults to today in America/Los_Angeles. Pass it only to back-date an application logged late."),
        status: JOB_STATUS.optional().describe("Defaults to 'applied'. Pass another value when logging an application that has already moved on, or 'considering' / 'passed' for a role Alex has only looked at."),
        deadline: z.string().optional().describe("YYYY-MM-DD — the EMPLOYER's posted application deadline, if there was one. Not Alex's own follow-up date; that is next_action_due."),
        next_action: z.string().optional().describe("What Alex owes next. Omit when nothing is owed and he is just waiting — that is a real state, not an unknown one."),
        next_action_due: z.string().optional().describe("YYYY-MM-DD — when next_action is due. Only allowed alongside a next_action; sending it without one is refused."),
        notes: z.string().optional().describe("Free text about this application."),
        posting_url: z.string().optional().describe("Where the posting lives. Not unique and never a reason to refuse a write: if another row already has it, the response lists that row in posting_url_matches and this one is still created. Take it from a clipped page's url, or from the clip's links list for a posting on a job board."),
        duplicate_of: z.string().optional().describe("The UUID of the MAIN application this one duplicates — pass it when Alex applied to the SAME job twice and both applications are worth keeping. Doing so SKIPS the same-org-and-role duplicate guard, because passing it says the repeat is deliberate. Must point at a row whose own duplicate_of is null; chains are refused."),
        inbox_id: z.string().optional().describe("The inbox capture this application came from (a clipped posting, a forwarded alert), from get_inbox or get_recent_clips. Saved as source_inbox_id. Then archive the capture with archive_inbox_item, outcome [{ table: 'job_applications', id: <this row's id> }]."),
      },
    },
    async (args) => runToolForMcp(createJobApplicationTool, args, token),
  );

  server.registerTool(
    "update_job_application",
    {
      title: "Update Job Application",
      description:
        "Change an existing job application — most often to move its status along as the pipeline progresses. `id` is required; pass at least one other field. An id matching no row is an error and nothing is written; this tool never creates a row. source, fit, effort and status are lowercased and trimmed, exactly as create does. " +
        "EFFORT: every status except 'considering' and 'passed' requires an effort. Moving a row OFF 'considering' or 'passed' therefore needs `effort` in the SAME call, because such a row has none stored — this is the normal way a role Alex was considering becomes one he applied to. Without it the write is refused, nothing changes, and the error says to send effort. A row that already has an effort stored needs no new one. " +
        "CLEARING: send an empty string or null for deadline, next_action, next_action_due or notes to clear it. Clearing next_action also clears next_action_due in the same write, because a due date with nothing due violates the table's check constraint. " +
        "NOTES: `notes` REPLACES the whole field. `append_note` instead adds a new line to whatever is already there, prefixed with today's date in America/Los_Angeles (e.g. \"2026-09-24: recruiter called\") — it never overwrites, and it is what you want for a running log. Sending both `notes` and `append_note` is an error. Returns the updated row. Tier 2 — audited and reversible. " +
        "DUPLICATES ARE LINKED, NOT DELETED. When Alex genuinely applied to the same job twice, both rows stay and the later one carries `duplicate_of` pointing at the FIRST, so the sources report counts the application once while both sources keep their share of the story. NO CHAINS: the target must be a MAIN row (its own duplicate_of null), and a row other rows already point at cannot itself become a duplicate; both are refused and nothing is written. Clear it with null to promote a duplicate back to a main row. " +
        JOB_VOCAB,
      inputSchema: {
        id: z.string().describe("uuid of the application, from get_job_applications."),
        applied_on: z.string().optional().describe("YYYY-MM-DD. Cannot be cleared."),
        org: z.string().optional().describe("Replacement organisation name. Cannot be cleared."),
        role: z.string().optional().describe("Replacement role title. Cannot be cleared."),
        source: z.string().optional().describe("Replacement source. Stored lowercase; reuse an existing spelling. Cannot be cleared."),
        fit: JOB_FIT.optional().describe("high | medium | low."),
        effort: JOB_EFFORT.optional().describe("full | quick."),
        status: JOB_STATUS.optional().describe("The pipeline move. This is the field that drives the response-rate report, so get it right. Moving OFF 'considering' or 'passed' to any applied status requires `effort` in the same call."),
        deadline: z.string().optional().describe("YYYY-MM-DD, or \"\" / null to clear. The employer's deadline."),
        next_action: z.string().optional().describe("What Alex owes next, or \"\" / null to clear. Clearing it also clears next_action_due."),
        next_action_due: z.string().optional().describe("YYYY-MM-DD, or \"\" / null to clear. Refused if the row would end up with a due date and no next_action."),
        notes: z.string().optional().describe("REPLACES the entire notes field. Use append_note to add to it instead. \"\" or null clears it."),
        append_note: z.string().optional().describe("Adds one dated line to the existing notes, never overwriting. Cannot be combined with `notes`."),
        posting_url: z.string().optional().describe("Where the posting lives. \"\" or null clears it. Not unique: if another row already has it, the response lists that row in posting_url_matches and the update still applies."),
        duplicate_of: z.string().optional().describe("Mark THIS row as a duplicate of the application with this UUID, so the sources report counts the pair once. Pass null or \"\" to unlink it and make it a main row again. NO CHAINS: the target must be a main row (its own duplicate_of null), and this row must not already be the main row for others — both are refused with an explanation and nothing is written."),
      },
    },
    async (args) => runToolForMcp(updateJobApplicationTool, args, token),
  );

  server.registerTool(
    "get_job_application_sources",
    {
      title: "Get Job Application Sources",
      description:
        "The 'which source actually converts' report: one entry per source, sorted by total descending. Each carries total; responded (status is screening, interview, rejected or offer — a rejection IS a response, because it means the application was read); response_rate (responded / total, to 2 decimal places); reached_interview (interview or offer); offers; and waiting (status 'applied', nothing heard yet). closed_no_response and withdrawn count towards `total` and towards nothing else, so responded + waiting need not equal total. " +
        "COUNTS DISTINCT APPLICATIONS ONLY, and removes two kinds of row before counting anything, each reported separately and each counted once. Rows with `duplicate_of` set (`duplicates_excluded`) are the SAME application logged twice: counting both would give one application two entries in `total` while only one of them can ever reach screening, which halves the response rate of whichever source lost the race. Rows with status 'considering' or 'passed' (`not_applied_excluded`) were never submitted — counting them would put roles Alex merely looked at into the denominator. " +
        "Use this before logging an application to see which source spellings already exist. `response_rate` means little at a small total — read it next to the count. Reads at most 2000 applications; if that cap is hit the response carries a truncation NOTE. Tier 1. " +
        JOB_VOCAB,
      inputSchema: {
        since: z
          .string()
          .optional()
          .describe("YYYY-MM-DD. Only count applications with applied_on on or after this date. Omit for all time."),
      },
    },
    async (args) => runToolForMcp(getJobApplicationSourcesTool, args, token),
  );

  // -------------------------------------------------------------------------
  // Alfred Clipboard — docs/technical-spec-clipboard.md § 4.2
  // -------------------------------------------------------------------------

  server.registerTool(
    "get_recent_clips",
    {
      title: "Get Recent Clips",
      description:
        "Recently clipped web pages and pushed CLI reports, as TEXT. Call this whenever Alex says he clipped, saved or grabbed something, or that the CLI responded / replied / finished — it is the tool that answers 'I just clipped this'. " +
        "⚠️ WHEN ALEX SAYS THE CLI RESPONDED, MATCH THE RUN TAG. He often has two or three CLI sessions going at once, so the newest report is frequently not the one he means. Every CLI prompt this conversation issued began with a line 'Run tag: <tag>' — find that tag in the conversation and pass it as run_tag, which matches exactly. " +
        "If this conversation issued no tagged prompt, call with source 'cli' and look at what comes back: if there is exactly ONE unarchived report, use it; if there is more than one, DO NOT GUESS and do not assume the most recent — list them with their titles, run tags and times and ask which he means. Each report also carries repo and branch, which help when two runs have similar titles. " +
        "A CLI report whose run_tag is null carries no way of telling which conversation it belongs to, so treat it exactly like any other unmatched report: list it and ask, rather than assuming it is yours. " +
        "Returns per clip: id, source, url, title, captured_at, inbox_id, slice_count, run_tag, repo, branch, capture_mode, screenshot_note, links_truncated, page_width and page_height (the ORIGINAL page size in CSS pixels, before the extension scaled it to 1280 wide — so you never have to estimate how tall a page was), page_text and links, plus flags saying whether the stored text or screenshot is incomplete. NO IMAGES — get_clip_slices does that. " +
        "Newest first, default 5 (hard cap 50). Archived clips are excluded unless include_archived is true, so once you have handled a clip and archived its inbox item it stops coming back. " +
        "TWO KINDS OF SCREENSHOT, and capture_mode says which. 'visible' is the everyday one: a single photograph of what was ON SCREEN when Alex clipped, roughly one viewport, DELIBERATELY not the whole page and NOT a failure — screenshot_truncated is false for it because nothing went wrong. Never describe a visible clip as the full page, and never describe it as truncated or incomplete; say it shows the visible screen. 'full' means the whole page was photographed, which Alex triggers separately. Clips made before the two modes existed report 'full', which is correct — the visible mode did not exist then. " + "screenshot_truncated true means a FULL capture did not get the whole page. DO NOT GUESS WHY — screenshot_note says, in words, what the screenshot is and what went wrong if anything. Quote it rather than inventing a cause. A common one is a page whose content scrolls inside its own box, which no amount of capturing fixes. THE TEXT IS COMPLETE IN EVERY MODE, so answer from page_text and describe the picture for what it is. " +
        "links_truncated true means the page had more than 1,000 links and the rest were dropped at capture time — so if a listing seems missing from a big job board, say so rather than concluding it was not there. " +
        "Two response-only caps, each with its own flag: page_text is cut at 60,000 characters (page_text_truncated_in_response, with page_text_total_chars giving the real length) and links at 200 entries (links_truncated_in_response, with link_count). These are about the size of THIS reply; the separate text_truncated flag means the capture itself was cut short. Tier 1. " +
        CLIP_VOCAB,
      inputSchema: {
        limit: z.number().optional().describe("How many clips (default 5, hard cap 50)."),
        source: z
          .enum(["clipboard", "cli"])
          .optional()
          .describe("'clipboard' = a page captured by the Chrome extension. 'cli' = a report pushed by the Claude CLI. Omit for both. Use 'cli' when Alex says the CLI responded."),
        since_minutes: z
          .number()
          .optional()
          .describe("Only clips saved in the last N minutes. Measured on server arrival time, not the client's clock. Good for 'I just clipped two jobs' — try 30."),
        run_tag_prefix: z
          .string()
          .optional()
          .describe("Run tags STARTING WITH this text. A tag is <project-code>-s<step>-<4 random characters>, so passing this conversation's own project code (for example 'jobs-ax4', or 'parallel_threads') returns every report this thread has ever received, oldest to newest. A project code may contain underscores; the separators are always hyphens, and an underscore here is matched literally, not as a wildcard. Use it for 'what has the CLI told me in this conversation', where run_tag answers 'the one report from that prompt'. Cannot be combined with run_tag."),
        run_tag: z
          .string()
          .optional()
          .describe("Exact match on the run tag of a CLI report. Lowercase letters, digits, hyphens and underscores. Use the tag from the 'Run tag: <tag>' line of the prompt THIS conversation sent to the CLI — that is how you get the right report when several runs are in flight. Returns nothing if no report carries that tag, which means that run has not finished pushing yet."),
        include_archived: z
          .boolean()
          .optional()
          .describe("Default false. True also returns clips whose inbox item has been archived, i.e. ones already handled. Use it when Alex refers back to something from earlier."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getRecentClipsTool, args, token),
  );

  server.registerTool(
    "get_clip_slices",
    {
      title: "Get Clip Slices",
      description:
        "The screenshot of one clip, as actual images. The page was sliced top to bottom in the browser: 1280px wide, each slice at most 900px tall, overlapping by 50px so a line of text sitting on a cut is whole in one of the two neighbours — expect a little repetition between consecutive slices. " +
        "Returns a text block naming the slices and their sizes, then the images in page order. It always begins with the clip's screenshot_note, which says what you are actually looking at — most often ONE photograph of the visible screen rather than the whole page. Read it before describing the images, and never call a visible-screen capture the full page. At most 8 per call; if you ask for more the reply says so and tells you the `from` value to continue at. " +
        "COSTS REAL CONTEXT — every image lands in the conversation whether or not you end up needing it. Read the clip's page_text from get_recent_clips first and come here only when the layout or the visuals matter, or when the text came out thin or garbled. A CLI report has no screenshot. Tier 1. " +
        CLIP_VOCAB,
      inputSchema: {
        clip_id: z.string().describe("The clip's id, from get_recent_clips."),
        from: z.number().optional().describe("First slice number, 1-based, matching the file names (slice-01.jpg is 1). Default 1."),
        to: z.number().optional().describe("Last slice number, inclusive. Default: the final slice, subject to the 8-per-call cap."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getClipSlicesTool, args, token),
  );

  server.registerTool(
    "archive_inbox_item",
    {
      title: "Archive Inbox Item",
      description:
        "Hide a handled inbox item. Call this once you have DEALT WITH a clip or a CLI report — read it, answered it, filed what it needed — so it leaves Alex's inbox screen instead of sitting there looking unread. It disappears from the app live. " +
        "Records archive_reason 'processed' by default, which is what distinguishes it in Alex's archive from something binned as unwanted. Pass reason: 'discarded' instead when the item should NOT have been captured at all — a duplicate, a mistake, or something you and Alex agreed is not worth keeping. The two read very differently in his archive, so choose deliberately: 'processed' says you dealt with it, 'discarded' says it should never have been there. " +
        "Reversible in one call: pass archived: false to put it back, untriaged, with the reason cleared. Nothing is deleted either way, and the change is audited. " +
        "Takes the inbox_id, NOT the clip id — get_recent_clips returns both. Archiving does not touch the clip itself, which keeps its text and screenshot. Tier 2, no confirmation needed. " +
        "When you turned the capture into records (a job application, an item, an intention), pass outcome listing each { table, id }: it is appended to the capture's outcome, and items, intents, events and job_applications without a source_inbox_id are linked back to the capture (linked_back in the result). Pass source_app (an id from get_apps) when you know which app it belongs to.",
      inputSchema: {
        inbox_id: z.string().describe("The inbox item's id, from get_recent_clips (field: inbox_id) or get_inbox (field: id). Not the clip id."),
        outcome: z
          .array(z.object({ table: z.string(), id: z.string() }))
          .optional()
          .describe("Every record this capture became, e.g. [{ table: 'job_applications', id: '<uuid>' }]. Tables: items, intents, events, job_applications, or another table's name. Only with archiving."),
        source_app: z.string().nullable().optional().describe("The app this capture belongs to, an id from get_apps. Leave it out to keep the current value; null clears it."),
        archived: z
          .boolean()
          .optional()
          .describe("Default true (hide it). Pass false to un-archive and return it to the inbox."),
        reason: z
          .enum(["processed", "discarded"])
          .optional()
          .describe(
            "Why it is leaving the inbox. 'processed' (the default) means you dealt with it — read it, answered it, filed what it needed. 'discarded' means it should not have been captured: a duplicate, a mistake, or something Alex has said he does not want. Ignored when archived is false, since an un-archived row has no reason.",
          ),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(archiveInboxItemTool, args, token),
  );

  // --- Reminders (docs/technical-spec-reminders.md) ---
  server.registerTool(
    "create_reminder",
    {
      title: "Create Reminder",
      description:
        "Schedule one push notification to Alex's phone at a fixed time. Alex is in America/Los_Angeles: resolve 'at 9 tomorrow' in Pacific time and send due_at with the matching offset (-07:00 in daylight time, -08:00 in standard time). " +
        "Every reminder is backed by something visible in Alfred, because Android notifications are easily missed: link it to an existing intention (intent_id, from get_intents) or inbox item (inbox_id, from get_inbox), or pass neither and an inbox item with the same text is created for it. At most one of the two. " +
        "Tapping the notification opens the linked intention, else the inbox item. Rejects a due_at with no offset or in the past. started_by is required, and a scheduled task (task:*) is refused: it raises a signal and the dispatcher decides. Returns the reminder, including its inbox_id or intent_id. Tier 1.",
      inputSchema: {
        text: z.string().describe("The notification body Alex will see, short and self-explanatory, e.g. 'Call the dentist about Thursday'."),
        due_at: z.string().describe("When to fire: ISO 8601 WITH a UTC offset, e.g. 2026-10-01T09:00:00-07:00. A time with no offset is rejected. Must be in the future."),
        inbox_id: z.string().optional().describe("Link to this existing inbox item (get_inbox, field id). Omit when linking an intention."),
        intent_id: z.string().optional().describe("Link to this existing intention (get_intents, field id). Omit when linking an inbox item."),
        started_by: z.string().describe("Required. Who started it: \"alex\" when Alex asked for it, else \"chat\". A scheduled task (\"task:<job>\") is refused: tasks raise a signal instead."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createReminderTool, args, token),
  );

  server.registerTool(
    "get_reminders",
    {
      title: "Get Reminders",
      description:
        "List Alex's standalone reminders. Default: the scheduled (still pending) ones, soonest first. Pass state for others (sent, cancelled, no_subscription, or all, most recent first), and inbox_id or intent_id to see the reminders on one item. Times are UTC; convert to America/Los_Angeles when telling Alex. Tier 1.",
      inputSchema: {
        state: z.enum(["scheduled", "sent", "cancelled", "no_subscription", "all"]).optional().describe("Default 'scheduled'. 'all' returns every state."),
        inbox_id: z.string().optional().describe("Only reminders linked to this inbox item."),
        intent_id: z.string().optional().describe("Only reminders linked to this intention."),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getRemindersTool, args, token),
  );

  server.registerTool(
    "update_reminder",
    {
      title: "Update Reminder",
      description:
        "Change one reminder, by id (from get_reminders or create_reminder). Do ONE of: change text; reschedule with a new due_at (same rules as create_reminder — ISO 8601 with offset, in the future; this re-arms it as scheduled even if it was sent or cancelled); or cancel: true. Cancel cannot be combined with the others and does not apply to a reminder already sent. Audited and reversible. Tier 2.",
      inputSchema: {
        id: z.string().describe("The reminder's id."),
        text: z.string().optional().describe("New notification body."),
        due_at: z.string().optional().describe("New fire time, ISO 8601 WITH offset, in the future. Alex is in America/Los_Angeles."),
        cancel: z.boolean().optional().describe("true to cancel it. Nothing else may be passed with it."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateReminderTool, args, token),
  );

  // --- Arnold (docs/arnold_v1-technical-spec.md §5) ---
  server.registerTool(
    "get_arnold_plan",
    {
      title: "Get Arnold Plan",
      description:
        "Arnold's workout and wellbeing plan. Default: the ACTIVE plan and its goals in position order; with no active plan it returns { plan: null, goals: [] } (not an error). With plan_id, that plan (active or superseded). With history: true, plan headers newest first instead (the version chain: status, starts_on, ended_at, focus, change_summary, supersedes_plan_id). " +
        "The plan holds every number, time, limit and instruction: focus; change_summary; internal_notes, nudge_instructions, review_instructions and voice_notes (Claude only); review_cadence_days; notification_settings {window_start, window_end (HH:MM Pacific), max_nudges_per_day, max_encouragements_per_day, inbox_waiting_delay_minutes}; prompt_templates (paste-ready prompts, each starting \"Arnold:\"). Each goal: goal_key, label, intent_id, measure (elements = completed step elements, executions = done executions), target, period (day | week, weeks Monday to Sunday), usual_days, pace_checkpoints [{time, count}], notes. Plans are never edited; a change is a new plan via create_arnold_plan. Tier 1.",
      inputSchema: {
        plan_id: z.string().optional().describe("UUID of a plan. Omit for the active plan."),
        history: z.boolean().optional().describe("true for the version history (plan headers, newest first) instead of one plan."),
        ...readOptions(),
        limit: z.number().optional().describe("With history: max plans, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getArnoldPlanTool, args, token),
  );

  server.registerTool(
    "create_arnold_plan",
    {
      title: "Create Arnold Plan",
      description:
        "Create a new Arnold plan and its goals in ONE call. Call ONLY after Alex has approved the change in chat. The new plan is active immediately and SUPERSEDES the current one, which stays readable in history. A travel or rehab week is a new plan too: there are no pauses. " +
        "Tier 3: the first call (without confirmed) writes nothing and returns a readable `proposal` — a before-and-after against the active plan (goals NEW, CHANGED with what they were, REMOVED; notification settings with old values; which instructions changed) — show it to Alex, and call again with `confirmed: true` only after he says yes. A plan the database would refuse is refused at the proposal, with every reason listed. " +
        "RULES: plan fields are exactly focus, change_summary (required when replacing a plan: what changed and why), internal_notes, review_instructions, nudge_instructions, voice_notes, review_cadence_days (1-90, default 7), notification_settings (all five keys: window_start, window_end as HH:MM with start before end, max_nudges_per_day and max_encouragements_per_day 0-24, inbox_waiting_delay_minutes 0-1440), prompt_templates ({name: text}, every text starting \"Arnold:\"), starts_on (YYYY-MM-DD, default today Pacific). Goal fields are exactly goal_key (snake_case, unique in the plan, kept across versions), label, intent_id (an existing, unarchived intention), measure (elements | executions), target (1-1000), period (day | week), usual_days ([\"tue\",\"thu\"]), pace_checkpoints ([{\"time\":\"10:00\",\"count\":1}], times increasing, counts never above the target), notes. Unknown fields are refused. At most 20 goals. Returns the new plan and goals as get_arnold_plan does.",
      inputSchema: {
        plan: z.record(z.string(), z.unknown()).describe("The plan fields listed above."),
        goals: z.array(z.record(z.string(), z.unknown())).describe("The goals, in display order."),
        confirmed: z.boolean().optional().describe("true only after Alex has approved the proposal."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createArnoldPlanTool, args, token),
  );

  server.registerTool(
    "get_arnold_progress",
    {
      title: "Get Arnold Progress",
      description:
        "Progress on Arnold's goals, counted by the database (arnold_get_progress) so every caller gets the same numbers. Defaults: the active plan, today (Pacific). Returns { range, rows }: one row per goal per day (row_kind \"day\") and, for weekly goals, one per Monday-to-Sunday week (row_kind \"week\", counted over the whole week). " +
        "Row: goal_key, label, measure, period, local_date or week_start, count, target and met (daily goals on day rows; every week row), on_track (past days and weeks: met; today: met, or no passed pace checkpoint asks for more than count; current week: true once met, else null — judge it from days_left and usual_days; future: null), days_left (week rows, including today), usual_day, before_plan, checkpoints [{time, count, passed, count_by_time, met}] (daily goals), last_activity_at (the newest counted tick or execution — use it for \"hours since the last microworkout\"), execution_ids (for links). " +
        "Microworkout ticks are dated by each tick's own time, never by the execution's closed_at. At most 93 days; more than 400 rows are cut with a NOTE. With no active plan returns { plan: null, rows: [] }. Tier 1.",
      inputSchema: {
        date_from: z.string().optional().describe("Pacific date YYYY-MM-DD. Default: date_to."),
        date_to: z.string().optional().describe("Pacific date YYYY-MM-DD. Default: today."),
        plan_id: z.string().optional().describe("UUID of a plan. Omit for the active plan."),
        goal_key: z.string().optional().describe("Only this goal's rows."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getArnoldProgressTool, args, token),
  );

  // --- Homer (docs/homer-spec-homer-h4k.md phase D; method in .claude/skills/homer/SKILL.md) ---
  const homerReader = z.string().optional().describe("Reader key: alex (default), elise or vasti.");

  server.registerTool(
    "get_homer_plan",
    {
      title: "Get Homer Plan",
      description:
        "Homer's plan: the rules Alex tunes for his reading. Read it FIRST in every Homer conversation. Default: the ACTIVE plan as { plan }, with instructions (his taste rules, in his words) and settings: scales [{key, label, kind range|choice|multi, min, max, choices}] (ask them in this order and wording), default_verdict {liked_min_finished, otherwise}, tired_gap_days, quiet_after_days, suggestions. With no plan yet it returns { plan: null }: plan v1 is written in calibration. With plan_id, that version; with history: true, the version list newest first (no instructions or settings). Plans are never edited; a change is a new version via create_homer_plan. Tier 1.",
      inputSchema: {
        plan_id: z.string().optional().describe("UUID of a plan version. Omit for the active plan."),
        history: z.boolean().optional().describe("true for the version list instead of one plan."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getHomerPlanTool, args, token),
  );

  server.registerTool(
    "get_homer_readers",
    {
      title: "Get Homer Readers",
      description:
        "Homer's readers (alex, elise, vasti): id, key, name, notes. Alex and Elise share one Amazon account but not devices; Vasti uses the shared library. Suggestions are for Alex only in slice 1. Tier 1.",
      inputSchema: { ...readOptions() },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getHomerReadersTool, args, token),
  );

  server.registerTool(
    "get_homer_devices",
    {
      title: "Get Homer Devices",
      description:
        "Kindle devices and apps from the Amazon export, newest last_session first: device_id, family, friendly_name, owner_status (confirmed | proposed | unknown), reader (confirmed owner's key) and proposed_reader, owner_reason, first_session, last_session, sessions, hours. Use it to propose owners for unknown devices by series continuity, newest first. Tier 1.",
      inputSchema: {
        owner_status: z.union([z.enum(["confirmed", "proposed", "unknown"]), z.array(z.enum(["confirmed", "proposed", "unknown"]))])
          .optional().describe("Only devices with this owner status."),
        reader: z.string().optional().describe("Only devices this reader confirmed owns (a key)."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getHomerDevicesTool, args, token),
  );

  server.registerTool(
    "get_homer_books",
    {
      title: "Get Homer Books",
      description:
        "Books in Homer's library, by series and position: asin, title, author (every author, comma-separated), series_id, series_name, series_position, acquired, content_type. Filter by asin or series_id, or fetch by ids. For words in a title use search_homer_books. Kindle links are built from the ASIN, never stored: https://read.amazon.com/?asin=<ASIN> and https://www.amazon.com/dp/<ASIN>. Tier 1.",
      inputSchema: {
        asin: z.string().optional().describe("One book by its ASIN."),
        series_id: z.string().optional().describe("The books of one series."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getHomerBooksTool, args, token),
  );

  server.registerTool(
    "search_homer_books",
    {
      title: "Search Homer Books",
      description:
        "Find books in Homer's library by words in the title and/or the author (case-insensitive, matched literally). Use it to match a title from Alex's weekly Kindle clip or from chat to a book before recording a read. Same fields as get_homer_books. Tier 1.",
      inputSchema: {
        text: z.string().optional().describe("Words in the title."),
        author: z.string().optional().describe("Words in the author."),
        series_id: z.string().optional().describe("Only books of this series."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(searchHomerBooksTool, args, token),
  );

  server.registerTool(
    "get_homer_series",
    {
      title: "Get Homer Series",
      description:
        "Every series a reader has read or judged, newest read first, from homer_series_verdicts: series_id, series_name, series_asin, author, notes, books_finished, books_started, highest_position_finished, last_finished_on, last_read_on, stored_verdict, verdict (the stored one, else the active plan's default), is_default, note. With no plan, default verdicts are null. " +
        "include adds: books (the library's books in the series, by position), taste_profile (the reader's description and scores, or null), genres (with is_example), availability (available_position, upcoming_position, upcoming_release_date, availability_checked_on, availability_source). Use books + taste_profile + genres for calibration. ids are series ids. Tier 1.",
      inputSchema: {
        reader: homerReader,
        verdict: z.union([z.enum(["loved", "liked", "tired", "didnt_click", "never"]),
          z.array(z.enum(["loved", "liked", "tired", "didnt_click", "never"]))]).optional().describe("Only these effective verdicts."),
        is_default: z.boolean().optional().describe("true: only default verdicts; false: only stored ones."),
        name: z.string().optional().describe("Words in the series name."),
        ...readOptions({ include: ["books", "taste_profile", "genres", "availability"] }),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getHomerSeriesTool, args, token),
  );

  server.registerTool(
    "get_homer_reads",
    {
      title: "Get Homer Reads",
      description:
        "Reads (one per book per device from the export; clip and chat reads have no device), latest first: book_id, device_id, reader, started_on, finished_on (null = not finished), hours, completion (automatic | manual from Amazon, implied = the reader went on in the series), source (export | clip | chat), plus asin, title, author, series_id, series_name, series_position. " +
        "reader defaults to alex; \"any\" for every reader, \"none\" for reads on devices with no owner (use these to propose device owners). date_from/date_to match finished_on, or started_on for unfinished reads. Tier 1.",
      inputSchema: {
        reader: z.string().optional().describe("Reader key (default alex), \"any\" or \"none\"."),
        book_id: z.string().optional().describe("Only reads of this book."),
        series_id: z.string().optional().describe("Only reads of this series's books."),
        source: z.union([z.enum(["export", "clip", "chat"]), z.array(z.enum(["export", "clip", "chat"]))]).optional()
          .describe("Only reads from this source."),
        finished: z.boolean().optional().describe("true: only finished reads; false: only unfinished."),
        date_from: z.string().optional().describe("YYYY-MM-DD."),
        date_to: z.string().optional().describe("YYYY-MM-DD."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getHomerReadsTool, args, token),
  );

  server.registerTool(
    "get_homer_taste_profiles",
    {
      title: "Get Homer Taste Profiles",
      description:
        "The reader's taste profiles, one per series, latest first: series_id, series_name, description (in the reader's words, whole), scores (keyed by the plan's scale keys), plan_id (the version the scores were checked against), updated_at. Compare a new answer with these before saving one, and point out a clash on the same scale. Tier 1.",
      inputSchema: {
        reader: homerReader,
        series_id: z.string().optional().describe("Only this series's profile."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getHomerTasteProfilesTool, args, token),
  );

  server.registerTool(
    "get_homer_genres",
    {
      title: "Get Homer Genres",
      description:
        "Homer's genres, in sort order: name, description, status (proposed | accepted), sort_order, and series [{series_id, name, is_example}]. Each genre has its own read-next queue. Archived genres are left out unless include_archived. Tier 1.",
      inputSchema: {
        status: z.union([z.enum(["proposed", "accepted"]), z.array(z.enum(["proposed", "accepted"]))]).optional()
          .describe("Only genres with this status."),
        include_archived: z.boolean().optional().describe("true to include archived genres."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getHomerGenresTool, args, token),
  );

  server.registerTool(
    "get_homer_queue",
    {
      title: "Get Homer Queue",
      description:
        "The reader's read-next queue items, grouped by genre in position order: genre_id, genre_name, kind (book | series | pick_up_again), title, author, asin, why, on_kindle_unlimited, ku_checked_on, verified_on, status (queued | maybe_later | reading | read | never), position. Queue status is not a verdict. Read it before suggesting, so nothing already queued is repeated. Dropped (archived) items are left out unless include_archived. Tier 1.",
      inputSchema: {
        reader: homerReader,
        genre_id: z.string().optional().describe("Only this genre's queue."),
        unsorted: z.boolean().optional().describe("true: only items not sorted into a genre yet."),
        status: z.union([z.enum(["queued", "maybe_later", "reading", "read", "never"]),
          z.array(z.enum(["queued", "maybe_later", "reading", "read", "never"]))]).optional().describe("Only these statuses."),
        include_archived: z.boolean().optional().describe("true to include dropped items."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getHomerQueueTool, args, token),
  );

  server.registerTool(
    "get_homer_quiet_series",
    {
      title: "Get Homer Quiet Series",
      description:
        "The reader's liked, loved and tired series (stored or default verdict), longest quiet first, from homer_quiet_series: series_id, series_name, verdict, is_default, books_finished, last_finished_title, last_finished_position, last_read_on, days_since, quiet_after_days, is_quiet, tired_gap_passed (tired only), next_position/next_title/next_asin (the next published book the library holds), available_position, books_behind (null until availability is checked: say \"not checked yet\", not 0), is_caught_up, upcoming_position, upcoming_release_date (never offer an upcoming book as available), availability_checked_on. " +
        "Use it for \"what's gone quiet\", \"where am I behind\" and \"pick it up again?\". only_quiet: true keeps what the Homer tab shows (quiet liked or loved series; tired ones only once past the gap). Empty until a plan exists. Tier 1.",
      inputSchema: {
        reader: homerReader,
        only_quiet: z.boolean().optional().describe("true: only series that have gone quiet (tired ones once past their gap)."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getHomerQuietSeriesTool, args, token),
  );

  // Homer writes (s15b).
  const homerVerdict = z.enum(["loved", "liked", "tired", "didnt_click"]);
  const homerSubject = {
    series_id: z.string().optional().describe("The series (pass exactly one of series_id, book_id, author)."),
    book_id: z.string().optional().describe("The book."),
    author: z.string().optional().describe("The author's name."),
  };

  server.registerTool(
    "create_homer_plan",
    {
      title: "Create Homer Plan",
      description:
        "Save a new version of Homer's plan; it SUPERSEDES the active one at once, which stays readable in history. Plans are never edited. Draft the WHOLE plan: instructions (his taste rules, in his words) and every settings key (scales, default_verdict, tired_gap_days, quiet_after_days, suggestions); keep scale keys stable across versions. change_summary (what changed and why) is required when replacing a plan. " +
        "Tier 3: the first call (without confirmed) writes nothing and returns a readable `proposal`: a before-and-after against the active plan (scales added, removed or changed, and whether their order changed; other settings with old and new values; instructions old and new when changed). Settings the database would refuse are refused at the proposal (homer_plan_settings_problem). Show it to Alex and call again with confirmed: true only after his explicit OK. Returns { plan }.",
      inputSchema: {
        instructions: z.string().describe("The taste rules and what Alex wants in suggestions, in his words."),
        settings: z.record(z.string(), z.unknown()).describe("scales, default_verdict, tired_gap_days, quiet_after_days, suggestions."),
        change_summary: z.string().optional().describe("What changed and why. Required when replacing a plan."),
        written_by: z.enum(["claude", "alex"]).optional().describe("Who drafted it (default claude)."),
        confirmed: z.boolean().optional().describe("true only after Alex has approved the proposal."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createHomerPlanTool, args, token),
  );

  server.registerTool(
    "create_homer_never",
    {
      title: "Create Homer Never",
      description:
        "The ONLY way to set or lift a \"never\" (never suggest this series, book or author again). Use it only when Alex says it, in words like \"never again\"; never infer it from a quit book. It writes set_by = alex. " +
        "With lift: true and the replacing verdict (loved, liked, tired or didnt_click), it lifts an existing never instead, also as Alex. Refused: setting a never that exists, lifting where there is none, lifting without a verdict. " +
        "Tier 3: the first call (without confirmed) writes nothing and returns a readable `proposal` (what is blocked or unblocked, and the current verdict). Show it and call again with confirmed: true after his OK. Returns the verdict row.",
      inputSchema: {
        reader: homerReader,
        ...homerSubject,
        lift: z.boolean().optional().describe("true to lift an existing never."),
        verdict: homerVerdict.optional().describe("With lift: the verdict it becomes."),
        note: z.string().optional().describe("Why, in Alex's words."),
        confirmed: z.boolean().optional().describe("true only after Alex has approved the proposal."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createHomerNeverTool, args, token),
  );

  server.registerTool(
    "update_homer_verdict",
    {
      title: "Update Homer Verdict",
      description:
        "Store the reader's verdict on a series, book or author: loved, liked, tired (liked and burned out: counts as liked for similar books; the series comes back as \"pick it up again?\" after the plan's tired_gap_days) or didnt_click, with a note. A stored verdict beats the plan's default. Refuses never, and refuses changing a never: both go through create_homer_never. Written as set_by claude. Tier 2.",
      inputSchema: {
        reader: homerReader,
        ...homerSubject,
        verdict: homerVerdict.describe("loved, liked, tired or didnt_click."),
        note: z.string().optional().describe("Why, in Alex's words."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateHomerVerdictTool, args, token),
  );

  server.registerTool(
    "create_homer_book",
    {
      title: "Create Homer Book",
      description:
        "Add a book Homer doesn't know yet (a new title from the weekly clip or from chat), and its series if that is new too, through homer_import_batch, the same path as the Amazon import. An ASIN Homer already has is returned unchanged ({ created: false }). An existing series is only referenced, never renamed. A new series needs series_name. Then record the read with create_homer_read. Tier 1.",
      inputSchema: {
        asin: z.string().describe("The book's ASIN."),
        title: z.string().describe("The title."),
        author: z.string().optional().describe("Every author, comma-separated, \"First Last\"."),
        series_asin: z.string().optional().describe("The series's ASIN, when known."),
        series_name: z.string().optional().describe("The series name (required for a new series)."),
        series_position: z.number().optional().describe("Its number in the series."),
        acquired: z.enum(["purchase", "kindle_unlimited", "prime_reading", "sample", "library", "other"]).optional()
          .describe("How it was acquired."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createHomerBookTool, args, token),
  );

  server.registerTool(
    "create_homer_read",
    {
      title: "Create Homer Read",
      description:
        "Record a read from chat (\"finished X\") or the weekly Kindle clip: source chat (default) or clip, with started_on and/or finished_on, optional hours. No device; reader defaults to alex. Refuses an ASIN Homer doesn't have (add it with create_homer_book first) and a second open chat or clip read of the same book by the same reader (finish or fix it with update_homer_read). An open export read is left alone: the next import would overwrite a finish written onto it. Tier 1.",
      inputSchema: {
        reader: homerReader,
        asin: z.string().describe("The book's ASIN (find it with search_homer_books)."),
        source: z.enum(["chat", "clip"]).optional().describe("chat (default) or clip."),
        started_on: z.string().optional().describe("YYYY-MM-DD."),
        finished_on: z.string().optional().describe("YYYY-MM-DD."),
        hours: z.number().optional().describe("Reading hours, if known."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createHomerReadTool, args, token),
  );

  server.registerTool(
    "update_homer_read",
    {
      title: "Update Homer Read",
      description:
        "Fix or finish a read: started_on, finished_on (null to un-finish), hours, reader (a key), completion (manual, or null). The finish can't be before the start. On an export read, dates, hours and completion are reset by the next import re-run (the result says so); its reader is kept. Tier 2.",
      inputSchema: {
        read_id: z.string().describe("The read's id."),
        started_on: z.string().nullable().optional().describe("YYYY-MM-DD, or null."),
        finished_on: z.string().nullable().optional().describe("YYYY-MM-DD, or null to un-finish."),
        hours: z.number().nullable().optional().describe("Reading hours, or null."),
        reader: z.string().optional().describe("The reader's key."),
        completion: z.enum(["manual"]).nullable().optional().describe("manual, or null."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateHomerReadTool, args, token),
  );

  server.registerTool(
    "update_homer_device",
    {
      title: "Update Homer Device",
      description:
        "Propose or confirm a device's owner. propose_owner stores a proposal (shown to Alex in a short list, newest device first, with the series-continuity evidence); confirm_owner sets the owner after Alex confirms, clears the proposal, and the database moves the device's reads to that reader. A confirmed device can't be re-proposed; use confirm_owner to change it. Tier 2.",
      inputSchema: {
        device_id: z.string().describe("The export's device id (from get_homer_devices)."),
        propose_owner: z.string().optional().describe("Reader key to propose."),
        confirm_owner: z.string().optional().describe("Reader key Alex confirmed."),
        owner_reason: z.string().optional().describe("The evidence, e.g. \"read Solo 1-3; Alex's Kindle went on with 4-7\"."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateHomerDeviceTool, args, token),
  );

  server.registerTool(
    "update_homer_series",
    {
      title: "Update Homer Series",
      description:
        "Notes and availability on a series, from Claude's web check: available_position (highest book already published), upcoming_position and upcoming_release_date (the next announced book, e.g. a pre-order; a date needs a position, and upcoming must be after available), availability_checked_on (default today when an availability field changes) and availability_source (where you checked, in a few words). null clears a field. An upcoming book is never offered as available. Tier 2.",
      inputSchema: {
        series_id: z.string().describe("The series's id."),
        notes: z.string().nullable().optional().describe("Free notes, or null."),
        available_position: z.number().nullable().optional().describe("Highest published position, or null."),
        upcoming_position: z.number().nullable().optional().describe("Next announced position, or null."),
        upcoming_release_date: z.string().nullable().optional().describe("YYYY-MM-DD, or null."),
        availability_checked_on: z.string().nullable().optional().describe("YYYY-MM-DD (default today)."),
        availability_source: z.string().nullable().optional().describe("Where you checked."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateHomerSeriesTool, args, token),
  );

  server.registerTool(
    "update_homer_taste_profile",
    {
      title: "Update Homer Taste Profile",
      description:
        "Save the reader's taste profile for a series: description (free text first, in their words) and/or scores, keyed by the active plan's scale keys. Scores are checked first against the active plan (homer_scores_problem), so an unknown key or a value outside a scale is refused with the reason; with no plan, scores are refused. Compare with the stored profiles first (get_homer_taste_profiles) and point out clashes. Tier 2.",
      inputSchema: {
        reader: homerReader,
        series_id: z.string().describe("The series's id."),
        description: z.string().nullable().optional().describe("In the reader's words."),
        scores: z.record(z.string(), z.unknown()).optional().describe("{ scale_key: value } from the plan's scales."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateHomerTasteProfileTool, args, token),
  );

  server.registerTool(
    "update_homer_genre",
    {
      title: "Update Homer Genre",
      description:
        "Create or edit a genre and add its series. genre_id edits one (name renames it); name alone finds a live genre by name or creates it as proposed. description, status (proposed | accepted), sort_order, archived (true or false). series [{series_id, is_example}] adds series or changes is_example; removing a series isn't offered (link rows can't be soft-deleted). The genre is written first: if its series then fail, the error says the genre was saved and gives its id. Tier 2.",
      inputSchema: {
        genre_id: z.string().optional().describe("Edit this genre."),
        name: z.string().optional().describe("Name (create, find, or rename with genre_id)."),
        description: z.string().nullable().optional().describe("What belongs in it."),
        status: z.enum(["proposed", "accepted"]).optional().describe("proposed or accepted."),
        sort_order: z.number().optional().describe("Display order."),
        archived: z.boolean().optional().describe("true to archive, false to restore."),
        series: z.array(z.object({ series_id: z.string(), is_example: z.boolean().optional() })).optional()
          .describe("Series to add, or to change is_example on."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateHomerGenreTool, args, token),
  );

  server.registerTool(
    "create_homer_queue_items",
    {
      title: "Create Homer Queue Items",
      description:
        "Append verified suggestions to the reader's read-next queues (at most 20 per call; all or nothing), each at the end of its genre's queue (no genre_id = not sorted yet). Every item needs verified_on (the day you confirmed it exists and is published, by web search); on_kindle_unlimited needs ku_checked_on. why says what it shares with the example series, by name. Refused: an unverified item, KU without its date, an ASIN already live in the queue. Never queue a never or an unreleased book. Tier 1.",
      inputSchema: {
        reader: homerReader,
        items: z.array(z.object({
          title: z.string(),
          author: z.string().optional(),
          asin: z.string().optional(),
          kind: z.enum(["book", "series", "pick_up_again"]).optional(),
          genre_id: z.string().optional(),
          series_id: z.string().optional(),
          book_id: z.string().optional(),
          why: z.string().optional(),
          verified_on: z.string(),
          on_kindle_unlimited: z.boolean().optional(),
          ku_checked_on: z.string().optional(),
          status: z.enum(["queued", "maybe_later", "reading", "read", "never"]).optional(),
        })).describe("The suggestions."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createHomerQueueItemsTool, args, token),
  );

  server.registerTool(
    "update_homer_queue_item",
    {
      title: "Update Homer Queue Item",
      description:
        "Change a queue item as Alex talks, without asking: status (queued, maybe_later, reading, read, never; a queue status, not a verdict), genre_id (null = not sorted yet), move with after_id or before_id (a live item in the same genre; the item lands between neighbours), drop (archives it) or restore. Tier 2.",
      inputSchema: {
        item_id: z.string().describe("The queue item's id."),
        status: z.enum(["queued", "maybe_later", "reading", "read", "never"]).optional(),
        genre_id: z.string().nullable().optional().describe("Move to this genre, or null."),
        after_id: z.string().optional().describe("Place it right after this item."),
        before_id: z.string().optional().describe("Place it right before this item."),
        drop: z.boolean().optional().describe("true to drop it (archived, not deleted)."),
        restore: z.boolean().optional().describe("true to bring a dropped item back."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateHomerQueueItemTool, args, token),
  );

  // --- Switchboard: the SQL approval queue (docs/technical-spec-switchboard2-h8r.md §8.1) ---
  server.registerTool(
    "get_switchboard_run",
    {
      title: "Get Switchboard Run",
      description:
        "One action in the Switchboard approval queue and one of its runs. Pass exactly one of action_id, run_id or project_code. With action_id (the id in a chat line \"git <action id> done\", \"sf <action id> done\" or \"sb <action id> done\"): the action and its latest run (null if it has never run); use this to review queued SQL before issuing a link. With run_id (the id in a chat message \"sql <run id>\"): that run and its action. With project_code (\"check the git run for switchboard2-h8r\"): that project's latest action, of any kind, and its latest run. " +
        "Returns { action, run }. action: id, kind, project_code, status (queued | link_issued | consumed | succeeded | failed | cancelled), headline, fingerprint, payload (for kind sql, the whole SQL in payload.sql, never cut), chat_url, needs_click, link_expires_at, link_used_at, created_by, created_at, updated_at. run: id, action_id, mode (dry_run | real), summary, result (null once pruned after 30 days), result_pruned_at, started_at, finished_at. " +
        "For kind git: status succeeded means the command ran and exited 0, so it COMPLETED, even if it changed nothing (a gitsync with nothing to merge); failed means a non-zero exit or a helper refusal. The run summary ends with the command's own \"Result:\" line; report that. " +
        "For kind sf_check, the same: succeeded means the check ran and returned (result.output holds the kept fields as JSON, then a \"Result:\" line); failed means sf failed or the helper refused before sf ran (not a sandbox, production, not in orgs.json), or its link expired unclicked and it never ran (one queued before links, s86pa, could instead expire unrun after 10 minutes, result.expired true); cancelled means Alex chose Don't run. " +
        "For kind sb_setup, the same: succeeded means sb exited 0; failed means sb or the helper refused, or a write was declined; the summary ends with sb's own last line. Tier 1.",
      inputSchema: {
        action_id: z.string().optional().describe("UUID of the action."),
        run_id: z.string().optional().describe("UUID of the run."),
        project_code: z.string().optional().describe("A project code, e.g. switchboard2-h8r: its latest action."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getSwitchboardRunTool, args, token),
  );

  server.registerTool(
    "get_claim_state",
    {
      title: "Get Claim State",
      description:
        "Who holds what across the CLI threads, per repo: each project's claims (files, folders and db: items, each with kind and claimed_at) and the live blocks (a project that asked for an item another holds and was refused: waiter, holder, item, since). " +
        "This is the state as of the LAST CLAIM CHANGE in that repo (claim, release, yield, cleanup, gitpush checkpoint or finish). It is posted only on change, never on a timer, so an old posted_at means nothing has changed since, not that it is stale. " +
        "get_claim_blocks is different: the history of block episodes, for patterns over time; use this for now. Repos with overwatch posting off (the client Salesforce repos, for now) don't appear. " +
        "Optional filters: repo (its repos.json key, or the last folder name, e.g. alfred-v5) and project_code (keeps only that project's claims, and the blocks where it is the waiter or the holder). " +
        "Returns { repos: [{ repo, name, posted_at, source_host, holders: { <project code>: [{ item, kind, claimed_at }] }, blocks: [{ waiter, holder, item, since }] }] }. Tier 1.",
      inputSchema: {
        repo: z.string().optional().describe("A repos.json key, e.g. C:\\Users\\Alex\\projects\\alfred-v5, or its last folder name, e.g. alfred-v5."),
        project_code: z.string().optional().describe("A project code, e.g. switchboard2-h8r: only its claims, and blocks where it waits or holds."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getClaimStateTool, args, token),
  );

  server.registerTool(
    "issue_switchboard_link",
    {
      title: "Issue Switchboard Link",
      description:
        "Issue the single-use approval link for a queued action, after reviewing its SQL with get_switchboard_run. Pass the fingerprint you reviewed: a different one is refused and no link is made. The link lasts 30 minutes, and Alex clicks it to approve; nothing runs until then. " +
        "One live link at a time per project code: a second for that project is refused until the first is used or expires; another project's link doesn't stop it. An action already consumed is refused; queue it again. Returns { action_id, url, expires_at, headline }. Give the url whole: its kind and exp tell Alex's tile what the link is. The url appears only here; the database keeps its hash. Tier 2.",
      inputSchema: {
        action_id: z.string().describe("UUID of the action."),
        fingerprint: z.string().describe("The action's fingerprint as get_switchboard_run showed it."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(issueSwitchboardLinkTool, args, token),
  );

  server.registerTool(
    "queue_switchboard_git",
    {
      title: "Queue Switchboard Git",
      description:
        "Queue one git command (gitcom, gitsync, gitnewtree or gitpush) for a project and issue its single-use approval link in the same call. Nothing runs until Alex clicks Approve; then the desktop helper runs it in that project's worktree. Git has no dry run. " +
        "Keys by command: gitcom takes message, include_unclaimed (main only); gitsync takes nothing; gitnewtree takes install and repo: FILL IN repo with the repo's absolute path (a repos.json key, e.g. C:\\Users\\Alex\\projects\\alfred-v5), since a code with no worktree yet names no repo, plus client and lane to register the project on the panel (client: the client's slug; lane: Fast track, Main, Side road or Country road) and main: true to bind main instead of making a worktree; gitpush takes mode (push | checkpoint | finish), and for a Finish finish (phase | project-done), for a Checkpoint paths (a list) or all: true, and db (release | keep), plus message. Any other key is refused. " +
        "NO PROD DEPLOY (w3k s9): no_prod_deploy: true, on gitpush finish only, for a Salesforce repo's Finish when no production deploy is recorded for the project; gitpush refuses such a Finish by link without it. Approving is Alex's word that nothing from the project went to production, and the headline and approve page say so. Pass it only when he has said nothing went out; refused on any other command or mode, and the helper refuses it outside a Salesforce repo. " +
        "One live link per project code, as issue_switchboard_link. Returns { action_id, url, expires_at, headline, payload, next }. Give Alex the url whole. Nothing is posted at approval: once he approves, the result line (git <action id> done or failed) arrives in this chat by itself when the command finishes. Tell him that, and that he can also say \"check the git run\" (get_switchboard_run). If it says queued but no link, the action exists: issue its link later with issue_switchboard_link. " +
        "CHAINED LINK (s90d): then_send, the run tag of the CLI prompt in this same reply, makes one link run the command and then, only if it succeeds, send that prompt into the same project's window when Alex taps the tile. Only on gitsync, and gitpush checkpoint or push; never gitcom, gitnewtree or a Finish. The tag must be this project's own: <project_code>-s<step>-<4 characters>, at most 40 characters. The chain link REPLACES BOTH the git link and the Send link: give no Send link, and the reply still ends with the prompt block. Never chain the checkpoint right after a test: Alex checks the test's result first. The result arrives as \"git <id> done; prompt sent\", \"git <id> done; send not run: <reason>\" or \"git <id> failed; send not run\". Tier 2.",
      // sb3 B3: strict, so a key this tool doesn't take is refused before the handler (and so before any link),
      // never dropped silently; the JSON schema says additionalProperties: false.
      inputSchema: z.object({
        project_code: z.string().describe("The project code, e.g. switchboard2-h8r; main's code for main."),
        command: z.enum(["gitcom", "gitsync", "gitnewtree", "gitpush"]).describe("The git command."),
        mode: z.enum(["push", "checkpoint", "finish"]).optional().describe("gitpush only."),
        finish: z.enum(["phase", "project-done"]).optional().describe("gitpush finish only."),
        paths: z.array(z.string()).optional().describe("gitpush checkpoint: repo-relative paths."),
        all: z.boolean().optional().describe("gitpush checkpoint: every uncommitted path, instead of paths."),
        db: z.enum(["release", "keep"]).optional().describe("gitpush checkpoint: release (default) or keep the db: claims."),
        message: z.string().optional().describe("Commit message: one line, at most 200 characters, no double quote."),
        include_unclaimed: z.enum(["all", "none"]).optional().describe("gitcom or gitpush on main: unclaimed changes."),
        install: z.boolean().optional().describe("gitnewtree: run npm install."),
        repo: z.string().optional().describe("gitnewtree only: the repo's absolute path, e.g. C:\\Users\\Alex\\projects\\alfred-v5, no trailing backslash."),
        client: z.string().optional().describe("gitnewtree only: the client's slug (lowercase letters, digits and hyphens), registering the project on the panel."),
        lane: z.enum(["Fast track", "Main", "Side road", "Country road"]).optional().describe("gitnewtree only: the project's lane on the panel."),
        main: z.literal(true).optional().describe("gitnewtree only, true only: bind main instead of making a worktree."),
        then_send: z.string().optional().describe("Chain: the run tag of the prompt in this reply, sent at Alex's tap only if the command succeeds. gitsync, gitpush checkpoint or push only; this project's own tag."),
        no_prod_deploy: z.boolean().optional().describe("gitpush finish only, true only: a Salesforce repo's Finish with no production deploy recorded; approving confirms nothing went to production."),
        chat_url: z.string().optional().describe("Optional; don't guess it, the extension remembers the chat. Only a https://claude.ai/chat/<uuid> address is used."),
      }).strict(),
    },
    async (args: Record<string, unknown>) => runToolForMcp(queueSwitchboardGitTool, args, token),
  );

  // sb3_pages-h6v B3: the Switchboard 3 run pages, Claude's side. Approval is only Alex's click on the page.
  server.registerTool(
    "queue_switchboard_run_request",
    {
      title: "Queue Switchboard Run Request",
      description:
        "Queue a Switchboard 3 run request (a pre-check and rehearsal, a production data operation, an undo, a check of what happened, or a delete of sandbox test data) for a run page. It issues no link and runs nothing: then call issue_switchboard_run_link, and only Alex's Approve on that page approves anything. " +
        "request is the request of spec 4.1: page (precheck, dataop, undo, check, delete_test_data or remove_temp_code), project_code, headline, orgs (the target, and the rehearsal sandbox), problem {label, sentence} and side_effects in diagnosis's words, operation, selected_by, counts, undo, steps (the step codes), and optional diagnosis_allows, details and code. " +
        "An Id list (selected_by.kind ids) carries exactly one details.queries entry labelled \"records\": the query that lists the Ids. " +
        "A filter (selected_by.kind filter) carries exactly one labelled \"records\", its query on production, and exactly one labelled \"sandbox records\" when selected_by.sandbox_text is set (none otherwise). Each one's WHERE clause is only comparisons <field> <op> <value> joined by AND: no OR, NOT, IN, LIKE, INCLUDES, EXCLUDES or brackets, and no relative date (LAST_N_DAYS:30, TODAY, THIS_MONTH and the like); use a fixed date or datetime, e.g. CreatedDate < 2026-11-20T00:00:00Z. " +
        "A file of rows (selected_by.kind file) selects only on an insert, upsert or multi (an update or delete picks records that exist, by ids or filter) and needs no records query: selected_by.text says the rows in words; on an insert or upsert, operation.file names the file of rows on the PC, and operation.file_sha256 is that file's SHA-256, 64 lower-case hex characters. A multi has no file on the operation: each entry of operation.steps that has a file names its own file and file_sha256, and may carry match_field and label_plural, e.g. {object: Account, kind: insert, count: 3, label_plural: Accounts, file: accounts.csv, file_sha256, match_field: Ext_Key__c}; at least one step has a file, and every step is an insert, for now. Each multi step that has its own file carries its own file_sha256 too; a file_sha256 in any other shape, or with no file, is refused. " +
        "A pre-check, and a correction, lists its steps in the module's order: count_listed or count_filter, login_can_change, list_automation, save_backup, create_test, rehearse_operation, rehearse_undo, then delete_test or keep_test; a delete's is count_listed or count_filter, login_can_delete (in place of login_can_change), list_automation, save_backup, count_children, check_blanked_links, check_blocking_links, create_test, rehearse_operation, then delete_test or keep_test, with no rehearse_undo (a delete has no undo run). count_children, check_blanked_links, check_blocking_links and login_can_delete go on a delete only. check_in_bin, check_parents_exist and check_unique_unused are refused: the module no longer runs them. " +
        "An insert's pre-check, data operation and correction name operation.match_field, the field each row is matched by; so does each multi insert step with a file. Across several objects every step is an insert, for now, whether selected by ids or by file. A multi step may list refs, its reference columns \"<Field>@<step>\" (e.g. AccountId@1), each naming an earlier step by its number, 1-based, one step per field; the first step has none. A step may carry pause_before: true, and its write_step then carries it too: the run asks for that step's own count before it runs. " +
        "An undo page is worded by the kind of run it undoes: an update's puts back from the backup; an insert's deletes what the run created, by the Ids it saved; an upsert's puts back the updated and deletes the created, so it carries counts.update and counts.create, each an upper bound beside counts.undo_up_to. A run across several objects has no undo page: its undo is backup only, and an undo page for one is refused. " +
        "THE RESTORES ARE GONE: an undelete is refused (\"An undelete is no longer offered: a restore is done by hand in the Salesforce Recycle Bin, and the delete's full backup is on your PC.\"), and so is a delete's undo page (\"A delete has no undo run: …\"); a delete's undo is level backup_only, and its page says the restore is by hand. A stored one's page offers nothing. " +
        "A delete's or an upsert's pre-check run reports what it read as reads: on a delete {knock_on_counts: {children, links_blanked, links_blocking}, each a whole number 0 or more, undo_until, an ISO date and time with its zone: until when the recycle bin keeps them, for a restore by hand}; on an upsert {blank_fields: {field: n}}, each field an API name and n, 1 or more, the records whose empty cell would clear a value the org holds; nothing else, and only with ok true. get_switchboard_run shows it in run.result. " +
        "undo.cannot_undo is a list of sentences in diagnosis's words, saying what the undo can't put back: one or more, never an empty list (leave it out instead). It goes on a pre-check, data operation or correction, and a delete needs at least one. The page shows it as its own block before Approve. " +
        "A LOGIC RUN (operation.kind logic) re-runs logic by a temporary batch class: operation {kind: logic, object, object_label, fields: [the fields the class writes], class: {name, test_class, files: [repo paths], commit, input}}, with no field, value or file. It selects by a filter only (ids or file is refused). class.input is ids up to 50,000 records, else search: on ids the class is given the pre-check's Ids; on search it finds its own records, the run counts them first, and a record changed since the pre-check stops it. " +
        "A logic run names code_review {review_id, commit}, the review of class.commit (required on its data operation; a different commit is refused); predicted {test_records: [{label, before: {field: value}, after: {field: value}}], counts: {before, goal, knock_on}}, shown at the rehearsal and the read-back; and temp_code {delete_after, from: client or request, reason (needed when from is request), removal_test}, removal_test an existing production test class, never the class's own test_class. Its undo is level backup_only with at least one cannot_undo sentence, and it has no undo page. " +
        "A logic pre-check's steps are count_filter, login_can_change, list_automation, save_backup, confirm_sandbox_code, run_sandbox_tests, create_test, rehearse_operation, check_predicted, check_search_count, rehearse_remove, delete_test, in that order (no rehearse_undo); its run reports the rehearsal as {check: rehearsal, org: sandbox, commit: operation.class.commit} (a missing or other commit is refused at the pre-check), and the sandbox tests as the check {check: tests, org: sandbox, count, commit: operation.class.commit} (the same), only when its steps include run_sandbox_tests (a records_filter correction runs none, reports none, and keeps the tests it has). Its data operation's are still_match_backup, login_can_write, automation_unchanged, validate_class, deploy_class, confirm_reviewed_code, type_count, then count_search (search) or upload_ids (ids), write, read_back, remove_class, then delete_id_file (ids input only: the Id file is a ContentVersion, which the destructive deploy can't remove), save_results. A code correction runs again the sandbox tests, the six rehearsal steps and the code review; a value, file, records or field edit is refused (changing the fields changes the class: a code correction). code_review.review_id is a lower-case uuid. " +
        "Its run reports write {changed, rows, job: {batches_done, batches, errors}, input, id_file: deleted, left or none}, and on a stop or failure class_kept {name, why} beside write; id_file none on ids input only when it stopped before upload_ids (ok true, pass false, no job), kept as none (262); read still_left for what is left. A file left behind never reads clean. A write report the runner refuses keeps only {report_refused: why} as its outcome, and on a logic run also class_kept and (ids input) id_file left, so still_left assumes both are left until the removal page confirms. What a logic run left is removed by its own page, remove_temp_code: one production org (role target); operation {kind: remove_class, object, object_label, class: {name, test_class, files, commit}}; removal_of {request_id, run_tag}, the logic data operation that left it; temp_code {removal_test}, the data operation's; steps by the logic run's outcome still_left {class, id_file}: find_kept_class, validate_removal, type_count, remove_class, delete_id_file, confirm_gone, save_results (delete_id_file left out when no Id file is left: its write.id_file deleted or none, search input, or a removal page deleted it), or with only the Id file left find_kept_class, type_count, delete_id_file, confirm_gone, save_results and no temp_code; no selected_by, counts or undo. Its run reports write.remove {removed: [names], already_gone?: [names], test_count, id_file}: removed is what it removed; already_gone what find_kept_class found already gone (left out when empty, never in both); the Id file by its exact name dataop-ids:<Class>:<the logic run's tag>, id_file deleted or left when the run tried to delete it, none with its name in already_gone when it was found gone, none on a page with no delete_id_file. " +
        "Optional allows, beside the diagnosis_allows sentences: {mode: frozen or moving, kinds: [{kind, limit, reason}], integrations: {allowed, reason}, failure_tolerance: {rows, reason}}, every key, nothing else; leave it out for the default. " +
        "A pretend run (a simulation whose run the desktop helper makes up, touching no org): simulation true and pretend {scenario: \"<name>\"}, the name 1 to 40 of a-z, 0-9, hyphen and underscore; its lines start SIMULATION. " +
        "An undo may name the data operation it undoes: undo_of.request_id, that request's id; the database checks it is yours, in the same project, agreeing on simulation and pretend. " +
        "A check may name the data operation that was interrupted: interrupted.request_id, that request's id, on a check page only. " +
        "A pre-check may keep its TEST records in the rehearsal sandbox for a later delete page: keep_test_records true, only on a pre-check with a rehearsal sandbox org, its steps listing keep_test in place of delete_test (the database: \"a pre-check that keeps its TEST records lists keep_test, not delete_test.\"). Each run that keeps some reports kept_test_records {count, sandbox} on its run (get_switchboard_run shows it in run.result), and the request keeps every set, one per run, which the run page's preview shows as request.kept_test_records. " +
        "A delete page (page delete_test_data) deletes those kept TEST records: orgs is one org, the sandbox they were kept in, with org_type sandbox and role target (\"a delete page runs on one sandbox only: one org, org_type sandbox, role target.\"); operation {kind: delete, object, object_label}; counts.expected is every kept set not yet deleted, summed, and no counts.total; test_data_of {request_id, run_tag} names the pre-check, its id and its run tag; steps find_kept_test, type_count, delete_kept_test, confirm_gone. The database takes the count, the sets and the sandbox from the pre-check, never from you, and refuses a page when \"the pre-check has no kept TEST records left to delete.\" or while another delete page for it runs. " +
        "EVERY REQUEST CARRIES THE MODULE'S MANIFEST: request.manifest, the output of `sb manifest <request.json>` run on the request as you will send it, put in unchanged. The page shows the steps' words and \"What this run reads and writes\" from it, and the module refuses a run whose manifest isn't the one it builds. Its shape, version 1: {version: 1, orgs (the request's orgs, {alias, role, org_type}, in order), identity_line, steps [{code, group, text}, one per request step, in order], reads [{org, what}], writes [{org, what}], counts {records?, update?, create?, children_deleted?, links_blanked?, links_blocking?, fields_blanked?: {field: n}}, pc {files, file_of_rows (a full path or null)}, alfred [at least one]}, and on a run on sandboxes only it never says production. A data operation also carries request.rerun_manifest, the manifest of the pre-check and rehearsal its page offers when the checks expire (the module's whole pre-check, whose steps are the rerun's steps); `sb manifest` on the data operation prints both. So a data operation names its pre-check's rehearsal sandbox in orgs (role rehearsal, org_type sandbox), the same alias, since the rerun rehearses there; its write still runs on the target only. Once a data operation has written, the module refuses its rerun, and the page offers none. A pretend request may leave the manifest out, and each of the others. A request without one, or with one that doesn't fit it, is refused, and a stored one shows why on its page, with no Approve. " +
        "A PRODUCTION DATA OPERATION NAMES ITS PRE-CHECK: pre_check_request_id, the request id of the Pre-check and Rehearsal whose checks passed. The database copies that pre-check's passed checks (their original times: the 24 hours count from the oldest) and its sample onto the new request, only when the object, operation, records or filter, count, field, value, file, sandbox filter, code commit and target org all match what the pre-check checked; otherwise it refuses, naming each difference. " +
        "NEVER send evidence or a sample: only a pre-check's result records them. A correction is correct_switchboard_run_request, not a new queue. " +
        "Refused first by the page's own rules (runContract requestProblems), each problem one sentence saying what to add, then by the database, whose words come back as they are; fix what they name and queue again. Returns {request_id, version, copied_checks, moved_sample}. Nothing acts on the request until Alex approves its page. Tier 2.",
      inputSchema: {
        request: z.object({}).passthrough().describe("The run request (spec 4.1). On a data operation, pre_check_request_id names its pre-check. No evidence, no sample."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(queueSwitchboardRunRequestTool, args, token),
  );

  server.registerTool(
    "correct_switchboard_run_request",
    {
      title: "Correct Switchboard Run Request",
      description:
        "Correct a queued run request (part 5 \"Corrected\"). edit_kind says what changed and so what runs again: wording or allows (nothing reruns; no version change), value or file (the rehearsal), field (rehearsal, login, backup, sample), records (count, backup, sample), records_filter (those and the rehearsal), sandbox_filter (rehearsal), code (rehearsal and code review). Each kind may change only its own part of the request; any other change is refused, naming the field. The object or the operation is never corrected: that is a new request through diagnosis. pre_check_request_id never changes. " +
        "A file edit changes operation.file only, for now: the database refuses a changed operation.file_sha256, so a new file of rows with a new hash is a new pre-check. " +
        "keep_test_records and test_data_of never change either. A delete page (delete_test_data) takes only wording or allows: any other kind is refused (\"queue a new delete page instead\"). " +
        "request is the whole corrected request; changed is {reason (diagnosis's words), items [{what, old, new}]}. A kind that reruns a check raises the version, makes the page a correction page and voids the request's live links (issue a new one with issue_switchboard_run_link), and its steps must be only what the edit reruns, in the module's order. " +
        "It carries the module's manifests of the request as the database will store it: manifest; on a correction page base_manifest too, the manifest of the page it returns to (its own steps); and, for a data operation, rerun_manifest. A wording edit on a correction page keeps the stored base_manifest unless it sends one. The first call without them is refused before the database, and the refusal carries the request as stored (request.json, with base_page) and, on a correction page, the request it returns to (base.json): run `sb manifest request.json --base base.json` and call again with what it prints. " +
        "Refused first by the page's own rules, then by the database, whose words come back as they are. Returns {request_id, version, voided_checks, voided_links}. Approval is still only Alex's click on the page. Tier 2.",
      inputSchema: {
        request_id: z.string().describe("The request to correct."),
        edit_kind: z.enum(["wording", "allows", "value", "file", "field", "records", "records_filter", "sandbox_filter", "code", "object", "operation"]).describe("What changed. object and operation are refused: a new request through diagnosis."),
        request: z.object({}).passthrough().describe("The whole corrected request (spec 4.1)."),
        changed: z.object({}).passthrough().describe("{reason, items: [{what, old, new}]}."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(correctSwitchboardRunRequestTool, args, token),
  );

  server.registerTool(
    "issue_switchboard_run_link",
    {
      title: "Issue Switchboard Run Link",
      description:
        "Issue the page link for a queued run request, or with review_id for its code review page. Returns {link_id, url, headline, version}: give Alex the url whole. The link has no expiry of its own; the checks' 24 hours decide what the page offers. One live link per request version (and per review); refused once that version was approved, since a version is approved once. " +
        "Approving happens only on the page, by Alex's click, with the desktop check passing; the result line (run <link id>, run <link id> reruns for a correction's reruns, cancelled, resent, review <link id> ...) arrives in this chat from the page. The database's refusal comes back as it is. Tier 2.",
      inputSchema: {
        request_id: z.string().describe("The run request."),
        review_id: z.string().optional().describe("Its code review, for the review page's link."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(issueSwitchboardRunLinkTool, args, token),
  );

  server.registerTool(
    "record_switchboard_code_review",
    {
      title: "Record Switchboard Code Review",
      description:
        "Record Claude's code review of a run request's code at one commit (spec 4.3), for Alex's code review page: repo, commit, base_commit, rehearsed_at, files [{path, status new|modified|deleted, old_text, new_text, problem_labels}] with each file's whole text, findings {fixed_by_cli, for_you} each [{id, text, file?, lines?}], and notes [{file, start_line, end_line, problem_label, text}] on changed lines. An older review of the request at another commit is marked superseded. " +
        "Alex's answers (reviewed, a question, changes required, acknowledgements) are his, on the page; never send status, acks or answers. Then issue the review page's link with issue_switchboard_run_link and review_id. " +
        "Refused first by the page's own rules (codeReviewProblems), then by the database, whose words come back as they are. Returns {review_id, commit, superseded}. Tier 2.",
      inputSchema: {
        request_id: z.string().describe("The run request whose code this reviews."),
        review: z.object({}).passthrough().describe("The review (spec 4.3)."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(recordSwitchboardCodeReviewTool, args, token),
  );

  server.registerTool(
    "queue_switchboard_sf_check",
    {
      title: "Queue Switchboard Sf Check",
      description:
        "Queue one read-only check of a Salesforce SANDBOX and issue its single-use approval link in the same call. Nothing runs until Alex clicks Approve; then the desktop helper proves the org is a sandbox listed in orgs.json for that repo (Salesforce asked fresh; production is always refused) and runs it. No project code is needed: the helper finds the client's repo from the alias. No dry run. " +
        "check is one of: org-verify (is the alias the org orgs.json says), limits, metadata-types, metadata (needs metadata_type, letters only, e.g. ApexClass), retrieve-preview and deploy-preview (what differs from the project's checkout). No records, objects or SOQL. " +
        "One live link per project code, or per alias without one. Returns { action_id, url, expires_at, headline, payload, next }. Give Alex the url whole; it lasts 30 minutes. The result line (sf <action id> done or failed) arrives in this chat by itself; read it with get_switchboard_run. If it says queued but no link, issue it later with issue_switchboard_link. Tier 2.",
      inputSchema: {
        project_code: z.string().optional().describe("Optional; usually left out. When given, the check runs one at a time with that project's git actions; without it, one at a time per alias."),
        check: z.enum(["org-verify", "limits", "metadata-types", "metadata", "retrieve-preview", "deploy-preview"]).describe("The check."),
        alias: z.string().describe("The sandbox's org alias, as in orgs.json."),
        metadata_type: z.string().optional().describe("metadata only: one metadata type, letters only, e.g. ApexClass."),
        chat_url: z.string().optional().describe("Optional; don't guess it. Only a https://claude.ai/chat/<uuid> address is used."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(queueSwitchboardSfCheckTool, args, token),
  );

  // Switchboard s89e: Salesforce reads by link (spec 10).
  server.registerTool(
    "queue_switchboard_sf_read",
    {
      title: "Queue Switchboard Sf Read",
      description:
        "Queue one READ-ONLY Salesforce read and issue its single-use approval link in the same call. Nothing runs until Alex clicks Approve; then the desktop helper checks the org's Id and IsSandbox against orgs.json and the org's access level, and reads with GET requests only. Never SOQL text: name the object, fields and filters, and the helper builds the query. " +
        "ASK THE LEAST THAT ANSWERS THE QUESTION: a count first (count: true), then Ids with their dates (level ids), then only the fields a hypothesis needs (level data), with the smallest limit that will do. " +
        "level: objects (the object list; nothing else), metadata (one object's describe, or with objects up to 20 objects' describes in one link, e.g. every object a preflight needs), ids (count, or fields from Id, CreatedDate and LastModifiedDate only; its filters may name any field, but the helper limits them to those three unless the org's contract allows client data to reach Claude) or data (any fields; needs the org's data level, and on production its own full-data setting). " +
        "production: true when the org is production; the helper refuses when Salesforce or orgs.json says otherwise. Production with level data is PRODUCTION FULL DATA: the page says so in red and the result is stamped. " +
        "filters: up to 10, ANDed: {field, op, value}, op one of = != < <= > >= with one plain value, or in with 1 to 100 values; no dots, so no relationship fields. limit: 1 to 1000, with fields. " +
        "SEVERAL QUERIES UNDER ONE CLICK: put the queries a hypothesis needs in one read. Pass alias, production and queries (1 to 10) instead of level and the rest; each query is a single read's level, object or objects, count, fields, limit and filters, plus label (1 to 60 characters, unique) and, on a count, group_by. " +
        "A query's filters may be the flat list or a tree: a condition {field, op, value}, {all: [nodes]}, {any: [nodes]} or {not: node}, at most two levels of all/any/not below the top and 20 conditions in all; ops add not in (1 to 100 values) and like, whose value is exactly one of {starts: text}, {contains: text}, {ends: text}. " +
        "group_by: one or two entries, each a field name (level data) or {field, by: \"month\"}; at level ids only {field: \"CreatedDate\" or \"LastModifiedDate\", by: \"month\"}. A grouped count returns at most 200 groups, as rows {<field> or <field>_year and <field>_month, count}. One bad query refuses the whole read before anything runs. " +
        "Limits: the kill switch (sf_reads_enabled) and a budget of 20 reads per 10 minutes and 200 a day (a read of several queries counts once); a READ BUDGET EXCEEDED error means stop and report, never retry. Every attempt is logged, never rows. " +
        "Returns { action_id, url, expires_at, headline, payload, next }. Give Alex the url whole; it lasts 30 minutes. The result line (sf <action id> done or failed; for several queries, sf <action id> done: N of M queries) arrives in this chat by itself; then call get_switchboard_sf_result once. " +
        "NEVER pass rows to a CLI prompt or paste them into a report: summarise instead. Tier 2.",
      inputSchema: {
        alias: z.string().describe("The org alias, as in orgs.json."),
        production: z.boolean().describe("Whether the org is production. A wrong answer is refused by the helper."),
        level: z.enum(["objects", "metadata", "ids", "data"]).optional().describe("objects, metadata, ids or data. A single read only; with queries, each query has its own."),
        queries: z.array(z.object({
          label: z.string(),
          level: z.enum(["objects", "metadata", "ids", "data"]),
          object: z.string().optional(),
          objects: z.array(z.string()).optional(),
          count: z.boolean().optional(),
          fields: z.array(z.string()).optional(),
          limit: z.number().int().optional(),
          filters: z.any().optional(),
          group_by: z.array(z.any()).optional(),
        }).passthrough()).optional().describe("Several queries under one click, 1 to 10, instead of level and the rest. Each: label (1 to 60 characters, unique), a single read's keys, filters as a list or a tree, and group_by on a count."),
        object: z.string().optional().describe("One API name, e.g. Contact or Donation__c. Not for objects."),
        objects: z.array(z.string()).optional().describe("metadata only, instead of object: 1 to 20 API names, each once, described in one read."),
        count: z.boolean().optional().describe("true for SELECT COUNT(), with no fields and no limit. ids and data only."),
        fields: z.array(z.string()).optional().describe("ids and data, unless count: 1 to 50 API names. At ids only Id, CreatedDate, LastModifiedDate."),
        limit: z.number().int().optional().describe("With fields: the row cap, 1 to 1000. Ask for few."),
        filters: z.array(z.object({
          field: z.string(),
          op: z.enum(["=", "!=", "<", "<=", ">", ">=", "in"]),
          value: z.any(),
        })).optional().describe("Up to 10, ANDed. in takes a list of 1 to 100 values; the others one plain value. At ids any field may be named; the helper limits them to Id, CreatedDate and LastModifiedDate unless the org's contract allows it."),
        chat_url: z.string().optional().describe("Optional; don't guess it. Only a https://claude.ai/chat/<uuid> address is used."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(queueSwitchboardSfReadTool, args, token),
  );

  // dataops_alfred-d4x A1: the production data run by link (switchboard spec D1).
  server.registerTool(
    "queue_switchboard_sf_dataop",
    {
      title: "Queue Switchboard Sf Dataop",
      description:
        "REFUSED, WHATEVER THE ARGUMENTS: \"No tool runs anonymous Apex (salesforce-workflow 2026-12-01a); use v2's bulk path or a logic run.\" Nothing is queued and no link is issued; C2 retires this tool. What follows describes the run it used to queue. " +
        "Queue a PRODUCTION Salesforce data run (switchboard's Runner 2) and issue its single-use approval link in the same call. ONLY ALEX'S CLICK ON APPROVE STARTS IT: no tool, CLI or Claude session can approve or run it. " +
        "THE ARGUMENTS COME FROM SB: pass every argument sb printed for this plan, verbatim; never write, edit, round or reorder one. The desktop helper refuses the run if any of them differs from the stamped plan. " +
        "Use only after a sandbox PASS for the same stamp, in its own reply. The link carries no Ids, SOQL or scripts: the stamp covers them. " +
        "The approve page shows the PRODUCTION banner, \"About to change N live records\", the problem, the stamp and the Before and Goal rows. After the click the helper must pick it up within 15 minutes or it fails unrun. " +
        "One live link per project code. Returns { action_id, url, expires_at, headline, payload, next }. Give Alex the url whole; it lasts 30 minutes. The result line (dataop <action id> done or failed) arrives in this chat by itself, and the receipt as a clip. Tier 2.",
      inputSchema: {
        project_code: z.string().describe("The data operation's project code, as sb printed it."),
        alias: z.string().describe("As sb printed it: the production org's alias."),
        repo: z.string().describe("As sb printed it: the checkout's absolute path."),
        plan: z.string().describe("As sb printed it: the plan file's path inside repo."),
        stamp: z.string().describe("As sb printed it: the full preflight stamp, 64 hex characters."),
        preflight_at: z.string().describe("As sb printed it: the preflight time."),
        object: z.string().describe("As sb printed it: the object the write changes."),
        problem: z.string().describe("As sb printed it: the plan's problem sentence."),
        expected: z.number().int().describe("As sb printed it: how many live records the write changes."),
        write: z.object({ kind: z.enum(["bulk", "batch"]), class: z.string().optional() })
          .describe("As sb printed it: {kind: bulk} or {kind: batch, class}."),
        rows: z.array(z.object({ label: z.string(), before: z.number().int(), goal: z.number().int(), knock_on: z.boolean().optional() }))
          .describe("As sb printed it: the state rows with Before and Goal, knock-on rows last."),
        rehearsal: z.object({ sandbox: z.string(), at: z.string() }).optional().describe("As sb printed it, if it printed one: the sandbox pass."),
        chat_url: z.string().optional().describe("Optional; don't guess it. Only a https://claude.ai/chat/<uuid> address is used."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(queueSwitchboardSfDataopTool, args, token),
  );

  // dataop_link-k7d A1: production exports and COUNT()s by link, for Data run v2.
  server.registerTool(
    "queue_switchboard_sf_dataquery",
    {
      title: "Queue Switchboard Sf Dataquery",
      description:
        "Queue Salesforce bulk exports or SELECT COUNT() queries (a production or sandbox org) for a Data run v2 step, and issue the single-use approval link in the same call. ONLY ALEX'S CLICK ON APPROVE RUNS THEM: no tool, CLI or Claude session can approve or run it. " +
        "THE ARGUMENTS COME FROM SB: pass every argument sb printed, verbatim, SOQL included; never write, edit, trim, round or reorder one. Each query's sha256 must be the SHA-256 of its soql's exact bytes, and the desktop helper checks every query against the run folder before anything runs. " +
        "A link is all exports (steps manifest, before, undo) or all counts of one step (preflight-counts or rules), 1 to 40 queries. Counts are SELECT COUNT() FROM <object> WHERE ..., at most 8,000 characters, no GROUP BY; exports SELECT Id ..., at most 100,000; no semicolons. " +
        "The approve page shows a PRODUCTION or SANDBOX banner from org_type, and each SOQL in full with its step and hash. After the click the helper must pick it up within 15 minutes or it fails unrun. The exported files stay on Alex's PC; only whole-number counts and a pass flag come back. " +
        "One live link per project code. Returns { action_id, url, expires_at, headline, payload, next }. Give Alex the url whole; it lasts 30 minutes. After the result line, read the counts with get_switchboard_run: run.result.query_counts (one per query, in order) and run.result.pass. Tier 2.",
      inputSchema: {
        project_code: z.string().describe("The data operation's project code, as sb printed it."),
        alias: z.string().describe("As sb printed it: the org's alias."),
        org_type: z.enum(["sandbox", "production"]).describe("As sb printed it: the org's type, sandbox or production."),
        repo: z.string().describe("As sb printed it: the client checkout's absolute path."),
        run: z.string().describe("As sb printed it: the run folder inside repo, data-ops/<project code>/<run>."),
        run_tag: z.string().describe("As sb printed it: the run tag of the CLI step that asked for the link."),
        request_sha256: z.string().optional().describe("As sb printed it: request.json's SHA-256; needed when any query has a label."),
        queries: z.array(z.object({
          step: z.enum(["manifest", "before", "undo", "preflight-counts", "rules"]),
          soql: z.string(),
          sha256: z.string(),
          file: z.string().optional(),
          label: z.string().optional(),
        })).describe("As sb printed it: 1 to 40 queries, each {step, soql, sha256, and file or label}."),
        chat_url: z.string().optional().describe("Optional; don't guess it. Only a https://claude.ai/chat/<uuid> address is used."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(queueSwitchboardSfDataqueryTool, args, token),
  );

  // dataop_write-j5w A2: Data run v2's write link (gate, write, after export and after counts under one approval).
  server.registerTool(
    "queue_switchboard_sf_datawrite",
    {
      title: "Queue Switchboard Sf Datawrite",
      description:
        "Queue a Data run v2 WRITE link (a production or sandbox org): the gate, the write (a bulk update), the after export and the after counts, all under one approval, and issue its single-use link in the same call. ONLY ALEX'S CLICK ON APPROVE STARTS IT: no tool, CLI or Claude session can approve or run it, and the desktop helper asks him for Enter before the live write and before any upload. " +
        "THE BATCH AND UNDO KINDS ARE REFUSED, before anything is queued: \"No tool runs anonymous Apex (salesforce-workflow 2026-12-01a); use v2's bulk path or a logic run.\" Only write.kind bulk is queued. " +
        "THE ARGUMENTS COME FROM SB: pass every argument sb printed, verbatim, SOQL included; never write, edit, trim, round or reorder one. Each query's sha256 must be the SHA-256 of its soql's exact bytes. " +
        "Queries go gate, then after, then after-counts. A Salesforce query takes at most 200 listed Ids, so selection.soql, \"after: selection\", each after-count and each export labelled \"... broad snapshot\" may list up to 200 Ids each; every other export lists none and selects by criteria. There is no Id limit across the link. The payload is at most 200,000 characters. A refusal says what to fix. " +
        "The approve page shows a PRODUCTION or SANDBOX banner from org_type, how many records the run changes (expected), the write, every query in full and the files it uploads. After the click the helper must pick it up within 15 minutes or it fails unrun. " +
        "One live link per project code. Returns { action_id, url, expires_at, headline, payload, next }. Give Alex the url whole; it lasts 30 minutes. The result line (datawrite <action id> done or failed) arrives in this chat by itself. Only counts and pass or fail come back, never records: read them with get_switchboard_run, run.result.pass and run.result.datawrite. Tier 2.",
      inputSchema: {
        project_code: z.string().describe("The data operation's project code, as sb printed it."),
        alias: z.string().describe("As sb printed it: the org's alias."),
        org_type: z.enum(["sandbox", "production"]).describe("As sb printed it: the org's type, sandbox or production."),
        repo: z.string().describe("As sb printed it: the client checkout's absolute path."),
        run: z.string().describe("As sb printed it: the run folder inside repo, data-ops/<project code>/<run>."),
        run_tag: z.string().describe("As sb printed it: the run tag of the CLI step that asked for the link."),
        request_sha256: z.string().describe("As sb printed it: request.json's SHA-256."),
        selection_sha256: z.string().describe("As sb printed it: selection.soql's SHA-256."),
        object: z.string().describe("As sb printed it: the object the write changes."),
        problem: z.string().optional().describe("As sb printed it, if it printed one: the request's problem sentence."),
        expected: z.number().int().describe("As sb printed it: how many records the write changes."),
        write: z.object({
          kind: z.enum(["batch", "bulk", "undo"]),
          class: z.string().optional(),
          operation: z.string().optional(),
          csv: z.string().optional(),
          csv_sha256: z.string().optional(),
          ids_file: z.string().optional(),
          ids_sha256: z.string().optional(),
        }).passthrough().describe("As sb printed it: {kind: batch, class}, {kind: bulk, operation: update, csv, csv_sha256} or {kind: undo, class, ids_file, ids_sha256}."),
        uploads: z.array(z.object({
          purpose: z.enum(["exclude", "undo-ids"]),
          file: z.string(),
          sha256: z.string(),
          rows: z.number().int(),
        }).passthrough()).optional().describe("As sb printed it, if it printed any: the files the run uploads, each {purpose, file, sha256, rows}."),
        queries: z.array(z.object({
          step: z.enum(["gate", "after", "after-counts"]),
          soql: z.string(),
          sha256: z.string(),
          file: z.string().optional(),
          label: z.string().optional(),
          wait: z.object({ stable_minutes: z.number().int(), limit_minutes: z.number().int() }).passthrough().optional(),
        }).passthrough()).describe("As sb printed it: 2 to 44 queries, each {step, soql, sha256, file or label, wait?}."),
        chat_url: z.string().optional().describe("Optional; don't guess it. Only a https://claude.ai/chat/<uuid> address is used."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(queueSwitchboardSfDatawriteTool, args, token),
  );

  server.registerTool(
    "get_switchboard_sf_result",
    {
      title: "Get Switchboard Sf Result",
      description:
        "Take the rows of one Salesforce read queued with queue_switchboard_sf_read, after its sf <action id> done line. ROWS COME BACK ONCE AND ARE DELETED from Alfred as they are returned; anything not taken is deleted 10 minutes after the read. " +
        "A production full-data result starts with stamp: PRODUCTION FULL DATA. Returns { stamp?, action_id, row_count, truncated, rows, note }; for a count read, row_count is the count and rows is empty. " +
        "A read of several queries returns every query's result at once, { stamp?, action_id, results: [{index, label, ok, count, rows, truncated, production_full_data, reason?}], note }, ordered by index; a failed query's reason is Salesforce's status and error code only. Nothing comes back until every query has stored its result. " +
        "With nothing to take it says which: state not finished (wait for the line), failed (with the run's summary, e.g. the helper's refusal), cancelled, or gone (already taken or expired; queue the read again if still needed). " +
        "Summarise what the rows show; don't repeat raw rows, and never put them in a CLI prompt. Tier 1.",
      inputSchema: {
        action_id: z.string().describe("The read's action id, from queue_switchboard_sf_read or its sf line."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getSwitchboardSfResultTool, args, token),
  );

  server.registerTool(
    "queue_switchboard_sb_setup",
    {
      title: "Queue Switchboard Sb Setup",
      description:
        "Queue Switchboard's sb client start or sb org add with every answer up front, and issue its single-use approval link in the same call. FIRST ASK ALEX THE QUESTIONS IN THE CHAT and use only his answers; never guess one. Nothing runs until he clicks Approve; the page lists every answer and the files it writes, and the click is his yes. Then the desktop helper runs sb ... --by-link, and a Salesforce login may open in the browser on his desktop. No dry run. " +
        "By link only sandboxes are set up: each org's type is developer, developer_pro, partial or full, never production; level is objects or metadata, never ids or data; the contract flag (client data may reach Claude) is never set and stays no. Those stay with Alex in the terminal (sb org add or sb org set); a payload that tries them is refused. " +
        "Setup is per client and takes NO project code; a project code only appears when the first fix starts, so leave project out at setup. " +
        "REQUIRED, because sb by link asks no questions: every org needs alias, type, level, login, cli_deploy and shared. org add: client and exactly one org; sandboxes and integration_ok are optional. client start: client, exactly one of repo (a git URL to clone), adopt (an existing checkout) or from_sandbox (an alias to retrieve from), name (the panel's display name, at most 60 characters), sandboxes (all or a list) and integration_ok, with 1 to 10 orgs; each org becomes one --org-setup <alias>:type=..,level=..,login=..,cli-deploy=..,shared=.. " +
        "A payload missing any of these is refused before anything is queued, with one line per missing setting: ask Alex for all of them at once, then call again. " +
        "from_sandbox also needs folder: ASK ALEX for it, offering sb's default, C:\\Users\\Alex\\projects\\<client>, or C:\\Users\\Alex\\projects\\actblue\\<nonprofit> for an ActBlue client. It is the full path of an empty folder strictly inside C:\\Users\\Alex\\projects\\, with no ..; repo, adopt and org add take no folder. " +
        "One live link per client. Returns { action_id, url, expires_at, headline, payload, next }. Give Alex the url whole. The result line (sb <action id> done or failed) arrives in this chat by itself when sb finishes; read it with get_switchboard_run. If it says queued but no link, issue its link later with issue_switchboard_link. Tier 2.",
      inputSchema: {
        command: z.enum(["client start", "org add"]).describe("The sb command."),
        client: z.string().describe("The client name: lower case letters, digits, _ and -."),
        repo: z.string().optional().describe("client start: a git URL to clone."),
        adopt: z.string().optional().describe("client start: an existing checkout to adopt as it is."),
        from_sandbox: z.string().optional().describe("client start: an org alias to retrieve the code from."),
        folder: z.string().optional().describe("from_sandbox only, and then required: Alex's answer, the full path of the empty folder to write, inside C:\\Users\\Alex\\projects\\."),
        project: z.string().optional().describe("Leave out at setup. Only for adding a project code a client already has."),
        name: z.string().optional().describe("client start: required. The panel's display name, at most 60 characters. org add: leave out."),
        sandboxes: z.union([z.literal("all"), z.array(z.string())]).optional().describe("client start: required; org add: optional. Which sandboxes checks may run on: all, or a list of aliases."),
        integration_ok: z.boolean().optional().describe("client start: required; org add: optional. Whether the client allows an integration user."),
        orgs: z.array(z.object({
          alias: z.string(),
          type: z.string().describe("Required. developer, developer_pro, partial or full."),
          level: z.string().describe("Required. objects or metadata."),
          login: z.string().optional().describe("Required. integration or admin."),
          cli_deploy: z.boolean().optional().describe("Required. Whether the CLI may deploy to it."),
          shared: z.boolean().optional().describe("Required. Whether other developers use this org."),
        }).passthrough()).describe("org add: exactly one org. client start: 1 to 10. Every key of each org is required."),
        chat_url: z.string().optional().describe("Optional; don't guess it. Only a https://claude.ai/chat/<uuid> address is used."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(queueSwitchboardSbSetupTool, args, token),
  );

  server.registerTool(
    "get_sql_read",
    {
      title: "Get SQL Read",
      description:
        "Run one read-only SQL statement on Alfred's database, as the claude_reader role. It sees only Alex's rows in the public tables with a user_id, and never a secret column, so name your columns: select * is refused on a table with one. Other schemas are refused. Limits: one statement, 1000 rows, 10 seconds, always rolled back. " +
        "Returns { ok, rows, count, truncated, error }. ok false with error is Postgres's refusal or a failed connection: read it and fix the query. A throw means the kill switch or the budget (20 calls per 10 minutes, 200 per day) stopped it. Every call is logged, with no rows, in switchboard_read_log. Tier 1.",
      inputSchema: {
        sql: z.string().describe("One SQL statement."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getSqlReadTool, args, token),
  );

  // --- Shared Claude notification log (docs/arnold_v1-technical-spec.md §3.5, §5) — any app, not Arnold only ---
  server.registerTool(
    "send_alfred_push",
    {
      title: "Send Alfred Push",
      description:
        "Send one Alfred push notification to every device Alex has subscribed, and log it in the shared notification log (claude_notifications) in the same call. Any app may use it. " +
        "dedupe_key makes it at-most-once: a key already used is REFUSED and nothing is sent — build it from what the notification is about, e.g. arnold:2026-10-29:microworkout:behind_pace:14:00, so the same reason never notifies twice. The row is logged before sending, then marked sent, failed or no_subscription. sent means the push service accepted it, not that the phone showed it (Android can hold a push). Dead device subscriptions (404/410) are reported in dead_subscription_ids, not deleted. " +
        "Check the daily limits first with get_claude_notifications (its `today` counts). started_by is required. Returns notification_id, delivery_status, devices, sent_to, dead_subscription_ids and per-device results. Tier 1.",
      inputSchema: {
        app: z.string().describe("App id from get_apps, e.g. arnold."),
        job: z.string().describe("What is sending it, e.g. arnold_hourly."),
        kind: z.enum(["nudge", "encouragement", "flag", "info"]).describe("Counts toward that kind's daily limit."),
        title: z.string().describe("Notification title, at most 200 characters."),
        body: z.string().optional().describe("Notification text."),
        link: z.string().optional().describe("Alfred path opened on tap, always \"/\" followed by the record's id: /<id>. Default: Alfred's home."),
        dedupe_key: z.string().describe("Unique per notification; a repeat is refused."),
        started_by: z.string().describe("Required. Who started it: \"alex\", \"chat\", or \"task:<job>\" for a scheduled task, e.g. task:claude-hourly-notifications."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(sendAlfredPushTool, args, token),
  );

  server.registerTool(
    "log_claude_notification",
    {
      title: "Log Claude Notification",
      description:
        "Log a notification Claude sends Alex outside Alfred push — a Claude push notification (channel claude_push) or an Alfred inbox item raised for him (channel inbox_item) — in the shared log. Any app may use it. Alfred pushes are logged by send_alfred_push, so channel alfred_push is refused here. " +
        "LOG IMMEDIATELY BEFORE SENDING: returns { created: true, id } for a new row, or { created: false, duplicate_of } when dedupe_key was already used — then it has already gone out, so do not send it. delivery_status defaults to sent. started_by is required. Tier 1.",
      inputSchema: {
        app: z.string().describe("App id from get_apps, e.g. arnold."),
        job: z.string().describe("What is sending it, e.g. arnold_morning_review."),
        kind: z.enum(["nudge", "encouragement", "flag", "info"]),
        channel: z.enum(["claude_push", "inbox_item"]),
        title: z.string().describe("What Alex sees as the title, at most 200 characters."),
        body: z.string().optional().describe("What Alex sees as the text."),
        link: z.string().optional().describe("Where it leads: /<id>, the record's id, e.g. the inbox item's."),
        dedupe_key: z.string().describe("Unique per notification; a repeat is not logged twice."),
        local_date: z.string().optional().describe("Pacific date YYYY-MM-DD. Default: today."),
        delivery_status: z.enum(["pending", "sent", "failed", "no_subscription"]).optional().describe("Default sent."),
        delivery_detail: z.record(z.string(), z.unknown()).optional().describe("e.g. {\"inbox_id\": \"...\"}."),
        started_by: z.string().describe("Required. Who started it: \"alex\", \"chat\", or \"task:<job>\" for a scheduled task, e.g. task:arnold-morning-review."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(logClaudeNotificationTool, args, token),
  );

  server.registerTool(
    "get_claude_notifications",
    {
      title: "Get Claude Notifications",
      description:
        "Read the shared Claude notification log, newest first, with filters for app, job, kind, channel and a Pacific date range (local_date). Returns { today, notifications }: `today` counts today's notifications (Pacific) by kind and by channel — for the app given, else all apps — counting only pending and sent ones, so a task checks its daily limits in this one call. Tier 1.",
      inputSchema: {
        app: z.string().optional().describe("App id, e.g. arnold. Also scopes today's counts."),
        job: z.string().optional(),
        kind: z.enum(["nudge", "encouragement", "flag", "info"]).optional(),
        channel: z.enum(["alfred_push", "claude_push", "inbox_item"]).optional(),
        date_from: z.string().optional().describe("Pacific date YYYY-MM-DD, inclusive."),
        date_to: z.string().optional().describe("Pacific date YYYY-MM-DD, inclusive."),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getClaudeNotificationsTool, args, token),
  );

  server.registerTool(
    "get_claude_notification_settings",
    {
      title: "Get Claude Notification Settings",
      description:
        "Read the shared settings the Claude hourly notifications task applies across every app: the window (window_start, window_end, HH:MM Pacific), max_per_hour, max_per_day (null = no shared daily cap) and apps (which apps take part, with the plan and progress tools to read for each). " +
        "Returns { settings, sent }: `sent` counts push notifications (alfred_push and claude_push, pending or sent) across all apps this clock hour and today (Pacific), so the task checks the shared caps in this one call. settings is null, with a note, until they are first saved. Tier 1.",
      inputSchema: {},
    },
    async (args: Record<string, unknown>) => runToolForMcp(getClaudeNotificationSettingsTool, args, token),
  );

  server.registerTool(
    "update_claude_notification_settings",
    {
      title: "Update Claude Notification Settings",
      description:
        "Change the shared Claude notification settings. Only the fields you pass change; the row is created on first use. `apps` replaces the whole list. Refused with a plain message when a time is not HH:MM, the window is reversed, a cap is out of range, an app is listed twice or is not an id from get_apps. Returns { settings, created }. Tier 2.",
      inputSchema: {
        window_start: z.string().optional().describe("HH:MM Pacific, e.g. 05:00. No push before it."),
        window_end: z.string().optional().describe("HH:MM Pacific, after window_start. No push after it."),
        max_per_hour: z.number().int().optional().describe("Most pushes in one clock hour, all apps, 0-24."),
        max_per_day: z.number().int().nullable().optional().describe("Most pushes in one Pacific day, all apps, 0-200; null for no shared cap."),
        apps: z.array(z.object({
          app: z.string(),
          enabled: z.boolean(),
          plan_tool: z.string(),
          progress_tool: z.string(),
        })).optional().describe("The whole list: [{app, enabled, plan_tool, progress_tool}], e.g. {app: \"arnold\", enabled: true, plan_tool: \"get_arnold_plan\", progress_tool: \"get_arnold_progress\"}."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateClaudeNotificationSettingsTool, args, token),
  );

  // --- Signals and the dispatcher (docs/technical-spec-notification_routing-d7v.md §4-§6) ---
  server.registerTool(
    "raise_signal",
    {
      title: "Raise Signal",
      description:
        "Raise one signal: something an app or task thinks is worth Alex knowing. Raise it EVERY time it happens; never check for an existing inbox item and never choose a channel. " +
        "The dispatcher decides, under the delivery rules in Overwatch's plan, whether it is held, becomes an inbox item, pops (an Alfred push) or merges into one already delivered. subject_key ties repeats together (e.g. wb-sync:failure), and escalation and merging count by it. " +
        "source_ref is an optional idempotency key: a repeat is not raised twice and comes back as { created: false, duplicate_of }. Returns { created, id }. Tier 1.",
      inputSchema: {
        app: z.string().describe("App id from get_apps, e.g. warren_buffet."),
        job: z.string().describe("What raised it, e.g. overwatch_nightly."),
        severity: z.enum(SEVERITIES as [string, ...string[]]).describe("low, normal, high or urgent; each maps to a default outcome in the delivery rules."),
        subject_key: z.string().describe("Lower case letters, digits and : _ . -, e.g. wb-sync:failure."),
        title: z.string().describe("Short title, at most 200 characters."),
        body: z.string().optional().describe("The text."),
        link: z.string().optional().describe("Alfred path, \"/\" followed by the record's id: /<id>."),
        started_by: z.string().describe("Who started it: \"alex\", \"chat\", or \"task:<job>\" for a scheduled task."),
        source_ref: z.string().optional().describe("Optional idempotency key, e.g. a run id; at most 300 characters."),
        details: z.record(z.string(), z.unknown()).optional().describe("Anything else to keep, e.g. {\"kind\": \"nudge\"} to log a pop as that kind."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(raiseSignalTool, args, token),
  );

  server.registerTool(
    "resolve_signal",
    {
      title: "Resolve Signal",
      description:
        "Say a subject is healthy again, e.g. after a sync that failed now succeeds. subject_key is one subject or a prefix of several (wb-sync:failure covers wb-sync:failure:<error_key>). " +
        "Each matching subject with signals since it was last resolved gets a resolved marker, so the dispatcher's escalation count for it starts over, and any of its signals still queued are dropped. Returns { resolved: [subject keys], dropped }. Tier 1.",
      inputSchema: {
        app: z.string().describe("App id from get_apps, e.g. warren_buffet."),
        subject_key: z.string().describe("A subject key or a prefix of one, e.g. wb-sync:failure."),
        started_by: z.string().describe("Who resolved it: \"alex\", \"chat\", or \"task:<job>\"."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(resolveSignalTool, args, token),
  );

  server.registerTool(
    "get_signals",
    {
      title: "Get Signals",
      description:
        "Read signals, newest first, with filters for app, job, state (queued, held, delivered, merged, dropped, resolved), severity, subject_key and a time range (since inclusive, until exclusive, ISO timestamps). Each row says what the dispatcher decided and why (state, outcome, reason) and where it went (inbox_id, notification_id, merged_into). Tier 1.",
      inputSchema: {
        app: z.string().optional(),
        job: z.string().optional(),
        state: z.enum(STATES as [string, ...string[]]).optional(),
        severity: z.enum(SEVERITIES as [string, ...string[]]).optional(),
        subject_key: z.string().optional(),
        since: z.string().optional().describe("ISO timestamp, e.g. 2026-11-03T05:00:00-08:00."),
        until: z.string().optional().describe("ISO timestamp, exclusive."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getSignalsTool, args, token),
  );

  server.registerTool(
    "get_dispatch_plan",
    {
      title: "Get Dispatch Plan",
      description:
        "What the dispatcher would do right now with each queued signal, under the delivery rules in the active Overwatch plan. Writes nothing. " +
        "Returns { at, local_time, in_window, pops: { this_hour, today, hour_left_after, day_left_after }, decisions: [{ signal_id, app, severity, subject_key, decision, reason, repeats, merge_target_signal_id, inbox_id, bundle }] }; decision is wait, hold, inbox, pop, merge or digest. " +
        "Returns { stopped } when the plan has no delivery section. Read this, word the pops and the digest, then call deliver_signals. Tier 1.",
      inputSchema: {
        at: z.string().optional().describe("ISO timestamp to preview another time. Default: now."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getDispatchPlanTool, args, token),
  );

  server.registerTool(
    "deliver_signals",
    {
      title: "Deliver Signals",
      description:
        "Do what the dispatcher decides now: hold, create inbox items, send pops (Alfred push, pointing at an inbox item), merge repeats into what was already delivered, and send one digest for bundled signals. " +
        "It recomputes the plan itself, so decisions never come from the caller; pass only the wording for pops (wording keyed by signal id) and the digest. A signal without wording uses its own title and body. Every inbox item and pop is logged in claude_notifications with signal_id and started_by. Only queued signals move, so a repeat call cannot deliver twice. " +
        "Returns { at, counts, results, digest?, errors }. Tier 1.",
      inputSchema: {
        run_id: z.string().optional().describe("The dispatcher's platform_runs id, recorded on each decided signal."),
        wording: z.record(z.string(), z.object({ title: z.string(), body: z.string().optional() })).optional()
          .describe("{\"<signal id>\": {\"title\": \"...\", \"body\": \"...\"}} for the pops you word."),
        digest: z.object({ title: z.string(), body: z.string().optional() }).optional()
          .describe("Title and text of the digest pop, when the plan has one."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(deliverSignalsTool, args, token),
  );

  server.registerTool(
    "update_signal",
    {
      title: "Update Signal",
      description:
        "Alex's own action on one signal, when he says so in chat: hold it, drop it, or send it now. " +
        "hold: a queued signal becomes held (reason \"held by Alex\"). drop: a queued or held signal is dropped (\"dropped by Alex\"). " +
        "deliver: a queued or held signal is delivered at once, as an inbox item or a notification (`as`; default a notification for High and Urgent, an inbox item otherwise). " +
        "Deliver skips the window and the hourly and daily limits, but not merging: when the subject has an open inbox item it folds into it (a repeat and its \"Seen n times\" line), and a notification links to that item. " +
        "Every action records decided_by \"chat\" and decided_at on the signal. Delivered, merged and dropped are final and are refused. " +
        "Returns { signal_id, action, from, state, decided_by, as?, inbox_id?, notification_id?, delivery_status? }. Tier 2.",
      inputSchema: {
        signal_id: z.string().describe("The signal's id, from get_signals."),
        action: z.enum(["hold", "drop", "deliver"]).describe("What Alex asked for."),
        as: z.enum(["inbox", "notification"]).optional().describe("For deliver only: an inbox item or a notification."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateSignalTool, args, token),
  );

  // --- Overwatch, Phase 3 (docs/technical-spec-overwatch-q4n.md §7) ---
  const owEnum = (values: readonly string[]) => z.enum(values as [string, ...string[]]);

  server.registerTool(
    "get_activity",
    {
      title: "Get Activity",
      description:
        "Read Overwatch's log of what got done across every app, newest first. Rows come from Alfred's own closes " +
        "(source 'trigger': an execution done, an item or intention closed as done, a Project closed as done = kind " +
        "'shipped'), from log_activity (claude, cli, manual) and from the nightly job (kind 'used' or 'progress'). " +
        "Filter by a date range (from and to are Pacific dates, to inclusive, or ISO times with offset), app_id, " +
        "context_id, group_id (the Project it counts toward), kind, source and tag (the record's tags when the row was " +
        "written). Tier 1.",
      inputSchema: {
        from: z.string().optional().describe("Start: a Pacific date YYYY-MM-DD (from its midnight) or an ISO time with offset."),
        to: z.string().optional().describe("End: a Pacific date YYYY-MM-DD (inclusive) or an ISO time with offset (exclusive)."),
        app_id: z.string().optional().describe("Only this app, an id from get_apps."),
        context_id: z.string().optional().describe("Only this context."),
        group_id: z.string().optional().describe("Only rows counting toward this Project group."),
        kind: owEnum(ACTIVITY_KINDS).optional().describe("shipped, done, progress or used."),
        source: owEnum(ACTIVITY_SOURCES).optional().describe("trigger, claude, cli, nightly or manual."),
        tag: z.string().optional().describe("Only rows whose tags snapshot includes this tag."),
        ...readOptions({ noContext: true }),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getActivityTool, args, token),
  );

  server.registerTool(
    "log_activity",
    {
      title: "Log Activity",
      description:
        "Add one row to Overwatch's activity log: work done or progress made that Alfred's own triggers cannot see, such " +
        "as a CLI step reported in a claude.ai thread (source 'cli', source_ref the run tag, kind 'progress'; kind " +
        "'shipped' at closeout). With a source_ref, a second call returns the row already logged (already_logged true) " +
        "and writes nothing, so it is safe to repeat. Never edits a row. Tier 1.",
      inputSchema: {
        kind: owEnum(ACTIVITY_KINDS).describe("shipped (a project finished), done, progress or used."),
        source: owEnum(LOG_SOURCES).describe("claude, cli, nightly or manual. 'trigger' is the database's own."),
        title: z.string().describe("One line, up to 300 characters."),
        summary: z.string().optional().describe("A few sentences, if needed."),
        occurred_at: z.string().optional().describe("When it happened, ISO with offset. Default now."),
        app_id: z.string().optional().describe("The app, an id from get_apps. Default alfred."),
        context_id: z.string().optional().describe("The context, if any."),
        group_id: z.string().optional().describe("The Project group it counts toward, if any."),
        target_type: owEnum(ACTIVITY_TARGETS).optional().describe("What it is about. Default other."),
        target_id: z.string().optional().describe("The id of that record, if any."),
        source_ref: z.string().optional().describe("The source's identity, e.g. the run tag, so the row is logged once."),
        tags: z.array(z.string()).optional().describe("Tags to record with it."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(logActivityTool, args, token),
  );

  server.registerTool(
    "get_project_plans",
    {
      title: "Get Project Plans",
      description:
        "List Alex's Project groups (group type Project) with their plans: project_code, target_date, effort_estimate " +
        "(the current estimate in CLI steps), original_estimate (the first one) and scope_adjusted_estimate (the original " +
        "plus every scope change), the status line (where_now, next_step, waiting_on, waiting_on_kind, " +
        "waiting_on_group_id, hurdle_kind, status_written_at), codes (every project code the Project has had: source plan " +
        "for a code its plan held, side for another thread's code), and the counted effort: steps_used (distinct code and " +
        "step number pairs in CLI run tags under every code the Project has had), reports and last_report_at over all of " +
        "them. Judge overrun against " +
        "effort_estimate; judge the estimate's accuracy against both original and scope-adjusted. has_plan is false for " +
        "a Project with no plan yet. Default: active Projects, most recently reported first. Tier 1.",
      inputSchema: {
        status: z.union([z.literal("all"), owEnum(GROUP_STATUSES), z.array(owEnum(GROUP_STATUSES))]).optional()
          .describe("Group status or statuses to include (default active), or 'all'."),
        group_ids: z.array(z.string()).optional().describe("Only these Project groups."),
        limit: z.number().optional().describe("Rows, default 20, max 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getProjectPlansTool, args, token),
  );

  server.registerTool(
    "update_project_plan",
    {
      title: "Update Project Plan",
      description:
        "Create or change a Project's plan, by group_id (a Project group; anything else is refused). Only the fields " +
        "passed change; null clears one. Write the status line (where_now, next_step, waiting_on and waiting_on_kind) " +
        "on every CLI report: status_written_at is stamped when it changes, and that is what the stall check reads. " +
        "Waiting on another Project: waiting_on_kind 'project' with waiting_on_group_id. Parked: hurdle_kind. The " +
        "estimate is not set here: use record_project_estimate, which keeps every estimate with its reason. " +
        "Every code the plan's project_code ever holds is kept, so changing it never loses earlier steps. A side thread " +
        "for the same Project (e.g. another repo's chat) gets its code added with add_project_codes, so its steps count " +
        "too; project_code is unchanged. A code another Project holds is refused, naming it, and nothing changes. Tier 2.",
      inputSchema: {
        group_id: z.string().describe("The Project group's id."),
        project_code: z.string().nullable().optional().describe("The CLI project code, e.g. overwatch-q4n. One per Project."),
        target_date: z.string().nullable().optional().describe("Done by, YYYY-MM-DD."),
        where_now: z.string().nullable().optional().describe("One line: where it stands."),
        next_step: z.string().nullable().optional().describe("One line: the next step."),
        waiting_on: z.string().nullable().optional().describe("One line: what it waits on."),
        waiting_on_kind: owEnum(WAITING_KINDS).nullable().optional().describe("alex, decision, project or hurdle."),
        waiting_on_group_id: z.string().nullable().optional().describe("The Project it waits on (waiting_on_kind 'project')."),
        hurdle_kind: owEnum(HURDLE_KINDS).nullable().optional().describe("Why it is parked: technology, time, money or skill."),
        add_project_codes: z.array(z.string()).optional()
          .describe("Side codes to count for this Project, 1 to 20, e.g. [\"switchboard_prodrepo-w3k\"]. Recorded as source side; never changes project_code."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateProjectPlanTool, args, token),
  );

  server.registerTool(
    "record_project_estimate",
    {
      title: "Record Project Estimate",
      description:
        "Add an estimate to a Project's history; the only way to change its estimate. Kinds: 'initial' (from the " +
        "read-only plan prompt's step estimate; pass the CLI's figure as cli_estimate, and the plan's " +
        "estimate_correction_factor is applied), 'scope_increase' or 'scope_decrease' (work added or removed; pass " +
        "steps_added, positive or negative, with the reason), 're_estimate' (a new guess with no change of scope; pass " +
        "cli_estimate), and 'final' (at closeout, before the group is closed: the actual steps; leave estimate out to " +
        "use steps_used). Steps count as steps_used counts them: s4b is step 4. One initial and one final per Project. " +
        "Every kind but final also sets the plan's effort_estimate. Tier 2.",
      inputSchema: {
        group_id: z.string().describe("The Project group's id."),
        kind: owEnum(ESTIMATE_KINDS).describe("initial, scope_increase, scope_decrease, re_estimate or final."),
        reason: z.string().describe("One line: why."),
        cli_estimate: z.number().optional().describe("initial or re_estimate: the CLI's figure, in steps."),
        estimate: z.number().optional().describe("Set the figure directly instead (final: the actual steps)."),
        steps_added: z.number().optional().describe("scope_increase (positive) or scope_decrease (negative)."),
        at_step: z.number().optional().describe("The step number it happened at, from the run tag."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(recordProjectEstimateTool, args, token),
  );

  server.registerTool(
    "get_project_estimates",
    {
      title: "Get Project Estimates",
      description:
        "Read Projects' estimate history, oldest first, with a summary for each: original_estimate (the initial row), " +
        "scope_adjusted_estimate (original plus every steps_added), current_estimate (the plan's effort_estimate) and " +
        "final_steps (the actual steps, once shipped). Up to 20 projects per call. Tier 1.",
      inputSchema: {
        group_ids: z.array(z.string()).describe("Project group ids, from get_project_plans."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getProjectEstimatesTool, args, token),
  );

  server.registerTool(
    "get_project_links",
    {
      title: "Get Project Links",
      description:
        "List links between Projects: notify_on_ship (when from ships, tell to), no_parallel (do not run the two at " +
        "once) and depends_on (from waits on to). Filter by kind and by group_id at either end. Tier 1.",
      inputSchema: {
        kind: owEnum(LINK_KINDS).optional().describe("notify_on_ship, no_parallel or depends_on."),
        group_id: z.string().optional().describe("Only links with this Project at either end."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getProjectLinksTool, args, token),
  );

  server.registerTool(
    "create_project_link",
    {
      title: "Create Project Link",
      description:
        "Link two Projects: notify_on_ship, no_parallel or depends_on. Both must be Alex's Project groups. created_by " +
        "'overwatch' when the nightly job proposed it and Alex agreed. A duplicate is refused. Tier 2.",
      inputSchema: {
        from_group_id: z.string().describe("The Project the link starts from."),
        to_group_id: z.string().describe("The Project it points to."),
        kind: owEnum(LINK_KINDS).describe("notify_on_ship, no_parallel or depends_on."),
        note: z.string().optional().describe("Why, in plain words."),
        created_by: z.enum(["alex", "overwatch"]).optional().describe("Default alex."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createProjectLinkTool, args, token),
  );

  const owCheck = z.object({
    text: z.string().describe("What to check."),
    check_on: z.string().describe("When, YYYY-MM-DD."),
    about: z.string().optional().describe("An app id or a group id."),
  });

  server.registerTool(
    "get_overwatch_nightly_counts",
    {
      title: "Get Overwatch Nightly Counts",
      description:
        "Most of Overwatch's nightly counts as one JSON object, for the Overwatch nightly run: the active plan and checks " +
        "due, prior runs, apps with last activity, yesterday's activity, quiet apps, projects (stalled, waiting_on_alex, " +
        "overruns, over_limit, estimated_finish, scope_changes, empty_projects), inbox backlogs and routing, stopped " +
        "schedules, orphan runs, claim blocks, watch items, inventory freshness, finish summaries and portfolio reviews. " +
        "fading_candidates and deadline_candidates are candidates for Claude to judge. A count whose setting is missing " +
        "is left out and named in settings_missing. Also dispatcher_checks, the nightly's checks on the dispatcher: " +
        "importance (failures and High or Urgent signals held in the last day), silence (hours since the last delivery " +
        "against settings.nightly_checks.silence_hours, default 36, and overrides in force that hold or drop broadly) " +
        "and failures (failed or partial runs in the last day with no signal raised for them); {error} there when its " +
        "reads failed, which never fails the counts. Tier 1.",
      inputSchema: {
        as_of: z.string().optional().describe("Pin the clock, an ISO timestamp with offset. It does not rewind the data. Default now."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getOverwatchNightlyCountsTool, args, token),
  );

  server.registerTool(
    "get_overwatch_plan",
    {
      title: "Get Overwatch Plan",
      description:
        "Read Overwatch's rulebook: the one active plan, whole: instructions (focus, what to watch, tone), settings " +
        "(active_project_limit, limit_mode, pushes_per_day, push_time, stall_days, waiting_on_alex_days, fading_days, " +
        "overrun_factor, inbox_backlog_threshold, weekly_day, audit_every_weeks) and checks_next_run. history: true " +
        "lists every plan, newest first, with written_by, reason and supersedes_id. Tier 1.",
      inputSchema: {
        history: z.boolean().optional().describe("true for every plan, not just the active one."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getOverwatchPlanTool, args, token),
  );

  server.registerTool(
    "create_overwatch_plan",
    {
      title: "Create Overwatch Plan",
      description:
        "Replace Overwatch's active plan with a new one: the old one stays as history. Pass the whole instructions and " +
        "the whole settings object, and a reason. checks_next_run carries over unless checks is given. Only when Alex " +
        "has agreed the change in this conversation; the nightly job proposes changes as an inbox item instead. Tier 3: " +
        "the first call writes nothing and returns a proposal saying what changes (instructions, each setting, checks); " +
        "show it to Alex and call again with confirmed: true after he approves.",
      inputSchema: {
        instructions: z.string().describe("The whole instructions text."),
        settings: z.record(z.any()).describe("The whole settings object."),
        reason: z.string().describe("Why the plan changes."),
        written_by: z.enum(["alex", "overwatch"]).optional().describe("Default alex; overwatch when its proposal was accepted."),
        checks: z.array(owCheck).optional().describe("Replace the checks for the next run. Default: carry them over."),
        confirmed: z.boolean().optional().describe("true to write, after Alex approves the proposal."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createOverwatchPlanTool, args, token),
  );

  server.registerTool(
    "update_overwatch_checks",
    {
      title: "Update Overwatch Checks",
      description:
        "Replace checks_next_run on the active plan: what the next nightly run should look at. Each check needs text " +
        "and check_on (YYYY-MM-DD); about is an app id or group id. The nightly job's one in-place change to its plan. " +
        "Tier 2.",
      inputSchema: {
        checks: z.array(owCheck).describe("The new list; an empty list clears it."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateOverwatchChecksTool, args, token),
  );

  server.registerTool(
    "get_delivery_rules",
    {
      title: "Get Delivery Rules",
      description:
        "Read the delivery section of Overwatch's active plan: the rules the dispatcher applies to every signal: window (quiet hours outside it), pace (max_pops_per_hour, max_pops_per_day, min_gap_minutes), priority, defaults by severity, bundling, escalation, merge and watchers (the apps the dispatcher's watch stage reads). " +
        "Returns { plan_id, delivery }, or delivery null with a note when the plan has none. Change the rules with create_overwatch_plan (settings.delivery). Tier 1.",
      inputSchema: {},
    },
    async (args: Record<string, unknown>) => runToolForMcp(getDeliveryRulesTool, args, token),
  );

  const overrideDryRun =
    "Dry run unless dry_run is false: it checks the override against the plan's rules (a hold or drop must end within " +
    "14 days of now; one that names nothing in particular needs confirm_broad) and lists the last 7 days' signals " +
    "whose decision would change, before and after in plain words. That list is an estimate from each signal's " +
    "recorded decision, not a re-run of the dispatcher: an override's own hourly and daily limits are not replayed. " +
    "Show Alex the result; save only after he says yes, by calling again with dry_run: false and confirmed: true. " +
    "Saving writes a new Overwatch plan version that changes only delivery.overrides. Never in a scheduled run. Tier 3.";

  server.registerTool(
    "add_delivery_override",
    {
      title: "Add Delivery Override",
      description:
        "Add one exception to the dispatcher's delivery rules, e.g. 'DJ is too chatty': DJ signals become inbox items " +
        "instead of notifications. override is { label, match, when, effect, confirm_broad } as in the notification " +
        "routing spec 5.1: match by app, job, subject_key (exact or 'prefix*'), severity, kind (nudge, flag, info, " +
        "encouragement, failure) or started_by; when by starts_at, ends_at, days_of_week (mon..sun) and time_from to " +
        "time_to (Pacific); effect by severity (a value, or 1 / -1), decision (notify, inbox, hold, drop), pace " +
        "(exempt, max_per_hour, max_per_day, min_gap_minutes), window ({ignore: true} or {start, end}), bundle (never, " +
        "always), merge (false) or priority (before, after). created_at is set for you. A label already in use is " +
        "refused unless that override has ended. " + overrideDryRun,
      inputSchema: {
        override: z.record(z.any()).describe("{ label, match, when, effect, confirm_broad }; label is required."),
        reason: z.string().describe("One line: why, in Alex's words."),
        dry_run: z.boolean().optional().describe("Default true: check and show the changes, save nothing."),
        confirmed: z.boolean().optional().describe("true with dry_run false to save, after Alex approves."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(addDeliveryOverrideTool, args, token),
  );

  server.registerTool(
    "end_delivery_override",
    {
      title: "End Delivery Override",
      description:
        "End one exception in the dispatcher's delivery rules, by its label. It sets the override's end to now and keeps " +
        "it in the plan, so the Dispatcher screen shows it as ended; one that has not started yet is removed. The dry " +
        "run lists the last 7 days' signals it changed that go back to the plan's own rules. " + overrideDryRun,
      inputSchema: {
        label: z.string().describe("The override's label, as get_delivery_rules shows it."),
        reason: z.string().describe("One line: why it ends."),
        dry_run: z.boolean().optional().describe("Default true: check and show the changes, save nothing."),
        confirmed: z.boolean().optional().describe("true with dry_run false to save, after Alex approves."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(endDeliveryOverrideTool, args, token),
  );

  server.registerTool(
    "get_overwatch_watch",
    {
      title: "Get Overwatch Watch Items",
      description:
        "List Overwatch's dated adjustments: focus, ease_off (an app's quiet days stop counting) and keep_an_eye_on. " +
        "Default: current ones (started and not ended, Pacific days), soonest to end first; current: false for all. " +
        "Tier 1.",
      inputSchema: {
        kind: owEnum(WATCH_KINDS).optional().describe("focus, ease_off or keep_an_eye_on."),
        app_id: z.string().optional().describe("Only items about this app."),
        group_id: z.string().optional().describe("Only items about this Project group."),
        current: z.boolean().optional().describe("Default true: only items in force today."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getOverwatchWatchTool, args, token),
  );

  server.registerTool(
    "create_overwatch_watch",
    {
      title: "Create Overwatch Watch Item",
      description:
        "Add a dated adjustment: focus on something, ease_off something, or keep_an_eye_on something, from starts_on " +
        "(default today) to ends_on. Point it at an app_id, group_id or intent_id when it is about one. A current focus " +
        "or keep_an_eye_on naming an intention or its group keeps that intention out of the nightly fading candidates. Tier 2.",
      inputSchema: {
        kind: owEnum(WATCH_KINDS).describe("focus, ease_off or keep_an_eye_on."),
        text: z.string().describe("What it is about, in plain words."),
        app_id: z.string().optional().describe("The app it is about, an id from get_apps."),
        group_id: z.string().optional().describe("The Project group it is about."),
        intent_id: z.string().optional().describe("The one intention it names, an id from get_intents."),
        starts_on: z.string().optional().describe("First day, YYYY-MM-DD. Default today (Pacific)."),
        ends_on: z.string().describe("Last day, YYYY-MM-DD."),
        created_by: z.enum(["alex", "overwatch"]).optional().describe("Default alex."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createOverwatchWatchTool, args, token),
  );

  server.registerTool(
    "update_overwatch_watch",
    {
      title: "Update Overwatch Watch Item",
      description:
        "Change one watch item by id: its text, dates or intent_id; or expiry_noted: true once a note has mentioned that it " +
        "expired, so it is said once. Tier 2.",
      inputSchema: {
        id: z.string().describe("The watch item's id."),
        text: z.string().optional().describe("New text."),
        starts_on: z.string().optional().describe("New first day, YYYY-MM-DD."),
        ends_on: z.string().optional().describe("New last day, YYYY-MM-DD."),
        intent_id: z.string().nullable().optional().describe("The one intention it names; null clears it."),
        expiry_noted: z.boolean().optional().describe("true: the note has mentioned its expiry."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateOverwatchWatchTool, args, token),
  );

  server.registerTool(
    "get_overwatch_notes",
    {
      title: "Get Overwatch Notes",
      description:
        "Read Overwatch's notes, newest first: one nightly and at most one weekly per day, each with body (markdown) " +
        "and flags (structured findings). Filter by period and a for_date range (from, to: YYYY-MM-DD). Tier 1.",
      inputSchema: {
        period: owEnum(NOTE_PERIODS).optional().describe("nightly or weekly."),
        from: z.string().optional().describe("Earliest for_date, YYYY-MM-DD."),
        to: z.string().optional().describe("Latest for_date, YYYY-MM-DD."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getOverwatchNotesTool, args, token),
  );

  server.registerTool(
    "create_overwatch_note",
    {
      title: "Create Overwatch Note",
      description:
        "Write the day's nightly or weekly note: body in markdown and flags as a JSON object of structured findings " +
        "(quiet apps, stalls, backlogs, over-limit, stopped schedules, friction). for_date defaults to today (Pacific). " +
        "A second call for the same period and day replaces the note. Records the active plan. Tier 2.",
      inputSchema: {
        period: owEnum(NOTE_PERIODS).describe("nightly or weekly."),
        for_date: z.string().optional().describe("The day, YYYY-MM-DD. Default today (Pacific)."),
        body: z.string().describe("The note, in markdown."),
        flags: z.record(z.any()).optional().describe("Structured findings, so the tab can render them."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createOverwatchNoteTool, args, token),
  );

  server.registerTool(
    "get_claim_blocks",
    {
      title: "Get Claim Blocks",
      description:
        "List claims block episodes between CLI threads, newest first: waiter_code was refused a file holder_code " +
        "held, from blocked_at to cleared_at (null while live). repeat_count counts refused attempts, not episodes. " +
        "Filter by waiter_code, holder_code, code (either side), since (YYYY-MM-DD) and open. Tier 1.",
      inputSchema: {
        waiter_code: z.string().optional().describe("The project that was refused."),
        holder_code: z.string().optional().describe("The project holding the claim."),
        code: z.string().optional().describe("A project on either side."),
        since: z.string().optional().describe("Episodes that started on or after this date, YYYY-MM-DD."),
        open: z.boolean().optional().describe("true: only live blocks; false: only cleared ones."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getClaimBlocksTool, args, token),
  );

  server.registerTool(
    "update_app_profile",
    {
      title: "Update App Profile",
      description:
        "Set Alex's profile of one app (creating it if needed): activity_recipe (plain words telling the nightly job " +
        "how to read the app's activity, naming the tools), rhythm_days (days of silence before it counts as quiet; " +
        "null for no rhythm) and current_state (about a page on what the app does today). Only the fields passed " +
        "change; null clears one. Tier 2.",
      inputSchema: {
        app_id: z.string().describe("The app, an id from get_apps."),
        activity_recipe: z.string().nullable().optional().describe("How to read this app's activity."),
        rhythm_days: z.number().nullable().optional().describe("Days of silence before it is quiet, 1 to 365."),
        current_state: z.string().nullable().optional().describe("What the app does today, its flows and gaps."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateAppProfileTool, args, token),
  );

  server.registerTool(
    "record_seen_releases",
    {
      title: "Record Seen Releases",
      description:
        "Record release-note entries the weekly feature watch has read, up to 50 per call. Returns recorded (the ones " +
        "new this time, which are the ones to report) and already_seen. Tier 1.",
      inputSchema: {
        entries: z.array(z.object({
          source: owEnum(RELEASE_SOURCES).describe("claude_release_notes, claude_code_changelog or api_release_notes."),
          entry_key: z.string().describe("The entry's identity in its source: a version, date or heading."),
          title: z.string().describe("The entry's heading."),
          summary: z.string().optional().describe("A line on what it changes."),
        })).describe("The entries read."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(recordSeenReleasesTool, args, token),
  );

  const owProcess = z.string().describe(`One of ${FRICTION_PROCESSES.join(", ")}, or skill:<name>.`);

  server.registerTool(
    "log_friction",
    {
      title: "Log Friction",
      description:
        "Log a snag in how the work runs: Alex missed or misread an instruction, said a format or flow is not working, " +
        "or had to correct how something was presented. Log it without asking and mention it in one line. process: " +
        `${FRICTION_PROCESSES.join(", ")}, or skill:<name>. Fixes wait for a pattern: the weekly job proposes one once a ` +
        "process has friction_trigger_count open entries within friction_window_days days (Overwatch's plan " +
        "settings). Tier 1.",
      inputSchema: {
        what_happened: z.string().describe("What happened, in plain words."),
        process: owProcess,
        project_code: z.string().optional().describe("The CLI project code it happened in."),
        suggested_fix: z.string().optional().describe("A fix, if one is obvious."),
        occurred_at: z.string().optional().describe("When, ISO with offset. Default now."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(logFrictionTool, args, token),
  );

  server.registerTool(
    "get_friction",
    {
      title: "Get Friction",
      description:
        "List process friction entries, newest first. Default: status open, the only ones that count toward the weekly " +
        "trigger; status fixed, wont_fix or all for the others. Filter by process, project_code, pattern_id and since " +
        "(YYYY-MM-DD). Tier 1.",
      inputSchema: {
        process: owProcess.optional(),
        project_code: z.string().optional().describe("Only this project."),
        pattern_id: z.string().optional().describe("Only entries grouped into this pattern."),
        since: z.string().optional().describe("Entries on or after this date, YYYY-MM-DD."),
        status: z.string().optional().describe(`One of ${FRICTION_STATUSES.join(", ")}, or all. Default open.`),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getFrictionTool, args, token),
  );

  server.registerTool(
    "update_friction",
    {
      title: "Update Friction",
      description:
        "Group friction entries into one pattern (pattern_id: an existing pattern's id, or \"new\") and/or set their " +
        "status: fixed (resolved_by: what fixed it), wont_fix (wont_fix_reason, one line on why; resolved_by defaults " +
        "to alex), or open again (clears the stamp and reason). fixed and wont_fix stamp resolved_at now, and neither " +
        "counts toward the weekly trigger. resolved_by alone means fixed. Up to 50 ids. Returns the updated entries and " +
        "any ids not found. Tier 2.",
      inputSchema: {
        ids: z.array(z.string()).describe("The friction entries' ids."),
        pattern_id: z.string().optional().describe("An existing pattern id, or \"new\" to start one."),
        status: owEnum(FRICTION_STATUSES).optional().describe("fixed, wont_fix, or open to reopen."),
        resolved_by: z.string().optional().describe("Who or what closed it: a skill change, a prompt change."),
        wont_fix_reason: z.string().optional().describe("Required for wont_fix: one line on why."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateFrictionTool, args, token),
  );

  // --- Overwatch Phase 7: the inventory, open work and finish summaries (spec 4.9, 4.13, 4.14 and 7) ---
  server.registerTool(
    "get_platform_inventory",
    {
      title: "Get Platform Inventory",
      description:
        "List the platform's moving parts, rebuilt by `npm run inventory`: tools (with the tables they read and write), " +
        "skills, edge functions, task prompts, tables and views, triggers and screens. Filter by kind, name (contains), " +
        "app_id, table (the parts that read or write it, each with uses: reads, writes or both), and reads_any: true " +
        "(generic readers such as get_records, which read any table). The NOTE gives the counts per kind. Tier 1.",
      inputSchema: {
        kind: z.enum(INVENTORY_KINDS as unknown as [string, ...string[]]).optional().describe("Only this kind of part."),
        name: z.string().optional().describe("Only parts whose name contains this."),
        app_id: z.string().optional().describe("Only parts of this app (an id from get_apps)."),
        table: z.string().optional().describe("Only parts that read or write this table or view, e.g. inbox or platform.registry."),
        reads_any: z.boolean().optional().describe("true: only generic readers, which read any registered table."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getPlatformInventoryTool, args, token),
  );

  server.registerTool(
    "get_open_work",
    {
      title: "Get Open Work",
      description:
        "List unfinished work written down in docs/ spec, progress and review files, by file and line: open checkboxes, " +
        "deferred phases (and bullets under a Later heading), and not-fixed notes. docs/history keeps only follow-ups, " +
        "deferred and not-fixed lines. Filter by file (contains), project_code, kind, and where: live (docs/ outside " +
        "history), history, or all (default). Tier 1.",
      inputSchema: {
        file: z.string().optional().describe("Only files whose path contains this, e.g. warren_buffet."),
        project_code: z.string().optional().describe("Only this project, from the file name."),
        kind: z.enum(OPEN_WORK_KINDS as unknown as [string, ...string[]]).optional(),
        where: z.enum(OPEN_WORK_WHERE as unknown as [string, ...string[]]).optional().describe("live, history or all (default)."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getOpenWorkTool, args, token),
  );

  server.registerTool(
    "get_finish_summaries",
    {
      title: "Get Finish Summaries",
      description:
        "List what each worktree's gitpush Finish carried into main (diff stat, migrations, tools, skills, edge functions, " +
        "task prompts, paths), newest first. Default: only those not yet reviewed; all: true for every one. Filter by " +
        "project_code. Tier 1.",
      inputSchema: {
        all: z.boolean().optional().describe("true: reviewed ones too."),
        project_code: z.string().optional().describe("Only this project."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getFinishSummariesTool, args, token),
  );

  server.registerTool(
    "mark_finish_summaries_reviewed",
    {
      title: "Mark Finish Summaries Reviewed",
      description:
        "Mark finish summaries as reviewed by a run: sets reviewed_at to now and reviewed_by_run. Up to 50 ids. " +
        "Returns the updated summaries and any ids not found. Tier 2.",
      inputSchema: {
        ids: z.array(z.string()).describe("The finish summaries' ids."),
        run_id: z.string().describe(
          "The id create_platform_run returned for the run doing the review (a platform_runs id, a uuid), " +
            "stored as reviewed_by_run. Not a run tag.",
        ),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(markFinishSummariesReviewedTool, args, token),
  );

  // --- Overwatch Phase 8b: portfolios and their plans (spec 4.16 and 7) ---
  const pfSlice = z.object({
    position: z.number().describe("Order within the lane, from 1."),
    group_id: z.string().describe("A Project group id (get_project_plans)."),
    phases: z.string().optional().describe("The phases this slice covers, e.g. \"Phases 2 and 3\"; omit for the whole project."),
    why: z.string().optional().describe("Its place in terms of the theory."),
    status: z.enum(SLICE_STATUSES as unknown as [string, ...string[]]).optional().describe("Default planned."),
    paused_reason: z.string().optional().describe("Required when paused."),
  });
  const pfLane = z.object({
    name: z.string().describe("Unique in the version, e.g. Main, SAM, Client work."),
    position: z.number().describe("Order of the lane, from 1."),
    note: z.string().optional().describe("What the lane is for."),
    slices: z.array(pfSlice).optional().describe("The lane's slices, at most one in_progress."),
  });

  server.registerTool(
    "get_portfolios",
    {
      title: "Get Portfolios",
      description:
        "List the portfolios (the Alfred ecosystem, client work, …) in switch order, each with its context_ids and its " +
        "active plan in brief: id, the theory's first line, review_by, and slice counts by status (null when it has no " +
        "plan yet). Archived ones are left out unless archived is include or only. Tier 1.",
      inputSchema: { ...readOptions({ archived: "exclude" }) },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getPortfoliosTool, args, token),
  );

  server.registerTool(
    "upsert_portfolio",
    {
      title: "Upsert Portfolio",
      description:
        "Create a portfolio, or change one: with id, change that portfolio (rename it, set its contexts, position or " +
        "archived); without id, name creates it, or updates the one already called that. context_ids are the contexts " +
        "it covers, so its Project groups there that no slice names show as not in the plan. Tier 2.",
      inputSchema: {
        id: z.string().optional().describe("The portfolio to change; omit to create by name."),
        name: z.string().optional().describe("Its name; required to create."),
        context_ids: z.array(z.string()).optional().describe("The contexts it covers (get_contexts). Replaces the list."),
        position: z.number().optional().describe("Order on the Overwatch tab's switch, from 0."),
        archived: z.boolean().optional().describe("true hides it from the switch; its plans are kept."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(upsertPortfolioTool, args, token),
  );

  server.registerTool(
    "get_portfolio_plan",
    {
      title: "Get Portfolio Plan",
      description:
        "Read a portfolio's plan: its active version (or the version plan_id names), with the theory, notes for next " +
        "review, review_by and reason, and its lanes in order, each with its slices in order (Project group name and " +
        "status, project code, phases, why, status, paused_reason). versions lists every version, newest first (id, " +
        "active, written_by, reason, review_by, created_at); read an older one by its plan_id. Name the portfolio by " +
        "portfolio_id or portfolio (its name), or pass plan_id alone. Tier 1.",
      inputSchema: {
        portfolio_id: z.string().optional().describe("The portfolio's id (get_portfolios)."),
        portfolio: z.string().optional().describe("The portfolio's name, instead of its id."),
        plan_id: z.string().optional().describe("A version to read instead of the active one."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getPortfolioPlanTool, args, token),
  );

  server.registerTool(
    "create_portfolio_plan",
    {
      title: "Create Portfolio Plan",
      description:
        "Write a new version of a portfolio's plan, replacing the active one, which stays as history. Pass the whole " +
        "plan: the theory (the ordering principles), a reason, and every lane with its slices; a slice is a Project " +
        "group plus the phases done in it, so one project can appear in several slices. Starting, finishing or pausing " +
        "a slice is not a new version: use update_portfolio_slice. Only when Alex has agreed the plan in this " +
        "conversation. Tier 3: the first call writes nothing and returns a proposal (theory change, lanes added, " +
        "removed or renamed, slices added, removed or moved); show it to Alex and call again with confirmed: true " +
        "after he approves. Returns the new version with its lanes and slices.",
      inputSchema: {
        portfolio_id: z.string().describe("The portfolio (get_portfolios)."),
        theory: z.string().describe("The ordering principles behind this version, whole."),
        reason: z.string().describe("Why this version replaces the last."),
        notes_for_next_review: z.string().optional().describe("What to reconsider at the next review, and when."),
        review_by: z.string().optional().describe("Review the plan by this date, YYYY-MM-DD."),
        written_by: z.enum(["alex", "overwatch"]).optional().describe("Default alex; overwatch when its proposal was accepted."),
        lanes: z.array(pfLane).describe("Every lane of the new version, with its slices."),
        confirmed: z.boolean().optional().describe("true to write, after Alex approves the proposal."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createPortfolioPlanTool, args, token),
  );

  server.registerTool(
    "update_portfolio_slice",
    {
      title: "Update Portfolio Slice",
      description:
        "Change a slice's status on the active plan: in_progress (at most one per lane), done, paused (with " +
        "paused_reason) or back to planned. Moving, adding or editing a slice is a new version (create_portfolio_plan); " +
        "a superseded version's slices cannot change. Tier 2.",
      inputSchema: {
        id: z.string().describe("The slice's id (get_portfolio_plan)."),
        status: z.enum(SLICE_STATUSES as unknown as [string, ...string[]]),
        paused_reason: z.string().optional().describe("Required for paused: one line on why."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updatePortfolioSliceTool, args, token),
  );

  // --- Warren Buffet, Phase 1 (docs/technical-spec-warren_buffet-w7b.md §8) ---
  const WB_SIGN =
    "Sign rule for every amount: money in is positive, money out is negative, on every account — a card charge is negative, a card payment positive, and a balance owed on a card or loan is negative. ";
  const WB_ROLE_NOTE =
    "An account's role decides which net-worth group it counts in; an unassigned account is shown but kept out of net worth, so assigning a role is how an account enters the net worth math. ";
  const wbRole = z.enum(["unassigned", "spending_cash", "reserve_cash", "credit_card", "emergency_credit",
    "loan", "retirement", "taxable_investment", "rewards", "history_rollup", "closed"]);
  const wbDate = (what: string) => z.string().optional().describe(`${what}, YYYY-MM-DD (Pacific date).`);
  const wbKind = z.enum(["spend", "income", "transfer", "refund", "investment", "interest", "fee"]);

  server.registerTool(
    "get_wb_accounts",
    {
      title: "Get Money Accounts",
      description:
        "List the household money accounts (Warren Buffet), each with its latest balance (balance, available_balance, as_of), staleness_days since that snapshot, role, owner, label (display_name, else the bank's name), source (simplefin or manual), and notes. Read notes before any analysis. Hidden accounts are left out unless include_hidden is true. " +
        WB_ROLE_NOTE + WB_SIGN + "Sorted by role, then label. Tier 1.",
      inputSchema: {
        role: wbRole.optional().describe("Only accounts with this role."),
        owner: z.enum(["alex", "elise", "joint", "none"]).optional().describe("Only this owner; 'none' = no owner assigned yet."),
        include_hidden: z.boolean().optional().describe("Include hidden accounts. Default false."),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbAccountsTool, args, token),
  );

  server.registerTool(
    "get_wb_balance_history",
    {
      title: "Get Money Balance History",
      description:
        "Balance over time, newest first. Pass exactly one of: account_id, for that account's recorded snapshots (as_of, balance, available_balance, source sync/manual/import, notes); or role, for that role group's daily total from the net worth view, which carries each account's last balance forward on days with no snapshot (credit_card and emergency_credit share one total, credit_owed; rewards are converted to dollars only where a value per unit is set). " +
        WB_SIGN + "Tier 1.",
      inputSchema: {
        account_id: z.string().optional().describe("One account's id (get_wb_accounts, field account_id)."),
        role: wbRole.optional().describe("A role whose group total you want, instead of account_id."),
        from: wbDate("Earliest date"),
        to: wbDate("Latest date"),
        limit: z.number().optional().describe("Max rows (days), default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbBalanceHistoryTool, args, token),
  );

  server.registerTool(
    "get_wb_net_worth",
    {
      title: "Get Net Worth",
      description:
        "Daily net worth, newest first: one row per date with totals by group (spending_cash, reserve_cash, credit_owed, loans, retirement, taxable_investments, rewards, history_rollup, closed, unassigned) and net_worth. Each account carries its last known balance forward on days with no snapshot. net_worth includes every group except unassigned. " +
        WB_ROLE_NOTE + WB_SIGN + "Tier 1.",
      inputSchema: {
        from: wbDate("Earliest date"),
        to: wbDate("Latest date"),
        limit: z.number().optional().describe("Max rows (days), default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbNetWorthTool, args, token),
  );

  server.registerTool(
    "get_wb_transactions",
    {
      title: "Get Money Transactions",
      description:
        "Bank transactions, newest first (pending ones without a posted date come first): amount, dates, the raw description and payee as SimpleFIN reported them, plus the Phase 2 fields: clean_description, merchant_name, kind (spend, income, transfer, refund, investment, interest, fee) with kind_source, transfer_pair_id, reviewed, tag_names, split_count, needs_review, excluded_tags (tags removed by hand or by Claude, which rules never put back), project_names (the projects on any of its parts), source (sync or history_import) and the account_label. " +
        WB_SIGN + "from/to filter the posted date in Pacific time, so a pending charge with no posted date only appears when no date range is given. Tier 1.",
      inputSchema: {
        account_id: z.string().optional().describe("Only this account (get_wb_accounts, field account_id)."),
        from: wbDate("Posted on or after"),
        to: wbDate("Posted on or before"),
        search: z.string().optional().describe("Text to find in the raw or clean description or the payee, case-insensitive."),
        min_amount: z.number().optional().describe("Lowest amount, signed. To find deposits of 100 or more, pass min_amount 100."),
        max_amount: z.number().optional().describe("Highest amount, signed. To find spending over 100, pass max_amount -100."),
        pending: z.boolean().optional().describe("true = only pending, false = only posted."),
        kind: wbKind.optional().describe("Only this kind."),
        merchant_id: z.string().optional().describe("Only this merchant (get_wb_merchants, field id)."),
        subscription_id: z.string().optional().describe("Only charges linked to this subscription (get_wb_subscriptions, field id). Use it to count a subscription's charges in a review; a merchant can have several subscriptions."),
        tag: z.union([z.string(), z.array(z.string())]).optional().describe("A tag name, or a list: rows carrying any of them."),
        needs_review: z.boolean().optional().describe("true = only rows in the review queue."),
        source: z.enum(["sync", "history_import", "both"]).optional().describe("Where rows came from: sync = the live bank feed, history_import = bank history imported from files, from before the feed began. Default both."),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbTransactionsTool, args, token),
  );

  server.registerTool(
    "get_wb_order_items",
    {
      title: "Get Amazon and Whole Foods Items",
      description:
        "Items bought from Amazon and Whole Foods since September 2024, newest order first, for questions like when something was last bought or what it has cost over time. Each row has order_date, ship_date, product_name, department, quantity, unit_amount (price of one, before tax), line_amount (the line's total, with tax, shipping and discounts), refunded_amount and refund_date, site, tag_id (its category, once set) and matched_charge: the card charge for its shipment, with its signed amount and days_apart, or null. Amazon shipments match only when one charge is exactly the amount within 0 to 3 days; Whole Foods items are never matched. Item amounts are positive prices; a matched charge follows the sign rule. Refunds are included where they could be tied to an item; Amazon reports them per order, so some refunded items still show no refund. Digital orders are not here. Tier 1.",
      inputSchema: {
        search: z.string().optional().describe("Words to find in the product name, case-insensitive. Every word must appear, in any order."),
        site: z.enum(["amazon", "wholefoods"]).optional().describe("Only this store. Default both."),
        from: wbDate("Ordered on or after"),
        to: wbDate("Ordered on or before"),
        ...readOptions({}),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbOrderItemsTool, args, token),
  );

  server.registerTool(
    "set_wb_order_item_tags",
    {
      title: "Set Amazon and Whole Foods Item Categories",
      description:
        "Set the Category tag on order items, in one of three ways: chosen items, every row of one product, or every untagged item of one site. Only active tags from the Category group are accepted; if nothing fits, create a new Category tag first rather than force a poor fit. Whole Foods items default to Groceries through untagged_site. This changes no charge: run split_wb_order_charges afterwards. Returns how many items changed. Tier 2.",
      inputSchema: {
        tag_id: z.string().describe("The Category tag to set (get_wb_tags, field id)."),
        item_ids: z.array(z.string()).optional().describe("These items, up to 100 (get_wb_order_items, field id)."),
        asin: z.string().optional().describe("Every row of this product at once, including rows already tagged."),
        untagged_site: z.enum(["amazon", "wholefoods"]).optional().describe("Every item of this store that has no category yet. Items already tagged stay."),
        source: z.enum(["claude", "manual"]).optional().describe("Who decided: claude, the default, or manual when Alex chose it."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(setWbOrderItemTagsTool, args, token),
  );

  server.registerTool(
    "split_wb_order_charges",
    {
      title: "Split Amazon Charges by Order Items",
      description:
        "Split each matched Amazon charge by its items' categories: one split per category, with tax, shipping and discounts spread in proportion so the splits sum exactly to the charge. Untagged items stay on Amazon (unsorted); unmatched charges and Whole Foods are untouched. Safe to rerun after tags change: it rebuilds only the splits it made. Returns counts split and unchanged, and transaction ids it skipped: split by hand or by Claude, categorised by hand, with a project or planned match, or whose amount changed, plus any that failed. Tier 2.",
      inputSchema: {
        transaction_ids: z.array(z.string()).optional().describe("Only these charges, up to 50. Default every matched charge."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(splitWbOrderChargesTool, args, token),
  );

  server.registerTool(
    "get_wb_holdings",
    {
      title: "Get Investment Holdings",
      description:
        "Investment positions (symbol, description, shares, market_value, cost_basis, purchase_price) for one day, largest market value first, with the account's name. Without as_of: the most recent day holdings were recorded (for one account, that account's most recent day). Tier 1.",
      inputSchema: {
        account_id: z.string().optional().describe("Only this account (get_wb_accounts, field account_id)."),
        as_of: wbDate("The day to read"),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbHoldingsTool, args, token),
  );

  server.registerTool(
    "update_wb_account",
    {
      title: "Update Money Account",
      description:
        "Edit the human columns of one account, by id: display_name, owner, role, credit_limit, reward_unit, reward_value_per_unit, expires_on, active_from, active_until, is_hidden, notes, and for credit cards statement_close_day, payment_due_day and autopay (read by get_wb_action_items for card bills; take them from the statement, never guess). Pass null to clear a field (except role and is_hidden). What the sync owns (name, institution, last4, currency, source) cannot be edited. " +
        WB_ROLE_NOTE + "history_rollup accounts count only from active_from to active_until, and never without active_until; active_from may not be after active_until. Returns the updated account. Audited and reversible. Tier 2.",
      inputSchema: {
        id: z.string().describe("The account's id (get_wb_accounts, field account_id)."),
        display_name: z.string().nullable().optional().describe("Label shown instead of the bank's name."),
        owner: z.enum(["alex", "elise", "joint"]).nullable().optional().describe("Whose account it is."),
        role: wbRole.optional().describe("Which net-worth group it counts in. 'unassigned' takes it out of net worth."),
        credit_limit: z.number().nullable().optional().describe("Credit line in dollars, e.g. a HELOC limit SimpleFIN reports as 0."),
        reward_unit: z.string().nullable().optional().describe("e.g. 'points' or 'miles' (rewards accounts)."),
        reward_value_per_unit: z.number().nullable().optional().describe("Dollars per unit; null leaves a rewards balance out of net worth."),
        expires_on: z.string().nullable().optional().describe("Rewards expiry or CD maturity, YYYY-MM-DD."),
        active_from: z.string().nullable().optional().describe("history_rollup: first date it counts, YYYY-MM-DD."),
        active_until: z.string().nullable().optional().describe("history_rollup: last date it counts (the day before synced history starts), YYYY-MM-DD."),
        is_hidden: z.boolean().optional().describe("Hide from lists. Display only; does not change totals."),
        notes: z.string().nullable().optional().describe("Free-text context Claude reads before analysis."),
        statement_close_day: z.number().nullable().optional().describe("Credit cards: day of the month the statement closes, 1 to 31 (a short month uses its last day). null clears it."),
        payment_due_day: z.number().nullable().optional().describe("Credit cards: day of the month the statement balance is due, 1 to 31. null clears it."),
        autopay: z.enum(["none", "minimum", "full"]).nullable().optional().describe("Credit cards: what the bank pays automatically on the due day. null clears it."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateWbAccountTool, args, token),
  );

  server.registerTool(
    "create_wb_manual_account",
    {
      title: "Create Manual Money Account",
      description:
        "Create an account that SimpleFIN does not sync — a 401k, a HELOC limit holder, a rewards balance, or a history_rollup line from the old spreadsheet. Always created in the shared Money context, with source 'manual'. Refuses a second manual account with the same name (case-insensitive). Record its balances with record_wb_balance. " +
        WB_ROLE_NOTE + "A history_rollup counts only from active_from to active_until, and never without active_until. Returns the new account. Tier 1.",
      inputSchema: {
        name: z.string().describe("The account's name, e.g. 'Employer 401k'."),
        role: wbRole.optional().describe("Net-worth group. Default 'unassigned' (kept out of net worth)."),
        owner: z.enum(["alex", "elise", "joint"]).optional().describe("Whose account it is."),
        institution: z.string().optional().describe("Bank or provider."),
        display_name: z.string().optional().describe("Label shown instead of name."),
        last4: z.string().optional().describe("Last four digits only, if useful. Never more."),
        currency: z.string().optional().describe("Three-letter code. Default USD."),
        credit_limit: z.number().optional().describe("Credit line in dollars."),
        reward_unit: z.string().optional().describe("e.g. 'points'."),
        reward_value_per_unit: z.number().optional().describe("Dollars per unit."),
        expires_on: z.string().optional().describe("YYYY-MM-DD."),
        active_from: z.string().optional().describe("history_rollup: first date it counts, YYYY-MM-DD."),
        active_until: z.string().optional().describe("history_rollup: last date it counts, YYYY-MM-DD."),
        is_hidden: z.boolean().optional().describe("Default false."),
        notes: z.string().optional().describe("Free-text context."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createWbManualAccountTool, args, token),
  );

  server.registerTool(
    "record_wb_balance",
    {
      title: "Record Money Balance",
      description:
        "Record one balance for a MANUAL account on a date. Refused for a synced account, whose balances come from the sync, and never touches a row the sync wrote. If the date already has a manual or import row it is replaced in full (fields not passed become empty); the result's `replaced` says which source was replaced, or null for a new date. " +
        WB_SIGN + "Tier 2.",
      inputSchema: {
        account_id: z.string().describe("A manual account's id (get_wb_accounts, field account_id, source 'manual')."),
        balance: z.number().describe("Dollars, signed: a debt is negative."),
        as_of: wbDate("The balance date; default today, never in the future"),
        available_balance: z.number().optional().describe("Available balance in dollars, if different."),
        source: z.enum(["manual", "import"]).optional().describe("'import' for spreadsheet history, else 'manual' (default)."),
        notes: z.string().optional().describe("Where the number came from."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(recordWbBalanceTool, args, token),
  );

  // --- Warren Buffet, Phase 2 (docs/technical-spec-warren_buffet_p2-m4t.md §6, §6.1) ---
  const WB_MANUAL =
    "Tags, kinds and merchants set by hand (source manual) or by Claude (source claude) are never overwritten by rules; a rule only replaces its own tags. " +
    "A tag removed by hand or by Claude is never put back by rules, through any reprocess or re-split; adding that tag back by hand clears the removal. ";
  const WB_RULES =
    "Rules match on merchants (match.merchant_id), not on exact descriptions: put the messy bank text in a merchant's match_patterns, then write the rule against the merchant. ";
  const wbHandSource = z.enum(["claude", "manual"]).optional()
    .describe("'claude' (default) for your own judgment; 'manual' only when Alex or Elise told you the answer.");
  const wbIds = (what: string) => z.array(z.string()).describe(what);
  const wbMonth = (what: string) => z.string().optional().describe(`${what}, YYYY-MM.`);
  const wbMatch = z.object({
    merchant_id: z.string().optional().describe("Preferred: the merchant's id (get_wb_merchants)."),
    payee_contains: z.string().optional(),
    description_contains: z.string().optional().describe("Checks the raw and the clean description."),
    account_ids: z.array(z.string()).optional(),
    amount_min: z.number().optional().describe("Absolute amount, inclusive."),
    amount_max: z.number().optional().describe("Absolute amount, inclusive."),
    kind: wbKind.optional(),
  }).describe("All keys given must match. Case-insensitive substrings for *_contains.");

  server.registerTool(
    "get_wb_review_queue",
    {
      title: "Get Money Review Queue",
      description:
        "Transactions needing attention, newest first, each with its reason: no_kind (not processed yet), missing_required_tag (detail names the tag group, e.g. Category), transfer_candidate (looks like a transfer with no unique match), split_mismatch (splits do not add up), price_change (a charge on an active subscription that differs from its price by more than its tolerance; record_wb_subscription_price accepts it, mark_wb_reviewed dismisses a one-off), new_recurring (the newest charge of a detected, watching subscription; confirm or dismiss it with upsert_wb_subscription), planned_match (the app suggests this payment settles a planned item; planned_match_id, planned_item_name, planned_on, planned_amount, match_amount, planned_tolerance and planned_window_days describe it; answer it with update_wb_planned_match). Returns counts by reason over the date range (always every reason: the reason filter narrows only the items, not the counts), and the items with the fields needed to decide. " +
        WB_SIGN + "Tier 1.",
      inputSchema: {
        reason: z.enum(["no_kind", "missing_required_tag", "transfer_candidate", "split_mismatch", "price_change", "new_recurring", "planned_match"]).optional(),
        from: wbDate("Transaction date on or after"),
        to: wbDate("Transaction date on or before"),
        limit: z.number().optional().describe("Max items, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbReviewQueueTool, args, token),
  );

  server.registerTool(
    "get_wb_tags",
    {
      title: "Get Money Tags",
      description:
        "Tag groups (Category, Who, Tax, Label) with their tags as a tree (children under parents) and how many splits carry each tag. An exclusive group allows one tag per split. Inactive tags are left out unless include_inactive. Tier 1.",
      inputSchema: {
        group: z.string().optional().describe("Only this group, by name."),
        include_inactive: z.boolean().optional(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbTagsTool, args, token),
  );

  server.registerTool(
    "create_wb_tag",
    {
      title: "Create Money Tag",
      description:
        "Create a tag in a group, optionally under a parent in the same group (reports roll children up to parents). Refuses a duplicate name in the group. Tier 1.",
      inputSchema: {
        group: z.string().describe("The group's name or id, e.g. 'Category'."),
        name: z.string(),
        parent_id: z.string().optional().describe("Parent tag id, same group."),
        sort_order: z.number().optional(),
        notes: z.string().optional(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createWbTagTool, args, token),
  );

  server.registerTool(
    "update_wb_tag",
    {
      title: "Update Money Tag",
      description:
        "Rename, re-parent (same group, no cycles), deactivate (is_active false; used tags are deactivated, not deleted), reorder or annotate a tag. Audited. Tier 2.",
      inputSchema: {
        tag_id: z.string(),
        name: z.string().optional(),
        parent_id: z.string().nullable().optional().describe("null makes it top-level."),
        is_active: z.boolean().optional(),
        sort_order: z.number().optional(),
        notes: z.string().nullable().optional(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateWbTagTool, args, token),
  );

  server.registerTool(
    "get_wb_merchants",
    {
      title: "Get Merchants",
      description:
        "Merchants: a clean name, the bank-text patterns that map to it (case-insensitive substrings of the payee, then the description), and an optional default_kind. Tier 1.",
      inputSchema: {
        search: z.string().optional().describe("Text in the merchant's name."),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbMerchantsTool, args, token),
  );

  server.registerTool(
    "upsert_wb_merchant",
    {
      title: "Create or Update Merchant",
      description:
        "Create a merchant, or edit one by id or by name (case-insensitive). match_patterns replaces the list; each is a case-insensitive substring of at least 3 characters, matched against the payee first, then the raw description. Then reprocesses the transactions it touches (reprocess: false to skip). " +
        WB_MANUAL + "Tier 2.",
      inputSchema: {
        id: z.string().optional(),
        name: z.string().optional(),
        match_patterns: z.array(z.string()).optional().describe("Required for a new merchant."),
        default_kind: wbKind.nullable().optional().describe("Kind for this merchant's rows, unless an investment account or a person sets one."),
        notes: z.string().nullable().optional(),
        reprocess: z.boolean().optional().describe("Default true."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(upsertWbMerchantTool, args, token),
  );

  server.registerTool(
    "get_wb_rules",
    {
      title: "Get Money Rules",
      description:
        "Categorization rules in priority order (lower first), with tag and merchant names, hit_count (transactions matched now) and last_hit_at (newest matching transaction). " +
        WB_RULES + "Tier 1.",
      inputSchema: {
        active: z.boolean().optional(),
        merchant_id: z.string().optional().describe("Only rules matching this merchant."),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbRulesTool, args, token),
  );

  server.registerTool(
    "create_wb_rule",
    {
      title: "Create Money Rule",
      description:
        "Create a rule (created_by claude) that sets a kind, a merchant, a project and/or tags on matching posted transactions, then reprocesses what it matches (reprocess: false to skip). In an exclusive group the first rule by priority wins; the first matching rule with set_project_id sets the project, on single-split transactions only, and never over a project set or removed by hand. " +
        WB_RULES + WB_MANUAL + "For a fix to one transaction use create_wb_rule_from_transaction. Tier 2.",
      inputSchema: {
        name: z.string(),
        match: wbMatch,
        priority: z.number().optional().describe("Lower runs first. Default 100."),
        set_kind: wbKind.optional(),
        set_merchant_id: z.string().optional(),
        set_project_id: z.string().optional().describe("A project id (get_wb_projects)."),
        add_tag_ids: z.array(z.string()).optional(),
        notes: z.string().optional(),
        reprocess: z.boolean().optional().describe("Default true."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createWbRuleTool, args, token),
  );

  server.registerTool(
    "update_wb_rule",
    {
      title: "Update Money Rule",
      description:
        "Edit a rule (active: false deactivates it), then reprocess what it matched before and matches now. " +
        WB_RULES + WB_MANUAL + "Audited. Tier 2.",
      inputSchema: {
        rule_id: z.string(),
        name: z.string().optional(),
        match: wbMatch.optional(),
        priority: z.number().optional(),
        set_kind: wbKind.nullable().optional(),
        set_merchant_id: z.string().nullable().optional(),
        set_project_id: z.string().nullable().optional().describe("A project id, or null to stop setting one."),
        add_tag_ids: z.array(z.string()).optional(),
        notes: z.string().nullable().optional(),
        active: z.boolean().optional(),
        reprocess: z.boolean().optional().describe("Default true."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateWbRuleTool, args, token),
  );

  server.registerTool(
    "get_wb_rule_preview",
    {
      title: "Preview a Money Rule",
      description:
        "Dry run, writes nothing. With match: how many posted transactions a rule would catch, with samples. With transaction_id: the 'Always do this' plan for that transaction — its merchant (or the merchant to create, with a short pattern you can override), the dry-run count (too_narrow when 1 or fewer), and any existing rule for that merchant, which should be updated rather than duplicated. " +
        WB_RULES + "Tier 1.",
      inputSchema: {
        match: wbMatch.optional(),
        transaction_id: z.string().optional(),
        pattern: z.string().optional().describe("With transaction_id: the merchant pattern to use instead of the suggested one."),
        merchant_name: z.string().optional().describe("With transaction_id: name for a new merchant."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbRulePreviewTool, args, token),
  );

  server.registerTool(
    "create_wb_rule_from_transaction",
    {
      title: "Always Do This (Rule From a Fix)",
      description:
        "Turn a fix to one transaction into a rule for its merchant. Without confirmed: true this returns a proposal: the merchant (created if needed, with a short pattern), the dry-run count, a too-narrow warning, and any existing rule for the merchant. Show Alex the proposal and call again with confirmed: true after he agrees. If a rule already exists for the merchant, pass update_rule_id to update it (preferred) or add_new_rule: true. The rule records the transaction it came from, then everything it touches is reprocessed. " +
        WB_RULES + WB_MANUAL + "Tier 3.",
      inputSchema: {
        transaction_id: z.string(),
        set_kind: wbKind.optional(),
        add_tag_ids: z.array(z.string()).optional(),
        pattern: z.string().optional().describe("Merchant pattern to use instead of the suggested one."),
        merchant_name: z.string().optional().describe("Name for a new merchant."),
        update_rule_id: z.string().optional().describe("Update this existing rule instead of adding one."),
        add_new_rule: z.boolean().optional().describe("Add a rule even though the merchant has one."),
        notes: z.string().optional(),
        confirmed: z.boolean().optional().describe("true to apply, after Alex approves the proposal."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createWbRuleFromTransactionTool, args, token),
  );

  server.registerTool(
    "tag_wb_transactions",
    {
      title: "Tag Money Transactions",
      description:
        "Add tags to, and/or remove tags from, up to 25 transactions (their single split; multi-split ones are skipped and listed — use split_wb_transaction). In an exclusive group the new tag replaces the old one. Bulk tagging is the job of rules. " +
        WB_MANUAL + "Tier 2.",
      inputSchema: {
        transaction_ids: wbIds("Up to 25 transaction ids."),
        tag_ids: z.array(z.string()).optional(),
        remove_tag_ids: z.array(z.string()).optional(),
        source: wbHandSource,
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(tagWbTransactionsTool, args, token),
  );

  server.registerTool(
    "set_wb_transaction_kind",
    {
      title: "Set Transaction Kind",
      description:
        "Set the kind and/or merchant of up to 25 transactions, or pair two as a transfer (pair_with, one transaction), or unpair. The source is recorded so processing never changes them back, then they are reprocessed. A paired row must be unpaired before its kind can change from transfer. " +
        WB_SIGN + WB_MANUAL + "Tier 2.",
      inputSchema: {
        transaction_ids: wbIds("Up to 25 transaction ids."),
        kind: wbKind.optional(),
        merchant_id: z.string().nullable().optional().describe("null clears it."),
        pair_with: z.string().optional().describe("The other side of a transfer: opposite sign, another account."),
        unpair: z.boolean().optional(),
        source: wbHandSource,
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(setWbTransactionKindTool, args, token),
  );

  server.registerTool(
    "split_wb_transaction",
    {
      title: "Split a Money Transaction",
      description:
        "Replace a transaction's splits, with their tags, in one step. Amounts are signed like the transaction and must add up to it exactly. tax_year is optional (default: the transaction's year). " +
        "Existing parts are reused in order, so their project and planned matches stay; project_id on a part sets it (null takes it off its project, and that sticks), and leaving it out keeps what the part had. " +
        WB_SIGN + "Tier 2.",
      inputSchema: {
        transaction_id: z.string(),
        splits: z.array(z.object({
          amount: z.number(),
          description: z.string().optional(),
          tax_year: z.number().optional(),
          notes: z.string().optional(),
          tag_ids: z.array(z.string()).optional(),
          project_id: z.string().nullable().optional().describe("A project id, or null for none."),
        })).describe("1 to 20 parts."),
        source: wbHandSource,
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(splitWbTransactionTool, args, token),
  );

  server.registerTool(
    "mark_wb_reviewed",
    {
      title: "Mark Transactions Reviewed",
      description:
        "Mark up to 50 transactions reviewed (or not), which takes them out of the tag and transfer reasons of the review queue. " +
        "With note (one transaction only, while marking it reviewed), the note is added after any note already on it; reviewed plus a note is what closes a card fee flag in get_wb_action_items. Ask Alex for the note's wording first. Tier 2.",
      inputSchema: {
        transaction_ids: wbIds("Up to 50 transaction ids."),
        reviewed: z.boolean().optional().describe("Default true."),
        note: z.string().optional().describe("Up to 2000 characters, for exactly one transaction, added after its existing note."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(markWbReviewedTool, args, token),
  );

  server.registerTool(
    "reprocess_wb_transactions",
    {
      title: "Reprocess Money Transactions",
      description:
        "Re-run cleaning, merchants, kinds, transfer pairing and rules over the given transactions or a posted-date range (at most 2000). Safe to repeat. " +
        WB_MANUAL + "Tier 2.",
      inputSchema: {
        transaction_ids: z.array(z.string()).optional(),
        from: wbDate("Posted on or after"),
        to: wbDate("Posted on or before"),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(reprocessWbTransactionsTool, args, token),
  );

  server.registerTool(
    "get_wb_spending",
    {
      title: "Get Spending by Tag",
      description:
        "Spending per month and tag for one group (default Category): level top rolls tags up to their top parent, leaf shows each tag. Kinds spend, refund and fee only; transfers, income and investments are excluded. Exclusive groups include an untagged row (tag_name null). " +
        WB_SIGN + "So spending is negative and refunds are positive. Tier 1.",
      inputSchema: {
        from_month: wbMonth("First month"),
        to_month: wbMonth("Last month"),
        group: z.string().optional().describe("Tag group name. Default 'Category'."),
        level: z.enum(["top", "leaf"]).optional().describe("Default top."),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbSpendingTool, args, token),
  );

  server.registerTool(
    "get_wb_cash_flow",
    {
      title: "Get Monthly Cash Flow",
      description:
        "Per month, newest first: income (income + interest), spending (spend + refund + fee), net, and how many rows are not processed yet. Transfers and investments are excluded. " +
        WB_SIGN + "Tier 1.",
      inputSchema: {
        from_month: wbMonth("First month"),
        to_month: wbMonth("Last month"),
        limit: z.number().optional().describe("Max months, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbCashFlowTool, args, token),
  );

  const WB_SUBS =
    "A subscription is the record of a recurring service; the Subscription Label tag stays the per-transaction marker, and insurance gets the Insurance label, not a subscription. " +
    "Prices are positive dollars. Charges link to their merchant's subscription by processing (by price within amount_tolerance when a merchant has several). " +
    "A charge that differs from the price is flagged price_change for review, never accepted automatically. ";
  const wbSubStatus = z.enum(["watching", "active", "paused", "cancelled"]);

  server.registerTool(
    "get_wb_subscriptions",
    {
      title: "Get Subscriptions",
      description:
        "Subscriptions with merchant, cadence and billing interval (interval_count + interval_unit), current_price (today), previous_price and last_change_on, amount_tolerance, term_end_date, auto_renew, review_date, last_charged_on, next_expected_on, charge_count, billed-through and bundle names, and overdue (active, more than 7 days past the expected charge, and not inside a prepaid term). watching = detected by the daily sync from monthly charges of similar size, not yet confirmed. " +
        "For reviews: usage_clues (where and how to tell it is used; null means ask Alex), last_reviewed_on and last_verdict (null when never reviewed). Call it at the start of a subscription review, with include_reviews for the history. " +
        WB_SUBS + "Tier 1.",
      inputSchema: {
        status: wbSubStatus.optional(),
        merchant_id: z.string().optional(),
        search: z.string().optional().describe("Part of the subscription's name."),
        overdue_only: z.boolean().optional().describe("Only subscriptions whose expected charge is missing."),
        include_prices: z.boolean().optional().describe("Add each subscription's price history, newest first."),
        include_reviews: z.boolean().optional().describe("Add each subscription's reviews, newest first, at most 10 each."),
        ...readOptions(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbSubscriptionsTool, args, token),
  );

  server.registerTool(
    "upsert_wb_subscription",
    {
      title: "Create or Update Subscription",
      description:
        "Create a subscription (default status active), or edit one by id: confirm a detected one with status active, pause or cancel, set plan, cadence or billing interval (interval_count + interval_unit: every 2 months is 2 + month, every 2 weeks is 2 + week; monthly, quarterly and annual are 1, 3 and 12 months, and any other interval sets cadence other; cadence other with no interval has no next date and is never overdue), prepaid term_end_date, auto_renew, review_date, billed_through_id (billed through another subscription, e.g. via a bundle provider), bundle_id (part of a bundle) and usage_clues. Only given fields change; null clears. Then reprocesses the merchant's transactions so charges link (reprocess: false to skip). " +
        "To dismiss a detection that is not a subscription (a utility, HOA, insurance or store), pass id and not_subscription: true alone: the merchant is marked not_subscription, so detection skips it, and the watching row is deleted. not_subscription: false restores detection for that merchant. " +
        WB_SUBS + "Tier 2.",
      inputSchema: {
        id: z.string().optional().describe("Omit to create."),
        name: z.string().optional().describe("Required to create."),
        plan: z.string().nullable().optional(),
        merchant_id: z.string().nullable().optional().describe("The charging merchant (get_wb_merchants)."),
        cadence: z.enum(["monthly", "quarterly", "annual", "other"]).optional(),
        interval_count: z.number().nullable().optional().describe("Every N units, 1 to 104; pass with interval_unit (both null clears)."),
        interval_unit: z.enum(["week", "month"]).nullable().optional(),
        expected_amount: z.number().nullable().optional().describe("Expected price, positive dollars."),
        amount_tolerance: z.number().optional().describe("Dollars a charge may differ and still count as the price. Default 0 (exact cents)."),
        term_end_date: wbDate("End of a prepaid term (no charge is expected or overdue before it)").nullable(),
        auto_renew: z.boolean().nullable().optional(),
        review_date: wbDate("When to review it, e.g. about 30 days before renewal").nullable(),
        billed_through_id: z.string().nullable().optional().describe("Another subscription this one is billed through."),
        bundle_id: z.string().nullable().optional().describe("The bundle subscription this one belongs to."),
        status: wbSubStatus.optional(),
        owner: z.enum(["alex", "elise", "joint"]).nullable().optional(),
        notes: z.string().nullable().optional(),
        usage_clues: z.string().nullable().optional().describe("Where and how to tell it is used: which app, intention, tag or merchant to look at, and what counts as one use. Save what Alex tells you during a review, so the next review can count uses without asking."),
        not_subscription: z.boolean().optional().describe("With id only: true dismisses a watching row and stops detection for its merchant; false restores detection."),
        reprocess: z.boolean().optional().describe("Default true."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(upsertWbSubscriptionTool, args, token),
  );

  server.registerTool(
    "record_wb_subscription_price",
    {
      title: "Record Subscription Price",
      description:
        "Record a subscription's price from a date (one price per day; the same day again replaces it). A charge is compared with the price on its date, so record the old price too when a price changed within the history. With transaction_id, effective_on defaults to that charge's date and the charge is linked to the subscription by hand. Recording the new price clears price_change on charges at that price. " +
        WB_SUBS + "Tier 2.",
      inputSchema: {
        subscription_id: z.string(),
        amount: z.number().describe("The price, positive dollars."),
        effective_on: wbDate("First day of this price; required unless transaction_id is given"),
        transaction_id: z.string().optional().describe("The charge that showed the new price."),
        source: wbHandSource,
        notes: z.string().optional(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(recordWbSubscriptionPriceTool, args, token),
  );

  server.registerTool(
    "record_wb_subscription_review",
    {
      title: "Record Subscription Review",
      description:
        "Save one subscription review and move its review_date to next_review_on, together. Call it at the end of a review, after showing Alex the findings and the verdict and getting his yes. " +
        "verdict is keep, downgrade, switch, shop_around or cancel; it records the decision only and changes nothing else on the subscription: to cancel, pause, downgrade or switch, propose upsert_wb_subscription separately. " +
        "next_review_on is required unless the verdict is cancel, and must be after reviewed_on. Count uses only from the usage_clues source or from Alex; leave uses null when they cannot be counted. " +
        "cost_per_use is amount_paid / uses and needs uses above 0. market_check is one short dated line naming its source, only from a search Alex asked for in this review. Returns the review and the subscription's new review_date. " +
        WB_SUBS + "Tier 2.",
      inputSchema: {
        subscription_id: z.string().describe("The subscription reviewed (get_wb_subscriptions, field id)."),
        verdict: z.enum(["keep", "downgrade", "switch", "shop_around", "cancel"]),
        next_review_on: wbDate("When to review it next; required unless verdict is cancel"),
        reviewed_on: wbDate("The day of the review. Default today (Pacific)"),
        period_from: wbDate("First day of the period looked at; pass with period_to"),
        period_to: wbDate("Last day of the period looked at; pass with period_from"),
        uses: z.number().optional().describe("Uses counted in the period, a whole number; 0 means counted and unused. Omit when not countable."),
        amount_paid: z.number().optional().describe("Paid in the period, positive dollars."),
        cost_per_use: z.number().optional().describe("amount_paid divided by uses, positive dollars."),
        market_check: z.string().optional().describe("One dated line with its source, at most 300 characters, no line breaks."),
        notes: z.string().optional(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(recordWbSubscriptionReviewTool, args, token),
  );

  server.registerTool(
    "set_wb_transaction_subscription",
    {
      title: "Link or Unlink Charges",
      description:
        "Link charges to a subscription by hand (subscription_id), or unlink them (unlink: true), e.g. a one-off charge from the same merchant that processing linked to a standing subscription. Source manual: processing never relinks or moves these charges again. An unlinked charge gets no price_change. The subscriptions' last_charged_on and next_expected_on refresh in the same call. " +
        WB_SUBS + "Tier 2.",
      inputSchema: {
        transaction_ids: wbIds("Charges to link or unlink, at most 25."),
        subscription_id: z.string().optional().describe("Link to this subscription (get_wb_subscriptions)."),
        unlink: z.boolean().optional().describe("true to unlink instead; do not pass subscription_id."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(setWbTransactionSubscriptionTool, args, token),
  );

  server.registerTool(
    "get_wb_rule_health",
    {
      title: "Get Rule Health",
      description:
        "Cleanup findings for rules and merchants. Returns { counts_by_finding, acknowledged_hidden, items }, one item per finding (finding, rule_id, rule_name, merchant_id, merchant_name, n, of_n, detail). " +
        "Findings acknowledged as deliberate (acknowledge_wb_rule_health) are left out until their n grows past the acknowledged n; include_acknowledged: true shows them too, with ack_reason. " +
        "never_fires: an active rule quiet for more than both 1.5 times its expected interval and 30 days, counted from its last match (or its creation, if it never matched); the interval is the merchant's subscription interval, else the median gap between its matches, else 365 or 91 days when its notes say annual or quarterly, else 30 days. detail gives the date and the interval (\"expected about every day\" or \"every N days\"). " +
        "too_broad: a merchant with a rule whose charges carry 3 or more distinct payees (normalized: lowercase, cut at the first *, no digits), listed in detail; maybe two merchants share it. " +
        "often_overridden: a rule beaten by hand on at least 2 and at least 25% of its hits (tag swapped, tag removed, kind changed, re-split, or the project it set changed or removed); detail reads like \"tag swapped on 2, removed on 2 (of 5)\". " +
        "duplicate_rules: a merchant with 2 or more active rules. rule_missing: a merchant tagged by hand 3 or more times with no rule. merchant_no_category: spend at a merchant never carries a Category. " +
        WB_RULES + "Read-only: propose fixes, do not apply them unasked. Tier 1.",
      inputSchema: {
        finding: z.enum(["never_fires", "too_broad", "often_overridden", "duplicate_rules", "rule_missing", "merchant_no_category"]).optional(),
        merchant_id: z.string().optional(),
        include_acknowledged: z.boolean().optional().describe("Also return acknowledged findings, with acknowledged, acked_n and ack_reason."),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbRuleHealthTool, args, token),
  );

  server.registerTool(
    "acknowledge_wb_rule_health",
    {
      title: "Acknowledge Rule Health Finding",
      description:
        "Mark a rule-health finding as deliberate, so it stops being proposed (e.g. a charge re-split on purpose every month, or one-off charges at a merchant with a rule). Stores the finding's current n and a short reason; the finding comes back by itself if its n grows past that. " +
        "never_fires and often_overridden are about a rule (pass rule_id); too_broad, duplicate_rules, rule_missing and merchant_no_category are about a merchant (pass merchant_id). unacknowledge: true removes the acknowledgement. " +
        "Only acknowledge what Alex or Elise said is fine. Tier 2.",
      inputSchema: {
        finding: z.enum(["never_fires", "too_broad", "often_overridden", "duplicate_rules", "rule_missing", "merchant_no_category"]),
        rule_id: z.string().optional().describe("For never_fires and often_overridden."),
        merchant_id: z.string().optional().describe("For the merchant-level findings."),
        reason: z.string().optional().describe("Why it is fine, a few words. Required to acknowledge."),
        unacknowledge: z.boolean().optional().describe("true to remove the acknowledgement instead."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(acknowledgeWbRuleHealthTool, args, token),
  );

  const wbBulkItems = z.array(z.record(z.string(), z.unknown()));
  server.registerTool(
    "bulk_create_wb_taxonomy",
    {
      title: "Bulk Create Tags, Merchants and Rules",
      description:
        "Create up to 50 tags, 50 merchants and 50 merchant rules in one call and one transaction, instead of one call each. Items refer to each other by name: a tag's parent, a rule's merchant, a rule's tags as \"Group/Tag\". " +
        "Existing names are reused (an existing merchant gets any new patterns added) and a merchant that already has an active rule keeps it; nothing is duplicated. " +
        "Without confirmed: true this is a dry run: it returns what would be created, reused or refused, and writes nothing. With any item error, confirming writes nothing either. " +
        "After a confirmed run, the new or changed merchants' transactions are reprocessed. " +
        WB_RULES + WB_MANUAL + "Tier 3.",
      inputSchema: {
        tags: wbBulkItems.optional().describe('[{group: "Category", name, parent?: "<tag name>", notes?}]'),
        merchants: wbBulkItems.optional().describe("[{name, match_patterns: [\"case-insensitive substring, 3+ chars\"], default_kind?, notes?}]"),
        rules: wbBulkItems.optional().describe('[{name, merchant: "<merchant name>", set_kind?, tags?: ["Category/Food"], priority?, notes?}]'),
        source: wbHandSource,
        confirmed: z.boolean().optional().describe("true to write, after reviewing the dry run."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(bulkCreateWbTaxonomyTool, args, token),
  );

  // --- Warren Buffet, Phase 3 (docs/technical-spec-warren_buffet_p3-q5k.md §4) ---
  // Any other thread must run gitsync before deploying mcp, or these tools disappear from live (spec A31).
  const WB_PLAN =
    "A planned item is future money in or out: a one-off (with a stage: draft, estimate, quoted, invoiced, paid, cancelled) or recurring (interval_count + interval_unit, no stage). " +
    "Drafts are what-ifs (stage draft, or is_draft on a recurring item); free cash leaves them out unless include_drafts is true. ";
  const WB_FREE =
    "Free cash is the lowest projected spending-cash balance over the horizon minus the safety floor. The projection starts from spending cash minus what is owed on cards and emergency credit (unused credit never counts), then adds planned income and bills on their dates (less what is already confirmed against them), subscriptions, and everyday spending at the burn rate. The reserve account is shown on its own line and never counted. ";
  const wbStage = z.enum(["draft", "estimate", "quoted", "invoiced", "paid", "cancelled"]);

  server.registerTool(
    "get_wb_projects",
    {
      title: "Get Money Projects",
      description: "Projects that group payments (a remodel, a trip). Splits join a project through set_wb_transaction_project or a rule's set_project_id; project-linked spending leaves the burn rate. Tier 1.",
      inputSchema: {
        status: z.enum(["active", "on_hold", "done", "cancelled"]).optional(),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbProjectsTool, args, token),
  );

  server.registerTool(
    "get_wb_planned_items",
    {
      title: "Get Money Planned Items",
      description:
        "Planned items, earliest due first. Each says plainly whether it is a draft (draft: true), whether it repeats (recurring), how much is confirmed against it (confirmed_total) and, for a one-off, what remains. over_matched: true means the confirmed payments add up to more than planned (for a repeating item, on one date): a warning to check for a wrong match, never a block. Drafts are included unless include_drafts is false. " +
        WB_PLAN + WB_SIGN + "Tier 1.",
      inputSchema: {
        project_id: z.string().optional(),
        stage: wbStage.optional(),
        recurring: z.boolean().optional().describe("true for recurring items only, false for one-offs only."),
        due_from: wbDate("Due on or after"),
        due_to: wbDate("Due on or before"),
        include_drafts: z.boolean().optional().describe("Default true."),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbPlannedItemsTool, args, token),
  );

  server.registerTool(
    "get_wb_planned_matches",
    {
      title: "Get Money Planned Matches",
      description:
        "Links between planned items and the payments that settle them, newest first, with the planned item and the payment (date, amount, description). status suggested (default; the app's suggestions, also in get_wb_review_queue as planned_match), confirmed or rejected. " +
        WB_SIGN + "Tier 1.",
      inputSchema: {
        status: z.enum(["suggested", "confirmed", "rejected"]).optional(),
        planned_item_id: z.string().optional(),
        transaction_id: z.string().optional(),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbPlannedMatchesTool, args, token),
  );

  server.registerTool(
    "get_wb_settings",
    {
      title: "Get Money Settings",
      description: "The safety floor (cash always kept back; floor_missing true until Alex sets it at seeding) and the projection horizon in months (default 12). Tier 1.",
      inputSchema: {},
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbSettingsTool, args, token),
  );

  server.registerTool(
    "get_wb_free_cash",
    {
      title: "Get Money Free Cash",
      description:
        "Free cash now: start_balance (spending_cash plus credit_owed), the low point (low_balance, low_on), safety_floor and floor_missing, free_cash, reserve_cash on its own line, the horizon, and the burn rate (median and mean). " +
        WB_FREE +
        "WHAT IF: to answer \"can we afford X on date Y\", pass what_if with up to 10 hypothetical items. This writes nothing: nothing is saved as a planned item. The result adds what_if.without and what_if.with (each: free_cash, low_balance, low_on, first_below_floor_on), difference (with minus without), days_sooner (how many days earlier the balance first drops below the floor with the items; negative is later; when only one side drops below, the other counts as the day after horizon_end and days_sooner_at_least is true, so say \"at least\"; null when neither does), days_sooner_at_least, horizon_end, and per item dates_counted, first_on, last_on and outside_horizon (its date is past the horizon, so it was not counted). " +
        "A past one-off date counts today; a repeating item counts its dates from today. Free cash can already be negative because the reserve is left out on purpose, so compare with and without rather than reading a yes or no. To save one of them afterwards, ask first, then use upsert_wb_planned_item. " +
        WB_SIGN + "Tier 1.",
      inputSchema: {
        include_drafts: z.boolean().optional().describe("Count what-if drafts too. Default false."),
        what_if: z.array(z.object({
          name: z.string().optional(),
          amount: z.number().describe("Signed: money out negative, money in positive. For a repeating item, each time."),
          date: z.string().describe("YYYY-MM-DD: the date, or a repeating item's first date."),
          interval_count: z.number().optional().describe("Repeating: 1 to 120, with interval_unit."),
          interval_unit: z.enum(["week", "month"]).optional(),
          ends_on: z.string().optional().describe("Repeating: YYYY-MM-DD, the last date it can fall on."),
        })).optional().describe("1 to 10 hypothetical items. Writes nothing."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbFreeCashTool, args, token),
  );

  server.registerTool(
    "get_wb_true_cost",
    {
      title: "Get Money Monthly True Cost",
      description:
        "Monthly true cost = the burn rate (median of the last 3 full months of spending, fees and refunds, leaving out project spending, subscription charges and what is confirmed against planned items) + subscriptions as a monthly amount + recurring planned bills as a monthly amount; against expected_income_monthly from recurring planned income. burn_months is the working: each month and what it left out. " +
        WB_SIGN + "Tier 1.",
      inputSchema: {},
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbTrueCostTool, args, token),
  );

  server.registerTool(
    "get_wb_cash_projection",
    {
      title: "Get Money Cash Projection",
      description:
        "The day-by-day spending-cash projection, reduced to what matters: the start, the low point, the end, the burn per day, and only the days where something happens (planned_in, planned_out or subscriptions not zero), earliest first. Never every day. " +
        WB_FREE + WB_SIGN + "Tier 1.",
      inputSchema: {
        include_drafts: z.boolean().optional().describe("Default false."),
        from: wbDate("Event days on or after"),
        to: wbDate("Event days on or before"),
        limit: z.number().optional().describe("Max event days, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbCashProjectionTool, args, token),
  );

  server.registerTool(
    "upsert_wb_project",
    {
      title: "Create or Edit a Money Project",
      description: "Create a project (no id; name required) or edit one (id). A project is optional: a single future cost is just a planned item. Audited. Tier 2.",
      inputSchema: {
        id: z.string().optional(),
        name: z.string().optional(),
        status: z.enum(["active", "on_hold", "done", "cancelled"]).optional(),
        budget: z.number().nullable().optional().describe("Optional total budget, 0 or more."),
        starts_on: wbDate("Start"),
        ends_on: wbDate("End"),
        notes: z.string().nullable().optional(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(upsertWbProjectTool, args, token),
  );

  server.registerTool(
    "upsert_wb_planned_item",
    {
      title: "Create or Edit a Money Planned Item",
      description:
        "Create a planned item (no id; name, amount and due_on required, and a stage for a one-off) or edit one (id; only the fields given change). Afterwards the app suggests matching payments (merchant + amount within amount_tolerance + date within match_window_days); they appear in get_wb_review_queue as planned_match. Give each item a merchant_id where you can: an item with no merchant is never suggested. " +
        "A NEW repeating item with a merchant is backdated: its first date moves back to the earliest matching payment in the burn-rate months (the last 3 full months, up to today), so payments the burn rate already counts get matched, not counted twice. The result says backdated_from (the date you gave) when that happened; tell Alex. Pass backdate: false to keep the date given. " +
        WB_PLAN + WB_SIGN + "Audited. Tier 2.",
      inputSchema: {
        id: z.string().optional(),
        name: z.string().optional(),
        amount: z.number().optional().describe("Signed: money out negative, money in positive. For a recurring item, each occurrence."),
        due_on: wbDate("A one-off's date, or a recurring item's first date"),
        interval_count: z.number().nullable().optional().describe("Recurring: 1 to 120 (with interval_unit). Null for a one-off."),
        interval_unit: z.enum(["week", "month"]).nullable().optional(),
        ends_on: wbDate("Recurring: the last date it can fall on"),
        stage: wbStage.nullable().optional().describe("One-off only; null for a recurring item."),
        is_draft: z.boolean().optional().describe("Recurring what-if. A one-off draft uses stage draft."),
        project_id: z.string().nullable().optional(),
        merchant_id: z.string().nullable().optional().describe("Used to suggest matching payments."),
        counterparty: z.string().nullable().optional(),
        tax_year: z.number().nullable().optional(),
        amount_tolerance: z.number().optional().describe("Dollars either side of amount a payment may differ by. Default 0."),
        match_window_days: z.number().optional().describe("Days either side of a due date a payment may fall. Default 10."),
        notes: z.string().nullable().optional(),
        backdate: z.boolean().optional().describe("New repeating items only. Default true; false keeps due_on as given."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(upsertWbPlannedItemTool, args, token),
  );

  server.registerTool(
    "create_wb_planned_match",
    {
      title: "Match a Payment to a Money Planned Item",
      description:
        "Match a posted payment to a planned item by hand, confirmed at once (for a part-payment, pass a lower amount). Without confirmed: true this returns a proposal: the planned item's name and due date (with occurrence_on for a recurring item), the payment's date, description and amount, the amount that would be applied, and whether the item would become paid. It refuses what the write would refuse. " +
        "A one-off fully covered by confirmed matches becomes paid automatically, and nothing sets it back. Pass transaction_id for a single-part payment, or split_id for one part of a split payment. " +
        WB_SIGN + "Tier 3.",
      inputSchema: {
        planned_item_id: z.string(),
        transaction_id: z.string().optional(),
        split_id: z.string().optional(),
        occurrence_on: wbDate("Recurring items: the due date this payment settles"),
        amount: z.number().optional().describe("How much of the payment is for this item, as a positive number. Default: the smaller of what is left of the payment and of the item."),
        source: wbHandSource,
        confirmed: z.boolean().optional().describe("true to match, after reviewing the proposal."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createWbPlannedMatchTool, args, token),
  );

  server.registerTool(
    "update_wb_planned_match",
    {
      title: "Confirm or Turn Down a Money Match Suggestion",
      description:
        "Answer one of the app's suggestions (get_wb_review_queue reason planned_match, or get_wb_planned_matches): confirm it, optionally for a lower amount (a positive number) when only part of the payment is for the planned item, or reject it, and it is never suggested again. Confirming the last part of a one-off makes it paid. Only suggestions can be answered. Audited. Tier 2.",
      inputSchema: {
        match_id: z.string(),
        action: z.enum(["confirm", "reject"]),
        amount: z.number().optional().describe("confirm only: the lower amount for the planned item."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateWbPlannedMatchTool, args, token),
  );

  server.registerTool(
    "set_wb_transaction_project",
    {
      title: "Put Money Transactions on a Project",
      description:
        "Put up to 25 transactions on a project, or take them off one (project_id null; that sticks, and no rule puts it back). Only transactions with a single part change; split ones are listed in skipped_multi_split (use split_wb_transaction for those). A project set by hand or by Claude is never changed by rules. Audited. Tier 2.",
      inputSchema: {
        transaction_ids: wbIds("1 to 25 transaction ids."),
        project_id: z.string().nullable().describe("A project id, or null to take them off their project."),
        source: wbHandSource,
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(setWbTransactionProjectTool, args, token),
  );

  server.registerTool(
    "update_wb_settings",
    {
      title: "Change Money Settings",
      description:
        "Change the safety floor (cash always kept back; null clears it), the horizon in months (1 to 24) or the settings notes. Without confirmed: true this returns a proposal showing the current values against the proposed ones, and writes nothing. Alex sets the floor himself at seeding: never choose a floor for him. Tier 3.",
      inputSchema: {
        safety_floor: z.number().nullable().optional(),
        horizon_months: z.number().optional(),
        notes: z.string().nullable().optional(),
        confirmed: z.boolean().optional().describe("true to save, after reviewing the proposal."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateWbSettingsTool, args, token),
  );

  // --- Warren Buffet, Phase 3 Step 8b: planning in claude.ai (spec A42, A43) ---
  server.registerTool(
    "get_wb_project_summary",
    {
      title: "Get Money Project Totals",
      description:
        "Use this for \"how is the project doing\". One row per project: spent (posted money out on its payments, negative), received (posted money in, such as an insurer's payment, positive), net (spent + received), budget and budget_left (budget + spent: the budget is measured against spent, not net), what is still to come on its planned items less what is confirmed (planned_out_due, planned_in_due; drafts apart in draft_out_due, draft_in_due), item_count (cancelled left out), draft_count, payment_count, last_payment_on, and planning (true when every item is a draft and nothing is paid yet). Pending charges are left out. " +
        WB_SIGN + "Tier 1.",
      inputSchema: {
        project_id: z.string().optional(),
        status: z.enum(["active", "on_hold", "done", "cancelled"]).optional(),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbProjectSummaryTool, args, token),
  );

  server.registerTool(
    "get_wb_missed_dates",
    {
      title: "Get Money Missed Dates",
      description:
        "Due dates already past that no confirmed payment covers: every past date of a repeating item (occurrence_on set) and overdue one-offs (occurrence_on null; drafts, paid and cancelled left out). Each row: the item, due_on, amount, confirmed_total and remaining (part-paid dates show what is left), days_late, within_window (true while the payment may still post and be suggested; usually just wait), and has_suggestion (a suggestion is waiting: answer it with update_wb_planned_match). " +
        "The free-cash projection does not count a missed repeating date, so work through them: match the payment (create_wb_planned_match), or, when the date was never going to be paid here (for example before the bank sync started), mark it with mark_wb_missed_dates_not_needed after asking Alex. Dates marked Not needed are left out. " +
        WB_SIGN + "Tier 1.",
      inputSchema: {
        project_id: z.string().optional(),
        planned_item_id: z.string().optional(),
        include_within_window: z.boolean().optional().describe("Default true. false lists only dates past their match window."),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbMissedDatesTool, args, token),
  );

  server.registerTool(
    "mark_wb_missed_dates_not_needed",
    {
      title: "Mark Money Missed Dates Not Needed",
      description:
        "Mark up to 25 missed dates (from get_wb_missed_dates) as Not needed, so they stop being listed: for a payment made before the bank sync started, or a date that was never going to be paid. A repeating item needs occurrence_on (the missed date); a one-off takes none. Only a date that is missed now can be marked, and nothing is written if any entry is refused. undo: true takes the marks off the given dates. Ask Alex before marking. Audited. Tier 2.",
      inputSchema: {
        dates: z.array(z.object({
          planned_item_id: z.string(),
          occurrence_on: z.string().optional().describe("YYYY-MM-DD; repeating items only."),
          reason: z.string().optional(),
        })).describe("1 to 25 missed dates."),
        undo: z.boolean().optional().describe("true to take the Not needed mark off these dates."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(markWbMissedDatesNotNeededTool, args, token),
  );

  server.registerTool(
    "unconfirm_wb_planned_match",
    {
      title: "Remove a Confirmed Money Match",
      description:
        "Remove a confirmed match (get_wb_planned_matches with status confirmed) that was wrong. It becomes rejected, so the same payment is never suggested for that item again. It never changes the planned item's stage by itself. When paid_not_covered is true, a one-off is still at stage paid but no longer fully covered: ask Alex whether to set it back to invoiced, and only then use upsert_wb_planned_item. Only confirmed matches can be removed; a suggestion is turned down with update_wb_planned_match. " +
        WB_SIGN + "Audited. Tier 2.",
      inputSchema: {
        match_id: z.string(),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(unconfirmWbPlannedMatchTool, args, token),
  );

  server.registerTool(
    "get_wb_action_items",
    {
      title: "Get Money Action Items",
      description:
        "The money to-do list, one object: use it for \"what needs my attention?\". Every row has type, severity (red, amber, info), title, todo (what to do about it), amount, on (its date), and a link: link_kind (planned_item, subscription, account, transaction, review_reason, intention, inbox_item, merchant) with link_id. Sections:\n" +
        "- flags: card interest, late fees and finance charges in the last 90 days, and a card bill past due and unpaid (only here, never in card_bills). Each carries note (the charge's note). A refund of the same amount on that card afterwards (kind refund, not a paired transfer or a card payment; one refund per fee) turns a flag info, with refund (amount, on, link_kind, link_id), but does not clear it; a flag clears only when the charge is reviewed and has a note (mark_wb_reviewed with note). Otherwise red.\n" +
        "- reconcile: counts of what waits in Review, by reason (count; link_id is the reason).\n" +
        "- overdue: planned dates past their match window that no payment covers, and subscription charges more than 7 days late.\n" +
        "- coming_up: planned items (less what is already paid) and subscription charges in the next `days`. Rows with late true are past due but not yet overdue, and come first; big true marks money out over big_amount.\n" +
        "- big_bites: payments out over big_amount in the next big_days; what_if true marks a draft, which free cash leaves out.\n" +
        "- card_bills: from each card's statement_close_day, payment_due_day and autopay: the statement balance less card payments since (refunds are not payments), due on the next due day. card_days_missing means the days are not set yet (update_wb_account). Card bills are never planned items: free cash already counts card balances.\n" +
        "- needs_attention: bank sync problems, stale or missing balances, subscriptions to review or confirm, accounts with no role, rule health.\n" +
        "- money_intentions and money_inbox: open intentions and unprocessed inbox items in the Money context.\n" +
        "- below_floor: an object, not rows. Only the next window_days (30) days count. shortfall_30d is the amount to move from the reserve (reserve_balance), and the only one: the floor less the lowest projected balance in those days (low_30d_balance on low_30d_on). first_below_on is the first day under the floor, the day to move it by; null means nothing to move. causes are the payments out up to the low day, with the burn as one row. path is the way there: the starting balance, then every dated payment, deposit and subscription charge, and the burn rate one row a week, each with balance (that day's projected closing; the app shows it on the day's last row) and below (under the floor). floor_missing true means no floor is set.\n" +
        "- cash_flow: money in less money out. last_30_actual (settled, own transfers left out), next_30_projected (the projection's change), typical_month (expected income less true cost), and runway_months (the reserve over a monthly shortfall; null when there is none).\n" +
        "Lead with red rows and below_floor. This reads only: never mark, match or change anything from it without asking Alex. " +
        WB_SIGN + "Tier 1.",
      inputSchema: {
        days: z.number().optional().describe("Days ahead for coming_up, 1 to 90. Default 14."),
        big_amount: z.number().optional().describe("Dollars; payments out larger than this are big_bites. Default 1000."),
        big_days: z.number().optional().describe("Days ahead for big_bites, 1 to 366. Default 60."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getWbActionItemsTool, args, token),
  );

  // --- Drive Mix (docs/technical-spec-drive_mix-v7r.md §5) ---
  const DM_SLICES =
    "Slices: country_rap (genre country or rap, any decade), 1980s-and-earlier (decade 1980 or before, 1950s included), 1990s-2000s, 2010s-2020s. Every tagged song is in exactly one. ";
  const dmGenre = z.enum(["pop", "rock", "alternative", "country", "rap", "rnb", "dance", "other"]);
  const dmStatus = z.enum(["pending", "active", "retired"]);
  const dmSource = z.enum(["playlist_seed", "artist_top", "history_sweep", "manual"]);
  const dmPickParams = {
    count: z.number().optional().describe("Songs in the playlist, 1 to 200. Default 50 (about 3 hours); about 170 for 10 hours."),
    artist_cap: z.number().optional().describe("Max songs per artist_key in one playlist. Default ceil(count / 25): 2 at 50, 7 at 170."),
    quotas: z.record(z.string(), z.number()).optional().describe(
      'Share per slice, scaled to count (largest remainder); counts that already sum to count are used as given. Default shape {"country_rap":6,"1980s-and-earlier":10,"2010s-2020s":12,"1990s-2000s":22}.'),
    cooldown_days: z.number().optional().describe(
      "Prefer no NEW songs from an artist with any pool song heard in this many days before the date; they are used only as a last resort to reach count (cooling: true). Carried-over songs are exempt. Default 2; 0 turns it off."),
    new_share: z.number().optional().describe(
      "Most of the list that may be NEW songs (not familiar), 0 to 1. Default 0.25: 12 of 50, split across slices like the quotas."),
    familiar_days: z.number().optional().describe(
      "A song is FAMILIAR when its canonical group was heard on at least this many distinct days, or Alex thumbed it up. Default 5."),
    familiar_gap_days: z.number().optional().describe(
      "A familiar song heard fewer than this many days before the date is skipped and its slot goes to a new song in the same slice (new_over_cap). Default 7; 0 turns it off."),
    familiar_slices_exempt: z.array(z.enum(["country_rap", "1980s-and-earlier", "2010s-2020s", "1990s-2000s"])).optional().describe(
      'Slices whose songs all count as familiar, so the new-song cap is split over the other slices. Default ["1980s-and-earlier"]; [] for none.'),
    familiar_breaks_cooldown: z.boolean().optional().describe(
      "true (default): before a slot goes to a new song, a familiar song by a cooling artist may take it (cooling: true). The artist cap is never broken."),
  };
  const DM_PICK_RULES =
    "Thumbs-down songs are never picked. Carry-over first: songs from the most recent serving that are still eligible and have not been heard since go back in (carried: true), counting toward their slice, shares and the artist cap but never dropped by them, and never more than count. " +
    "Then each slice is topped up to its quota in last-heard order (never-heard first): familiar songs to the slice's familiar share (1980s-and-earlier songs all count as familiar by default), new songs to its new share, each side backfilling the other. Then fill. Cooling artists are skipped, except that a familiar song by a cooling artist is preferred to a new song; only if still short are other cooling-artist songs used. The artist cap applies throughout. " +
    "The order spreads every slice, and its new songs, evenly through the list, with no adjacent same artist. ";

  server.registerTool(
    "get_drive_mix_songs",
    {
      title: "Get Drive Mix Songs",
      description:
        "List songs in the Drive Mix pool (the daily car playlist's song pool), sorted by artist_key then title. Filter by status, artist (matched against artist_key, case-insensitive exact), source, or untagged: true (decade or genre missing). " +
        "Also returns pool-wide counts by status and thumbs and, for active tagged songs not thumbed down, by slice — use them to check a slice can fill its quota. " + DM_SLICES + "Tier 1.",
      inputSchema: {
        status: dmStatus.optional().describe("Only this status. pending = not yet tagged and reviewed; only active songs are picked."),
        artist: z.string().optional().describe("Only this artist_key, e.g. 'bryan adams'."),
        source: dmSource.optional().describe("Only songs that entered the pool this way."),
        untagged: z.boolean().optional().describe("true = only songs missing decade or genre."),
        thumbs: z.enum(["up", "down"]).optional().describe("Only songs with this latest thumb."),
        ...readOptions(),
        limit: z.number().optional().describe("Max rows, default 20, cap 50."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getDriveMixSongsTool, args, token),
  );

  server.registerTool(
    "create_drive_mix_songs",
    {
      title: "Add Drive Mix Songs",
      description:
        "Add up to 50 songs to the Drive Mix pool in one call. A song with both decade and genre arrives active (pickable); otherwise pending, to be tagged with update_drive_mix_songs. " +
        "Songs already in the pool (same video_id) or repeated in the call are skipped and listed in `skipped`. artist_key defaults to the first name of a collaboration, lower-cased; pass it only when that default is wrong. Returns `added` and `skipped`. Tier 1.",
      inputSchema: {
        songs: z.array(z.object({
          video_id: z.string().describe("YouTube video id, 11 characters."),
          title: z.string(),
          artist: z.string().describe("Billing as YouTube gives it."),
          artist_key: z.string().optional(),
          decade: z.number().optional().describe("1950, 1960 ... 2020."),
          genre: dmGenre.optional(),
        })).describe("1 to 50 songs."),
        source: dmSource.optional().describe("How these songs entered the pool. Default 'manual'."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createDriveMixSongsTool, args, token),
  );

  server.registerTool(
    "update_drive_mix_songs",
    {
      title: "Update Drive Mix Songs",
      description:
        "Apply one change to up to 50 pool songs by id (from get_drive_mix_songs): set decade, genre or artist_key, or change status. Activating needs decade and genre on every song, from this call or already set. " +
        "retired_reason only with status 'retired'; moving a song out of retired clears its reason. Unknown ids refuse the whole call. Audited and reversible. Tier 2.",
      inputSchema: {
        ids: z.array(z.string()).describe("Pool song ids, 1 to 50."),
        decade: z.number().optional().describe("1950, 1960 ... 2020."),
        genre: dmGenre.optional(),
        artist_key: z.string().optional().describe("Normalised primary artist for the per-artist cap."),
        status: dmStatus.optional(),
        retired_reason: z.string().optional().describe("Why, when retiring."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateDriveMixSongsTool, args, token),
  );

  server.registerTool(
    "update_drive_mix_artist",
    {
      title: "Retire or Reactivate a Drive Mix Artist",
      description:
        "Retire, or reactivate, every pool song for one artist_key. Without confirmed: true this returns a proposal listing the songs it would change; show Alex that list and call again with confirmed: true only after he agrees. " +
        "Reactivating sends tagged songs to active and untagged ones to pending. Tier 3.",
      inputSchema: {
        artist_key: z.string().describe("The artist_key, e.g. 'bryan adams' (case-insensitive)."),
        action: z.enum(["retire", "reactivate"]),
        retired_reason: z.string().optional().describe("Required for retire."),
        confirmed: z.boolean().optional().describe("true to apply, after Alex approves the proposal."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateDriveMixArtistTool, args, token),
  );

  server.registerTool(
    "get_drive_mix_pick",
    {
      title: "Dry-run the Drive Mix Pick",
      description:
        "Run the Drive Mix picker for a date and return the playlist it would serve, in order, with video_ids ready for replace_dj_playlist. Writes nothing. The same date gives the same list while no new plays or servings land. " +
        DM_PICK_RULES + DM_SLICES +
        "Each song carries distinct_days (days heard), familiar, new_over_cap and song_slice (its natural slice, even when slice is fill). " +
        "new_over_cap marks every new song past its slice's new share, carried songs included. " +
        "Reports quotas_used, artist_cap_used, new_cap, new_songs, new_over_cap, cooling_breaks (familiar songs by cooling artists), carried_over, cooling_used (all songs by cooling artists), short_by and slice_shortfalls. Dates are UTC days; pass date explicitly in the daily task. Tier 1.",
      inputSchema: {
        date: z.string().optional().describe("YYYY-MM-DD. Default today (UTC)."),
        ...dmPickParams,
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getDriveMixPickTool, args, token),
  );

  server.registerTool(
    "get_drive_mix_simulation",
    {
      title: "Simulate Drive Mix",
      description:
        "Run the Drive Mix picker for consecutive days without writing anything, through the same logic as a real pick: the first heard_per_day songs of each day count as heard that day (default all), for recency and the artist cooldown, and the rest carry over to the next day. Use it to tune artist_cap, cooldown_days and quotas. " +
        "LIMIT: days x count must be at most 6,000 song-days (e.g. 60 days at 100 songs, 30 days at 200), because the database stops a call at 8 seconds; a larger request is refused before it runs. " +
        "Heard songs also gain a play day, so new songs become familiar during a run. " +
        "Returns quotas_used, artist_cap_used, new_songs (share per day: avg, avg from day 2, min, max, over_cap_total, and each day), cooling_breaks, slices (per natural slice: avg_position against ideal_avg_position, familiar_served, new_served, familiar_min_repeat_gap), repeat_gap (days between serves of a song), heard_gap (days between hearings), carried_per_day_avg, cooling_fills (total and per day), expected_gap_days (pool / count), shortfalls, per-song served/heard counts, and per-artist served and days_appeared (most days first), cut to limit. Tier 1.",
      inputSchema: {
        start: z.string().optional().describe("First day, YYYY-MM-DD. Default today (UTC)."),
        days: z.number().optional().describe("Days to simulate, default 60, max 120."),
        heard_per_day: z.number().optional().describe("How many of each day's songs count as heard. Default all."),
        limit: z.number().optional().describe("Max rows in the songs and artists lists, default 20, cap 50."),
        ...dmPickParams,
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(getDriveMixSimulationTool, args, token),
  );

  server.registerTool(
    "create_drive_mix_serving",
    {
      title: "Record a Drive Mix Serving",
      description:
        "Record what the Drive Mix playlist carried on a date: pass the video_ids exactly as sent to YouTube, in playlist order, and only AFTER the playlist write succeeded. Recorded as given — it does not re-run the picker. " +
        "Every video_id must be an active pool song. A date that already has a serving is refused; there is no replace. Tier 2.",
      inputSchema: {
        date: z.string().optional().describe("YYYY-MM-DD, the date the playlist was picked for. Default today (UTC)."),
        video_ids: z.array(z.string()).describe("The video_ids sent to YouTube, in order, 1 to 200."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createDriveMixServingTool, args, token),
  );

  server.registerTool(
    "create_drive_mix_sweep",
    {
      title: "Sweep History into Drive Mix",
      description:
        "Add to the Drive Mix pool, as pending, every song played on at least two different days that is not already pooled (matched by canonical track group), is not by an artist with an active jazz tag, and is not credited to 'Release'. " +
        "Returns how many were added and the first `limit` of them; tag each with update_drive_mix_songs, or retire it. Tier 1.",
      inputSchema: {
        limit: z.number().optional().describe("Max added songs listed, default 20, cap 50. The count is always complete."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(createDriveMixSweepTool, args, token),
  );

  server.registerTool(
    "update_drive_mix_thumbs",
    {
      title: "Record Drive Mix Thumbs",
      description:
        "Record Alex's thumbs on Drive Mix pool songs, by video_id. The latest thumb wins: one older than the song's recorded thumbs_at is skipped, so replaying old feedback cannot undo a newer thumb. " +
        "down = never picked again, whatever the status, until a later up. up = always counts as familiar; on a song retired as 'cut by Alex' or 'cut by Alex (not known)' it also reactivates it (pending if untagged). It never revives songs retired for any other reason (jazz, ambient or sleep, holiday or soundtrack, classical, kids or novelty). clear = no thumb. " +
        "Returns updated, revived and skipped (not in the pool, or older than the recorded thumb). Audited and reversible. Tier 2.",
      inputSchema: {
        thumbs: z.array(z.object({
          video_id: z.string().describe("YouTube video id, 11 characters."),
          thumbs: z.enum(["up", "down", "clear"]),
          at: z.string().optional().describe("When the thumb was given or seen, ISO timestamp. Default now."),
        })).describe("1 to 200 thumbs. Several for one video_id: the latest `at` wins."),
      },
    },
    async (args: Record<string, unknown>) => runToolForMcp(updateDriveMixThumbsTool, args, token),
  );

  return server;
}

// --- MCP endpoint with auth ---
app.all("/", async (c) => {
  const authHeader = c.req.header("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    c.header(
      "WWW-Authenticate",
      `Bearer resource_metadata="${supabaseUrl}/functions/v1/mcp/.well-known/oauth-protected-resource"`
    );
    return c.text("Unauthorized", 401);
  }

  const token = authHeader.slice(7);
  const server = createMcpServer(token);
  const transport = new StreamableHTTPTransport();
  await server.connect(transport);
  return transport.handleRequest(c);
});

// ---------------------------------------------------------------------------
// Bulk Takeout import — an HTTP endpoint, deliberately NOT an MCP tool
// ---------------------------------------------------------------------------
//
// ~15,000 rows cannot pass through a model's context: pasting them costs a
// batch's worth of tokens each way, and it makes the model the transport, which
// can corrupt a title into an insert-only match_key. This endpoint takes the
// batch as a request body straight off disk, so the data never enters a model
// at all.
//
// ⚠️ IT CALLS THE SAME HANDLERS, NEVER REIMPLEMENTS THEM. That is the whole
// reason a direct PostgREST write was rejected: match_key and canonical
// grouping must have ONE implementation across every import path (spec §4.1).
// A second write path that re-derived anything would be that mistake wearing a
// different hat.
//
//   POST /mcp/import-takeout?mode=dry_run   -> predicts, writes nothing
//   POST /mcp/import-takeout?mode=confirm   -> writes, via record_dj_plays
//
// Per-batch dry-run-then-confirm is deliberate. A single call that imported all
// 15,185 rows would solve transport by removing the review gate that made
// transport tolerable — 31 confirmations is a keypress each, not a
// transcription risk each.
app.post("/import-takeout", async (c) => {
  const auth = c.req.header("authorization");
  if (!auth?.startsWith("Bearer ")) return c.json({ error: "Missing bearer token" }, 401);

  const mode = c.req.query("mode") ?? "dry_run";
  if (mode !== "dry_run" && mode !== "confirm") {
    return c.json({ error: "mode must be 'dry_run' or 'confirm'" }, 400);
  }

  let body: Record<string, unknown>;
  try {
    body = await c.req.json();
  } catch (e) {
    return c.json({ error: `body must be JSON: ${(e as Error).message}` }, 400);
  }
  if (!Array.isArray(body?.plays)) {
    return c.json({ error: "body must be { source, plays: [...] }" }, 400);
  }

  try {
    // Confirm goes through record_dj_plays itself — the same tool, the same
    // validation, the same tier gate, the same envelope.
    const tool = mode === "confirm" ? recordDjPlaysTool : dryRunDjPlaysTool;
    const result = await tool(body, c.req.raw);
    return c.json({ mode, ...(result.data as Record<string, unknown>) });
  } catch (e) {
    // Verbatim. A partial-batch failure carries its own committed-row counts
    // and must not be reworded on the way out.
    return c.json({ mode, error: (e as Error).message }, 500);
  }
});

// ---------------------------------------------------------------------------
// Bulk playlist import — an HTTP endpoint, deliberately NOT an MCP tool
// ---------------------------------------------------------------------------
//
// Phase 6b recorded 41 playlist rows and no membership. Filling ~1,500 tracks
// across 34 playlists by hand means round-tripping every title, artist and
// set_video_id through a conversation — roughly a quarter of a million tokens,
// and it makes the model the transport, which is how a video_id gets corrupted
// into a row that insert-only tables cannot take back.
//
// Same shape as /import-takeout, for the same reasons, and it CALLS THE SAME
// TOOLS rather than reimplementing them.
//
//   POST /mcp/import-playlist?mode=dry_run   -> predicts, writes nothing
//   POST /mcp/import-playlist?mode=confirm   -> writes, via record_dj_playlist
//
// ONE PLAYLIST PER CALL, dry-run then confirm. A single call that imported all
// 34 would solve transport by deleting the review gate that made transport
// tolerable.
//
// ⚠️ THE CALLER MUST SEND library_count — the count YouTube reports for the
// playlist — alongside the tracks it actually read. The 200-track cap is
// silent: get_dj_playlists mode=contents has no offset and no cursor, so a
// 223-track playlist returns 200 rows and looks exactly like a complete read.
// Comparing the two is the only way to catch it, and a mismatch is a STOP, not
// a warning. Recording 200 of 223 would produce a body that is wrong in a way
// nothing downstream could detect.
// The import targets: what Supabase has recorded, so the script never has to
// guess a playlist's `kind` from its YouTube title.
//
// ⚠️ THIS EXISTS SO THE SCRIPT NEEDS EXACTLY ONE CREDENTIAL. The obvious
// alternative — reading dj_playlists over PostgREST from the script — needs an
// `apikey` header as well as the bearer token, which is a second secret to
// fetch and paste for no gain. /import-takeout established the pattern: one
// pasted user JWT, nothing else. It calls the existing tool rather than
// querying, so RLS and the envelope are unchanged.
app.get("/import-playlist/targets", async (c) => {
  const auth = c.req.header("authorization");
  if (!auth?.startsWith("Bearer ")) return c.json({ error: "Missing bearer token" }, 401);
  try {
    const result = await getDjManagedPlaylistsTool({ mode: "list", limit: 50 }, c.req.raw);
    return c.json(result.data as Record<string, unknown>);
  } catch (e) {
    return c.json({ error: (e as Error).message }, 500);
  }
});

app.post("/import-playlist", async (c) => {
  const auth = c.req.header("authorization");
  if (!auth?.startsWith("Bearer ")) return c.json({ error: "Missing bearer token" }, 401);

  const mode = c.req.query("mode") ?? "dry_run";
  if (mode !== "dry_run" && mode !== "confirm") {
    return c.json({ error: "mode must be 'dry_run' or 'confirm'" }, 400);
  }

  let body: Record<string, unknown>;
  try {
    body = await c.req.json();
  } catch (e) {
    return c.json({ error: `body must be JSON: ${(e as Error).message}` }, 400);
  }
  if (!body?.yt_playlist_id || !Array.isArray(body?.tracks)) {
    return c.json(
      { error: "body must be { yt_playlist_id, name, kind, library_count, tracks: [...] }" },
      400,
    );
  }

  // --- The truncation guard, before anything else.
  const libraryCount = body.library_count;
  if (typeof libraryCount !== "number") {
    return c.json({
      error:
        "`library_count` is required — the track count YouTube reports for this " +
        "playlist. Without it a truncated read cannot be distinguished from a " +
        "complete one, because get_dj_playlists mode=contents caps at 200 with no " +
        "cursor and reports no error when it clips.",
    }, 400);
  }
  // ⚠️ THE CEILING COMES FROM THE CALLER, NOT FROM A CONSTANT HERE. A constant
  // made this guard measure one path and report on another: it held 200 while
  // the bulk path fetched 400, so every read over 200 read as clipped.
  // Requiring the caller to state the ceiling it used makes the assumption
  // explicit and impossible to get silently wrong — the same argument as
  // library_count. Defaulting it would recreate the bug quietly.
  const readCap = body.read_cap;
  if (typeof readCap !== "number") {
    return c.json({
      error:
        "`read_cap` is required — the track ceiling this caller read with. " +
        "Without it a clipped read cannot be told from a complete one, and a " +
        "guard holding its own copy of the number disagrees with the reader the " +
        "moment either changes.",
    }, 400);
  }

  const readCount = (body.tracks as unknown[]).length;
  const verdict = classifyRead(libraryCount, readCount, readCap);

  if (verdict.kind === "clipped_by_cap" || verdict.kind === "over_read") {
    return c.json({
      mode,
      stop: true,
      reason: verdict.kind,
      yt_playlist_id: body.yt_playlist_id,
      library_count: libraryCount,
      read_count: readCount,
      read_cap: readCap,
      error: verdict.message,
    }, 409);
  }
  if (verdict.kind === "shortfall") {
    // Recorded, not refused — but never silently.
    body.__shortfall_note = verdict.note;
  }


  try {
    // ⚠️ THE BULK VARIANT, NOT THE MCP ONE. Same handler, higher track ceiling —
    // the MCP tool's 300 exists to bound a payload a model composed, and nothing
    // here came through a conversation. Using recordDjPlaylistTool would refuse
    // Elise's fun list at 379 with a message about a cap that is not this path's.
    const tool = mode === "confirm" ? recordDjPlaylistBulkTool : dryRunDjPlaylistTool;
    const result = await tool(body, c.req.raw);
    return c.json({
      mode,
      library_count: libraryCount,
      read_count: readCount,
      read_cap: readCap,
      // ⚠️ ECHOED SO THE CALLER CAN VERIFY WHICH TOOL RAN. "Both tools produce
      // identical output from identical input" proves they do not drift; it does
      // NOT prove this endpoint picks the right one, and nothing exercised that.
      tool_used: mode === "confirm" ? "record_dj_playlist_bulk" : "dry_run_dj_playlist",
      ...(body.__shortfall_note ? { shortfall_note: body.__shortfall_note } : {}),
      ...(result.data as Record<string, unknown>),
    });
  } catch (e) {
    // Verbatim — a partial failure carries its own counts and must not be
    // reworded on the way out.
    return c.json({ mode, yt_playlist_id: body.yt_playlist_id, error: (e as Error).message }, 500);
  }
});

// Serve
Deno.serve(app.fetch);
