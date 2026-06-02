import type { FixedWindowRateLimiter, ModerationProvider, SafetyStore } from "./safety.js";

export type SafetyOptions = {
  moderationProvider?: ModerationProvider;
  safetyStore?: SafetyStore;
  createRoomLimiter?: FixedWindowRateLimiter;
  submitVoteLimiter?: FixedWindowRateLimiter;
  actorKey?: string;
};

export type RoomStatus = "open" | "revealed" | "closed";

export type PromptTemplate = {
  key: string;
  text: string;
};

export type RoomRecord = {
  id: string;
  inviteToken: string;
  title: string;
  ownerMemberId: string;
  minimumParticipants: number;
  maxParticipants: number;
  status: RoomStatus;
  revealedAt: Date | null;
  deletedAt: Date | null;
};

export type MemberRecord = {
  id: string;
  roomId: string;
  memberToken: string;
  pseudo: string;
  normalizedPseudo: string;
  isBlocked: boolean;
  leftAt: Date | null;
};

export type PromptPackRecord = {
  id: string;
  slug: string;
  title: string;
  description: string;
  prompts: PromptTemplate[];
  isActive: boolean;
};

export type RoomPromptRecord = {
  id: string;
  roomId: string;
  promptKey: string;
  promptText: string;
  position: number;
};

export type VoteRecord = {
  id: string;
  roomPromptId: string;
  voterMemberId: string;
  candidateMemberId: string;
  createdAt: Date;
};

export type PublicPrompt = {
  key: string;
  text: string;
  position: number;
};

export type PublicMember = {
  memberToken: string;
  pseudo: string;
  isOwner: boolean;
};

export type PublicRoom = {
  inviteToken: string;
  title: string;
  status: RoomStatus;
  minimumParticipants: number;
  maxParticipants: number;
  participantCount: number;
  prompts: PublicPrompt[];
  members: PublicMember[];
};

export type CreateRoomInput = {
  title: string;
  ownerPseudo: string;
  packSlug: string;
  minimumParticipants?: number;
  maxParticipants?: number;
};

export type CreateRoomResult = {
  room: PublicRoom;
  owner: PublicMember;
};

export type JoinRoomInput = {
  inviteToken: string;
  pseudo: string;
};

export type JoinRoomResult = {
  room: PublicRoom;
  member: PublicMember;
};

export type SubmitVoteInput = {
  inviteToken: string;
  voterMemberToken: string;
  promptKey: string;
  candidateMemberToken: string;
};

export type SubmitVoteResult = {
  accepted: true;
  promptKey: string;
};

export type RevealRoomInput = {
  inviteToken: string;
  requesterMemberToken: string;
};

export type RevealedPromptResult = {
  promptKey: string;
  text: string;
  top: Array<{
    memberToken: string;
    pseudo: string;
    votes: number;
  }>;
  totalVotes: number;
};

export type RevealRoomResult = {
  room: PublicRoom;
  results: RevealedPromptResult[];
};

export type NewRoom = {
  title: string;
  inviteToken: string;
  ownerPseudo: string;
  ownerMemberToken: string;
  pack: PromptPackRecord;
  minimumParticipants: number;
  maxParticipants: number;
};

export interface SuperlativesRepository {
  findActivePackBySlug(slug: string): Promise<PromptPackRecord | null>;
  createRoomWithOwner(input: NewRoom): Promise<{ room: RoomRecord; owner: MemberRecord }>;
  findRoomByInviteToken(inviteToken: string): Promise<RoomRecord | null>;
  findActiveMemberByToken(roomId: string, memberToken: string): Promise<MemberRecord | null>;
  findActiveMemberByPseudo(roomId: string, normalizedPseudo: string): Promise<MemberRecord | null>;
  listActiveMembers(roomId: string): Promise<MemberRecord[]>;
  createMember(room: RoomRecord, pseudo: string, memberToken: string): Promise<MemberRecord>;
  listRoomPrompts(roomId: string): Promise<RoomPromptRecord[]>;
  findRoomPromptByKey(roomId: string, promptKey: string): Promise<RoomPromptRecord | null>;
  findVote(roomPromptId: string, voterMemberId: string): Promise<VoteRecord | null>;
  createVote(roomPromptId: string, voterMemberId: string, candidateMemberId: string): Promise<VoteRecord>;
  revealRoom(roomId: string, revealedAt: Date): Promise<RoomRecord>;
  listVotesForRoom(roomId: string): Promise<VoteRecord[]>;
}
