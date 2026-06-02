import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SuperlativesError, createRoom, joinRoom, revealRoom, submitVote } from "../../src/server/superlatives/index.js";
import { MemorySuperlativesRepository, testPacks } from "./memoryRepository.js";

const setupRoom = async (minimumParticipants = 4) => {
  const repository = new MemorySuperlativesRepository(testPacks);
  const created = await createRoom(repository, {
    title: "Room test",
    ownerPseudo: "Nabil",
    packSlug: "best-of-safe",
    minimumParticipants,
    maxParticipants: 6
  });

  return { repository, created };
};

const expectCode = async (operation: Promise<unknown>, code: string): Promise<void> => {
  await assert.rejects(operation, (error: unknown) => {
    assert(error instanceof SuperlativesError);
    assert.equal(error.code, code);
    return true;
  });
};

const collectKeys = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => collectKeys(entry));
  }

  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, entry]) => [key, ...collectKeys(entry)]);
  }

  return [];
};

describe("superlatives MVP business invariants", () => {
  it("creates a room with an owner, invite token and peer-facing payload without internal ids", async () => {
    const { created } = await setupRoom();

    assert.match(created.room.inviteToken, /^room_/);
    assert.match(created.owner.memberToken, /^member_/);
    assert.deepEqual(created.room.members, [created.owner]);
    assert.equal(created.room.prompts.length, 2);
    assert(!collectKeys(created).includes("id"));
    assert(!collectKeys(created).includes("roomId"));
    assert(!collectKeys(created).includes("ownerMemberId"));
  });

  it("lets a member join with a simple unique pseudo", async () => {
    const { repository, created } = await setupRoom();

    const joined = await joinRoom(repository, {
      inviteToken: created.room.inviteToken,
      pseudo: "Alice"
    });

    assert.equal(joined.member.pseudo, "Alice");
    assert.equal(joined.member.isOwner, false);
    assert.equal(joined.room.participantCount, 2);
    await expectCode(
      joinRoom(repository, {
        inviteToken: created.room.inviteToken,
        pseudo: " alice "
      }),
      "PSEUDO_TAKEN"
    );
  });

  it("prevents a voter from voting twice on the same prompt", async () => {
    const { repository, created } = await setupRoom();
    const alice = await joinRoom(repository, {
      inviteToken: created.room.inviteToken,
      pseudo: "Alice"
    });

    await submitVote(repository, {
      inviteToken: created.room.inviteToken,
      voterMemberToken: alice.member.memberToken,
      promptKey: "best-01",
      candidateMemberToken: created.owner.memberToken
    });

    await expectCode(
      submitVote(repository, {
        inviteToken: created.room.inviteToken,
        voterMemberToken: alice.member.memberToken,
        promptKey: "best-01",
        candidateMemberToken: alice.member.memberToken
      }),
      "DUPLICATE_VOTE"
    );
  });

  it("blocks reveal until the minimum participant count is reached", async () => {
    const { repository, created } = await setupRoom(3);
    await joinRoom(repository, {
      inviteToken: created.room.inviteToken,
      pseudo: "Alice"
    });

    await expectCode(
      revealRoom(repository, {
        inviteToken: created.room.inviteToken,
        requesterMemberToken: created.owner.memberToken
      }),
      "MINIMUM_PARTICIPANTS_NOT_REACHED"
    );
  });

  it("reveals top results when the owner requests it after the threshold", async () => {
    const { repository, created } = await setupRoom(3);
    const alice = await joinRoom(repository, {
      inviteToken: created.room.inviteToken,
      pseudo: "Alice"
    });
    const ines = await joinRoom(repository, {
      inviteToken: created.room.inviteToken,
      pseudo: "Ines"
    });

    await submitVote(repository, {
      inviteToken: created.room.inviteToken,
      voterMemberToken: alice.member.memberToken,
      promptKey: "best-01",
      candidateMemberToken: ines.member.memberToken
    });
    await submitVote(repository, {
      inviteToken: created.room.inviteToken,
      voterMemberToken: ines.member.memberToken,
      promptKey: "best-01",
      candidateMemberToken: ines.member.memberToken
    });

    const revealed = await revealRoom(repository, {
      inviteToken: created.room.inviteToken,
      requesterMemberToken: created.owner.memberToken
    });

    assert.equal(revealed.room.status, "revealed");
    assert.deepEqual(revealed.results[0]?.top, [
      {
        memberToken: ines.member.memberToken,
        pseudo: "Ines",
        votes: 2
      }
    ]);
    assert(!collectKeys(revealed).includes("id"));
  });

  it("uses explicit domain errors", async () => {
    const repository = new MemorySuperlativesRepository(testPacks);
    const operation = createRoom(repository, {
      title: "Room test",
      ownerPseudo: "?",
      packSlug: "best-of-safe"
    });

    await expectCode(operation, "PSEUDO_INVALID");
  });
});
