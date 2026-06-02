import { createHash } from "node:crypto";
import { fail, SuperlativesError } from "./errors.js";

export type ModerationInput =
  | {
      kind: "text";
      value: string;
      context: "pseudo" | "free_text";
    }
  | {
      kind: "image";
      imageUrl: string;
      context: "free_image";
      caption?: string;
    };

export type ModerationDecision =
  | {
      status: "allowed";
      categories: string[];
      provider: string;
    }
  | {
      status: "rejected";
      categories: string[];
      provider: string;
      reason: string;
    }
  | {
      status: "review";
      categories: string[];
      provider: string;
      reason: string;
    };

export interface ModerationProvider {
  moderate(input: ModerationInput): Promise<ModerationDecision>;
}

export type RejectedContentRecord = {
  contentHash: string;
  context: ModerationInput["context"];
  reason: string;
  categories: string[];
  createdAt: Date;
};

export type ReportInput = {
  roomToken: string;
  reporterAlias: string;
  reportedAlias?: string;
  reason: string;
  details?: string;
};

export type ReportView = {
  reportToken: string;
  roomToken: string;
  reporterAlias: string;
  reportedAlias?: string;
  reason: string;
  status: "open" | "reviewed" | "dismissed";
  createdAt: Date;
};

export type BlockedRoomView = {
  roomToken: string;
  reason: string;
  blockedAt: Date;
};

export type AdminAuditLog = {
  action: "report_reviewed" | "report_dismissed" | "room_blocked" | "room_unblocked";
  adminAlias: string;
  targetToken: string;
  createdAt: Date;
};

export type SafetyBackofficeView = {
  reports: ReportView[];
  rejectedContent: RejectedContentRecord[];
  blockedRooms: BlockedRoomView[];
  auditLogs: AdminAuditLog[];
  humanReviewNotes: string[];
};

export class LocalHeuristicModerationProvider implements ModerationProvider {
  async moderate(input: ModerationInput): Promise<ModerationDecision> {
    const text = input.kind === "image" ? input.caption ?? "" : input.value;
    const normalized = text.toLocaleLowerCase("fr-FR");
    const hardBlockPatterns = [/suicide/, /menace de mort/, /nazi/, /terrorisme/];
    const reviewPatterns = [/nul/, /idiot/, /con/];

    if (hardBlockPatterns.some((pattern) => pattern.test(normalized))) {
      return {
        status: "rejected",
        categories: ["local_policy"],
        provider: "local_heuristic",
        reason: "Contenu potentiellement dangereux ou haineux."
      };
    }

    if (reviewPatterns.some((pattern) => pattern.test(normalized))) {
      return {
        status: "review",
        categories: ["possible_harassment"],
        provider: "local_heuristic",
        reason: "Faux positif possible: revue humaine conseillee."
      };
    }

    return {
      status: "allowed",
      categories: [],
      provider: "local_heuristic"
    };
  }
}

export class OpenAIModerationProvider implements ModerationProvider {
  private readonly apiKey: string;
  private readonly fetchFn: typeof fetch;

  constructor(apiKey: string, fetchFn: typeof fetch = fetch) {
    this.apiKey = apiKey;
    this.fetchFn = fetchFn;
  }

  async moderate(input: ModerationInput): Promise<ModerationDecision> {
    const response = await this.fetchFn("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "omni-moderation-latest",
        input: toOpenAIModerationInput(input)
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI moderation request failed with ${response.status}.`);
    }

    const payload = (await response.json()) as OpenAIModerationResponse;
    const result = payload.results[0];
    if (result === undefined) {
      throw new Error("OpenAI moderation response did not include a result.");
    }

    const categories = Object.entries(result.categories)
      .filter(([, flagged]) => flagged)
      .map(([category]) => category);

    if (result.flagged) {
      return {
        status: "rejected",
        categories,
        provider: payload.model,
        reason: "OpenAI Moderation a signale ce contenu."
      };
    }

    return {
      status: "allowed",
      categories,
      provider: payload.model
    };
  }
}

type OpenAIModerationResponse = {
  model: string;
  results: Array<{
    flagged: boolean;
    categories: Record<string, boolean>;
  }>;
};

const toOpenAIModerationInput = (input: ModerationInput): string | Array<Record<string, unknown>> => {
  if (input.kind === "text") {
    return input.value;
  }

  const content: Array<Record<string, unknown>> = [
    {
      type: "image_url",
      image_url: {
        url: input.imageUrl
      }
    }
  ];

  if (input.caption !== undefined && input.caption.trim().length > 0) {
    content.unshift({
      type: "text",
      text: input.caption
    });
  }

  return content;
};

export class SafetyStore {
  private readonly reports = new Map<string, ReportView>();
  private readonly rejectedContent: RejectedContentRecord[] = [];
  private readonly blockedRooms = new Map<string, BlockedRoomView>();
  private readonly auditLogs: AdminAuditLog[] = [];

  recordRejectedContent(input: ModerationInput, decision: Exclude<ModerationDecision, { status: "allowed" }>): void {
    this.rejectedContent.unshift({
      contentHash: hashModerationInput(input),
      context: input.context,
      reason: decision.reason,
      categories: decision.categories,
      createdAt: new Date()
    });
  }

  createReport(input: ReportInput): ReportView {
    const reportToken = `report_${createHash("sha256")
      .update(`${input.roomToken}:${input.reporterAlias}:${Date.now()}`)
      .digest("hex")
      .slice(0, 24)}`;
    const report: ReportView = {
      reportToken,
      roomToken: input.roomToken,
      reporterAlias: input.reporterAlias,
      reason: input.reason,
      status: "open",
      createdAt: new Date(),
      ...(input.reportedAlias === undefined ? {} : { reportedAlias: input.reportedAlias })
    };
    this.reports.set(reportToken, report);
    return report;
  }

  blockRoom(roomToken: string, reason: string, adminAlias: string): void {
    this.blockedRooms.set(roomToken, {
      roomToken,
      reason,
      blockedAt: new Date()
    });
    this.auditLogs.unshift({
      action: "room_blocked",
      adminAlias,
      targetToken: roomToken,
      createdAt: new Date()
    });
  }

  updateReportStatus(reportToken: string, status: "reviewed" | "dismissed", adminAlias: string): void {
    const report = this.reports.get(reportToken);
    if (report === undefined) {
      throw new SuperlativesError("REPORT_NOT_FOUND", "Signalement introuvable.");
    }

    this.reports.set(reportToken, {
      ...report,
      status
    });
    this.auditLogs.unshift({
      action: status === "reviewed" ? "report_reviewed" : "report_dismissed",
      adminAlias,
      targetToken: reportToken,
      createdAt: new Date()
    });
  }

  listBackofficeView(): SafetyBackofficeView {
    return {
      reports: [...this.reports.values()].sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime()),
      rejectedContent: [...this.rejectedContent],
      blockedRooms: [...this.blockedRooms.values()].sort((left, right) => right.blockedAt.getTime() - left.blockedAt.getTime()),
      auditLogs: [...this.auditLogs],
      humanReviewNotes: [
        "Les cas 'review' et les appels utilisateur doivent etre relus humainement avant sanction durable.",
        "Les faux positifs sur insultes legeres ou blagues de groupe doivent etre classes sans bloquer la room.",
        "Les rooms bloquees doivent etre reevaluees si le signalement vient d'un conflit entre participants."
      ]
    };
  }
}

export class FixedWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxHits: number;
  private readonly windowMs: number;

  constructor(maxHits: number, windowMs: number) {
    this.maxHits = maxHits;
    this.windowMs = windowMs;
  }

  assertAllowed(key: string, now = Date.now()): void {
    const existing = this.hits.get(key) ?? [];
    const recent = existing.filter((timestamp) => now - timestamp < this.windowMs);
    if (recent.length >= this.maxHits) {
      fail("RATE_LIMITED", "Trop d'actions recentes. Reessayez dans un instant.");
    }

    recent.push(now);
    this.hits.set(key, recent);
  }
}

export const moderateBeforePersistence = async (
  provider: ModerationProvider,
  store: SafetyStore,
  input: ModerationInput
): Promise<ModerationDecision> => {
  const decision = await provider.moderate(input);
  if (decision.status === "allowed") {
    return decision;
  }

  store.recordRejectedContent(input, decision);
  if (decision.status === "review") {
    return decision;
  }

  return fail("CONTENT_REJECTED", decision.reason);
};

export const pseudonymizeIdentifier = (value: string): string =>
  `alias_${createHash("sha256").update(value).digest("hex").slice(0, 10)}`;

const hashModerationInput = (input: ModerationInput): string => {
  const value = input.kind === "image" ? `${input.imageUrl}:${input.caption ?? ""}` : input.value;
  return createHash("sha256").update(`${input.context}:${value}`).digest("hex");
};
