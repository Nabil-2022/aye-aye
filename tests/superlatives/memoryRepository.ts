import { randomUUID } from "node:crypto";
import { normalizePseudo } from "../../src/server/superlatives/service.js";
import type {
  MemberRecord,
  NewRoom,
  PromptPackRecord,
  RoomPromptRecord,
  RoomRecord,
  SuperlativesRepository,
  VoteRecord
} from "../../src/server/superlatives/types.js";

export class MemorySuperlativesRepository implements SuperlativesRepository {
  readonly packs = new Map<string, PromptPackRecord>();
  readonly rooms = new Map<string, RoomRecord>();
  readonly members = new Map<string, MemberRecord>();
  readonly prompts = new Map<string, RoomPromptRecord>();
  readonly votes = new Map<string, VoteRecord>();

  constructor(packs: PromptPackRecord[]) {
    for (const pack of packs) {
      this.packs.set(pack.slug, pack);
    }
  }

  async findActivePackBySlug(slug: string): Promise<PromptPackRecord | null> {
    const pack = this.packs.get(slug);
    return pack?.isActive === true ? pack : null;
  }

  async createRoomWithOwner(input: NewRoom): Promise<{ room: RoomRecord; owner: MemberRecord }> {
    const roomId = randomUUID();
    const ownerId = randomUUID();
    const owner: MemberRecord = {
      id: ownerId,
      roomId,
      memberToken: input.ownerMemberToken,
      pseudo: input.ownerPseudo,
      normalizedPseudo: normalizePseudo(input.ownerPseudo),
      isBlocked: false,
      leftAt: null
    };
    const room: RoomRecord = {
      id: roomId,
      inviteToken: input.inviteToken,
      title: input.title,
      ownerMemberId: ownerId,
      minimumParticipants: input.minimumParticipants,
      maxParticipants: input.maxParticipants,
      status: "open",
      revealedAt: null,
      deletedAt: null
    };

    this.rooms.set(room.id, room);
    this.members.set(owner.id, owner);
    input.pack.prompts.forEach((prompt, position) => {
      const roomPrompt: RoomPromptRecord = {
        id: randomUUID(),
        roomId,
        promptKey: prompt.key,
        promptText: prompt.text,
        position
      };
      this.prompts.set(roomPrompt.id, roomPrompt);
    });

    return { room, owner };
  }

  async findRoomByInviteToken(inviteToken: string): Promise<RoomRecord | null> {
    return [...this.rooms.values()].find((room) => room.inviteToken === inviteToken) ?? null;
  }

  async findActiveMemberByToken(roomId: string, memberToken: string): Promise<MemberRecord | null> {
    return (
      [...this.members.values()].find(
        (member) => member.roomId === roomId && member.memberToken === memberToken && member.leftAt === null
      ) ?? null
    );
  }

  async findActiveMemberByPseudo(roomId: string, normalizedPseudo: string): Promise<MemberRecord | null> {
    return (
      [...this.members.values()].find(
        (member) =>
          member.roomId === roomId &&
          member.normalizedPseudo === normalizedPseudo &&
          member.leftAt === null
      ) ?? null
    );
  }

  async listActiveMembers(roomId: string): Promise<MemberRecord[]> {
    return [...this.members.values()].filter((member) => member.roomId === roomId && member.leftAt === null);
  }

  async createMember(room: RoomRecord, pseudo: string, memberToken: string): Promise<MemberRecord> {
    const member: MemberRecord = {
      id: randomUUID(),
      roomId: room.id,
      memberToken,
      pseudo,
      normalizedPseudo: normalizePseudo(pseudo),
      isBlocked: false,
      leftAt: null
    };
    this.members.set(member.id, member);
    return member;
  }

  async listRoomPrompts(roomId: string): Promise<RoomPromptRecord[]> {
    return [...this.prompts.values()].filter((prompt) => prompt.roomId === roomId);
  }

  async findRoomPromptByKey(roomId: string, promptKey: string): Promise<RoomPromptRecord | null> {
    return (
      [...this.prompts.values()].find((prompt) => prompt.roomId === roomId && prompt.promptKey === promptKey) ??
      null
    );
  }

  async findVote(roomPromptId: string, voterMemberId: string): Promise<VoteRecord | null> {
    return (
      [...this.votes.values()].find(
        (vote) => vote.roomPromptId === roomPromptId && vote.voterMemberId === voterMemberId
      ) ?? null
    );
  }

  async createVote(roomPromptId: string, voterMemberId: string, candidateMemberId: string): Promise<VoteRecord> {
    const vote: VoteRecord = {
      id: randomUUID(),
      roomPromptId,
      voterMemberId,
      candidateMemberId,
      createdAt: new Date()
    };
    this.votes.set(vote.id, vote);
    return vote;
  }

  async revealRoom(roomId: string, revealedAt: Date): Promise<RoomRecord> {
    const room = this.rooms.get(roomId);
    if (room === undefined) {
      throw new Error("Room missing in test repository.");
    }

    const revealed: RoomRecord = {
      ...room,
      status: "revealed",
      revealedAt
    };
    this.rooms.set(roomId, revealed);
    return revealed;
  }

  async listVotesForRoom(roomId: string): Promise<VoteRecord[]> {
    const roomPromptIds = new Set(
      [...this.prompts.values()].filter((prompt) => prompt.roomId === roomId).map((prompt) => prompt.id)
    );
    return [...this.votes.values()].filter((vote) => roomPromptIds.has(vote.roomPromptId));
  }
}

export const testPacks: PromptPackRecord[] = [
  {
    id: "pack-best-of",
    slug: "best-of-safe",
    title: "Best of safe",
    description: "Pack de test",
    isActive: true,
    prompts: [
      { key: "best-01", text: "Qui a le rire le plus contagieux ?" },
      { key: "best-02", text: "Qui donne les meilleurs conseils ?" }
    ]
  }
];
