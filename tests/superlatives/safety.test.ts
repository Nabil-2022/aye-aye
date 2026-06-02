import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FixedWindowRateLimiter,
  SafetyStore,
  SuperlativesError,
  createRoom,
  joinRoom,
  moderateBeforePersistence,
  pseudonymizeIdentifier,
  submitVote
} from "../../src/server/superlatives/index.js";
import type { ModerationDecision, ModerationInput, ModerationProvider } from "../../src/server/superlatives/safety.js";
import { MemorySuperlativesRepository, testPacks } from "./memoryRepository.js";

class StubModerationProvider implements ModerationProvider {
  private readonly decision: ModerationDecision;

  constructor(decision: ModerationDecision) {
    this.decision = decision;
  }

  async moderate(_input: ModerationInput): Promise<ModerationDecision> {
    return this.decision;
  }
}

const allowedProvider = new StubModerationProvider({
  status: "allowed",
  categories: [],
  provider: "stub"
});

describe("trust and safety MVP", () => {
  it("allows clean pseudos before persistence", async () => {
    const repository = new MemorySuperlativesRepository(testPacks);
    const safetyStore = new SafetyStore();

    const created = await createRoom(
      repository,
      {
        title: "Room safe",
        ownerPseudo: "Nabil",
        packSlug: "best-of-safe"
      },
      {
        moderationProvider: allowedProvider,
        safetyStore
      }
    );

    assert.equal(created.owner.pseudo, "Nabil");
    assert.equal(safetyStore.listBackofficeView().rejectedContent.length, 0);
  });

  it("blocks rejected pseudos before persistence and stores only a hash", async () => {
    const repository = new MemorySuperlativesRepository(testPacks);
    const safetyStore = new SafetyStore();

    await assert.rejects(
      createRoom(
        repository,
        {
          title: "Room unsafe",
          ownerPseudo: "nazi",
          packSlug: "best-of-safe"
        },
        {
          moderationProvider: new StubModerationProvider({
            status: "rejected",
            categories: ["hate"],
            provider: "stub",
            reason: "Pseudo rejete."
          }),
          safetyStore
        }
      ),
      (error: unknown) => {
        assert(error instanceof SuperlativesError);
        assert.equal(error.code, "CONTENT_REJECTED");
        return true;
      }
    );

    const rejected = safetyStore.listBackofficeView().rejectedContent[0];
    assert.equal(rejected?.context, "pseudo");
    assert.equal(rejected?.contentHash.includes("nazi"), false);
  });

  it("records false positives for human review without blocking persistence", async () => {
    const repository = new MemorySuperlativesRepository(testPacks);
    const safetyStore = new SafetyStore();
    const created = await createRoom(repository, {
      title: "Room",
      ownerPseudo: "Lina",
      packSlug: "best-of-safe"
    });

    const joined = await joinRoom(
      repository,
      {
        inviteToken: created.room.inviteToken,
        pseudo: "Confiance"
      },
      {
        moderationProvider: new StubModerationProvider({
          status: "review",
          categories: ["possible_harassment"],
          provider: "stub",
          reason: "Faux positif possible."
        }),
        safetyStore
      }
    );

    assert.equal(joined.member.pseudo, "Confiance");
    assert.equal(safetyStore.listBackofficeView().rejectedContent[0]?.reason, "Faux positif possible.");
  });

  it("rate-limits create room and submit vote", async () => {
    const repository = new MemorySuperlativesRepository(testPacks);
    const limiter = new FixedWindowRateLimiter(1, 60_000);

    await createRoom(
      repository,
      {
        title: "Room 1",
        ownerPseudo: "Nabil",
        packSlug: "best-of-safe"
      },
      {
        createRoomLimiter: limiter,
        actorKey: "ip_hash_demo"
      }
    );

    await assert.rejects(
      createRoom(
        repository,
        {
          title: "Room 2",
          ownerPseudo: "Nabil2",
          packSlug: "best-of-safe"
        },
        {
          createRoomLimiter: limiter,
          actorKey: "ip_hash_demo"
        }
      ),
      { code: "RATE_LIMITED" }
    );

    const voteRepository = new MemorySuperlativesRepository(testPacks);
    const created = await createRoom(voteRepository, {
      title: "Vote room",
      ownerPseudo: "Owner",
      packSlug: "best-of-safe"
    });
    const joined = await joinRoom(voteRepository, {
      inviteToken: created.room.inviteToken,
      pseudo: "Alice"
    });
    const voteLimiter = new FixedWindowRateLimiter(1, 60_000);
    await submitVote(
      voteRepository,
      {
        inviteToken: created.room.inviteToken,
        voterMemberToken: joined.member.memberToken,
        candidateMemberToken: created.owner.memberToken,
        promptKey: "best-01"
      },
      {
        submitVoteLimiter: voteLimiter,
        actorKey: "member_alias"
      }
    );

    await assert.rejects(
      submitVote(
        voteRepository,
        {
          inviteToken: created.room.inviteToken,
          voterMemberToken: joined.member.memberToken,
          candidateMemberToken: created.owner.memberToken,
          promptKey: "best-02"
        },
        {
          submitVoteLimiter: voteLimiter,
          actorKey: "member_alias"
        }
      ),
      { code: "RATE_LIMITED" }
    );
  });

  it("creates reports, audits admin actions and pseudonymizes identifiers", async () => {
    const store = new SafetyStore();
    const report = store.createReport({
      roomToken: "room_demo",
      reporterAlias: pseudonymizeIdentifier("member_internal_1"),
      reportedAlias: pseudonymizeIdentifier("member_internal_2"),
      reason: "Pseudo suspect"
    });

    store.updateReportStatus(report.reportToken, "reviewed", "admin_alias");
    store.blockRoom("room_demo", "Abus confirme", "admin_alias");

    const view = store.listBackofficeView();
    assert.equal(view.reports[0]?.reportToken.startsWith("report_"), true);
    assert.equal(view.auditLogs.length, 2);
    assert.match(view.reports[0]?.reporterAlias ?? "", /^alias_/);
    assert.equal(view.humanReviewNotes.length > 0, true);
  });

  it("moderates future free images through the same pipeline", async () => {
    const store = new SafetyStore();
    const decision = await moderateBeforePersistence(allowedProvider, store, {
      kind: "image",
      context: "free_image",
      imageUrl: "https://example.test/image.png",
      caption: "image de groupe"
    });

    assert.equal(decision.status, "allowed");
  });
});
