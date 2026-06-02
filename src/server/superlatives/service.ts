import { randomUUID } from "node:crypto";
import { fail } from "./errors.js";
import { moderateBeforePersistence } from "./safety.js";
import type {
  CreateRoomInput,
  CreateRoomResult,
  JoinRoomInput,
  JoinRoomResult,
  MemberRecord,
  PublicMember,
  PublicPrompt,
  PublicRoom,
  RevealRoomInput,
  RevealRoomResult,
  RevealedPromptResult,
  RoomPromptRecord,
  RoomRecord,
  SafetyOptions,
  SubmitVoteInput,
  SubmitVoteResult,
  SuperlativesRepository,
  VoteRecord
} from "./types.js";

const DEFAULT_MINIMUM_PARTICIPANTS = 4;
const DEFAULT_MAX_PARTICIPANTS = 12;
const PSEUDO_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} _.'-]{1,31}$/u;

export const normalizePseudo = (pseudo: string): string =>
  pseudo.trim().replace(/\s+/g, " ").toLocaleLowerCase("fr-FR");

export const assertValidPseudo = (pseudo: string): string => {
  const normalized = normalizePseudo(pseudo);
  if (!PSEUDO_PATTERN.test(normalized)) {
    fail("PSEUDO_INVALID", "Le pseudo doit contenir 2 a 32 caracteres simples.");
  }

  return normalized;
};

const newOpaqueToken = (prefix: string): string => `${prefix}_${randomUUID().replaceAll("-", "")}`;

const publicPrompts = (prompts: RoomPromptRecord[]): PublicPrompt[] =>
  [...prompts]
    .sort((left: RoomPromptRecord, right: RoomPromptRecord) => left.position - right.position)
    .map((prompt) => ({
      key: prompt.promptKey,
      text: prompt.promptText,
      position: prompt.position
    }));

const publicMembers = (members: MemberRecord[], ownerMemberId: string): PublicMember[] =>
  members.map((member) => ({
    memberToken: member.memberToken,
    pseudo: member.pseudo,
    isOwner: member.id === ownerMemberId
  }));

const toPublicRoom = (
  room: RoomRecord,
  members: MemberRecord[],
  prompts: RoomPromptRecord[]
): PublicRoom => ({
  inviteToken: room.inviteToken,
  title: room.title,
  status: room.status,
  minimumParticipants: room.minimumParticipants,
  maxParticipants: room.maxParticipants,
  participantCount: members.length,
  prompts: publicPrompts(prompts),
  members: publicMembers(members, room.ownerMemberId)
});

const assertUsableRoom = (room: RoomRecord): void => {
  if (room.deletedAt !== null) {
    fail("ROOM_DELETED", "La room a ete supprimee.");
  }

  if (room.status === "closed") {
    fail("ROOM_CLOSED", "La room est fermee.");
  }
};

const findRoomOrFail = async (
  repository: SuperlativesRepository,
  inviteToken: string
): Promise<RoomRecord> => {
  const room = await repository.findRoomByInviteToken(inviteToken);
  if (room === null) {
    return fail("ROOM_NOT_FOUND", "Room introuvable pour ce lien d'invitation.");
  }

  assertUsableRoom(room);
  return room;
};

export const createRoom = async (
  repository: SuperlativesRepository,
  input: CreateRoomInput,
  safety: SafetyOptions = {}
): Promise<CreateRoomResult> => {
  safety.createRoomLimiter?.assertAllowed(safety.actorKey ?? `create:${normalizePseudo(input.ownerPseudo)}`);
  const normalizedOwnerPseudo = assertValidPseudo(input.ownerPseudo);
  if (safety.moderationProvider !== undefined && safety.safetyStore !== undefined) {
    await moderateBeforePersistence(safety.moderationProvider, safety.safetyStore, {
      kind: "text",
      context: "pseudo",
      value: input.ownerPseudo
    });
  }
  const minimumParticipants = input.minimumParticipants ?? DEFAULT_MINIMUM_PARTICIPANTS;
  const maxParticipants = input.maxParticipants ?? DEFAULT_MAX_PARTICIPANTS;

  if (minimumParticipants > maxParticipants) {
    fail("MINIMUM_PARTICIPANTS_NOT_REACHED", "Le minimum de participants depasse la limite de la room.");
  }

  const pack = await repository.findActivePackBySlug(input.packSlug);
  if (pack === null) {
    return fail("PACK_NOT_FOUND", "Pack de prompts introuvable ou inactif.");
  }

  const created = await repository.createRoomWithOwner({
    title: input.title.trim(),
    inviteToken: newOpaqueToken("room"),
    ownerPseudo: input.ownerPseudo.trim().replace(/\s+/g, " "),
    ownerMemberToken: newOpaqueToken("member"),
    pack,
    minimumParticipants,
    maxParticipants
  });

  if (created.owner.normalizedPseudo !== normalizedOwnerPseudo) {
    fail("PSEUDO_INVALID", "Le pseudo normalise du owner est incoherent.");
  }

  const members = await repository.listActiveMembers(created.room.id);
  const prompts = await repository.listRoomPrompts(created.room.id);
  const owner = publicMembers([created.owner], created.room.ownerMemberId)[0];
  if (owner === undefined) {
    return fail("MEMBER_NOT_FOUND", "Owner introuvable apres creation de room.");
  }

  return {
    room: toPublicRoom(created.room, members, prompts),
    owner
  };
};

export const joinRoom = async (
  repository: SuperlativesRepository,
  input: JoinRoomInput,
  safety: SafetyOptions = {}
): Promise<JoinRoomResult> => {
  const normalizedPseudo = assertValidPseudo(input.pseudo);
  if (safety.moderationProvider !== undefined && safety.safetyStore !== undefined) {
    await moderateBeforePersistence(safety.moderationProvider, safety.safetyStore, {
      kind: "text",
      context: "pseudo",
      value: input.pseudo
    });
  }
  const room = await findRoomOrFail(repository, input.inviteToken);
  if (room.status !== "open") {
    fail("ROOM_CLOSED", "La room n'accepte plus de nouveaux membres.");
  }

  const membersBeforeJoin = await repository.listActiveMembers(room.id);
  if (membersBeforeJoin.length >= room.maxParticipants) {
    fail("ROOM_FULL", "La room est deja complete.");
  }

  const existingPseudo = await repository.findActiveMemberByPseudo(room.id, normalizedPseudo);
  if (existingPseudo !== null) {
    fail("PSEUDO_TAKEN", "Ce pseudo est deja utilise dans la room.");
  }

  const member = await repository.createMember(
    room,
    input.pseudo.trim().replace(/\s+/g, " "),
    newOpaqueToken("member")
  );
  const members = await repository.listActiveMembers(room.id);
  const prompts = await repository.listRoomPrompts(room.id);
  const publicMember = publicMembers([member], room.ownerMemberId)[0];
  if (publicMember === undefined) {
    return fail("MEMBER_NOT_FOUND", "Membre introuvable apres jonction.");
  }

  return {
    room: toPublicRoom(room, members, prompts),
    member: publicMember
  };
};

export const submitVote = async (
  repository: SuperlativesRepository,
  input: SubmitVoteInput,
  safety: SafetyOptions = {}
): Promise<SubmitVoteResult> => {
  safety.submitVoteLimiter?.assertAllowed(safety.actorKey ?? `vote:${input.inviteToken}:${input.voterMemberToken}`);
  const room = await findRoomOrFail(repository, input.inviteToken);
  if (room.status !== "open") {
    fail("ROOM_CLOSED", "Les votes sont clos pour cette room.");
  }

  const voter = await repository.findActiveMemberByToken(room.id, input.voterMemberToken);
  if (voter === null) {
    return fail("MEMBER_NOT_FOUND", "Votant introuvable dans cette room.");
  }

  const candidate = await repository.findActiveMemberByToken(room.id, input.candidateMemberToken);
  if (candidate === null) {
    return fail("MEMBER_NOT_FOUND", "Membre choisi introuvable dans cette room.");
  }

  if (voter.isBlocked || candidate.isBlocked) {
    fail("MEMBER_BLOCKED", "Un des membres concernes est bloque.");
  }

  const prompt = await repository.findRoomPromptByKey(room.id, input.promptKey);
  if (prompt === null) {
    return fail("PROMPT_NOT_FOUND", "Prompt introuvable dans cette room.");
  }

  const previousVote = await repository.findVote(prompt.id, voter.id);
  if (previousVote !== null) {
    fail("DUPLICATE_VOTE", "Un votant ne peut voter qu'une fois par prompt.");
  }

  await repository.createVote(prompt.id, voter.id, candidate.id);
  return {
    accepted: true,
    promptKey: prompt.promptKey
  };
};

export const revealRoom = async (
  repository: SuperlativesRepository,
  input: RevealRoomInput
): Promise<RevealRoomResult> => {
  const room = await findRoomOrFail(repository, input.inviteToken);
  const requester = await repository.findActiveMemberByToken(room.id, input.requesterMemberToken);
  if (requester === null) {
    return fail("MEMBER_NOT_FOUND", "Demandeur introuvable dans cette room.");
  }

  if (requester.id !== room.ownerMemberId) {
    fail("REVEAL_FORBIDDEN", "Seul le owner de la room peut lancer le reveal.");
  }

  const members = await repository.listActiveMembers(room.id);
  if (members.length < room.minimumParticipants) {
    fail(
      "MINIMUM_PARTICIPANTS_NOT_REACHED",
      `Reveal impossible avant ${room.minimumParticipants} participants actifs.`
    );
  }

  const revealedRoom =
    room.status === "revealed" ? room : await repository.revealRoom(room.id, new Date());
  const prompts = await repository.listRoomPrompts(room.id);
  const votes = await repository.listVotesForRoom(room.id);

  return {
    room: toPublicRoom(revealedRoom, members, prompts),
    results: buildRevealResults(prompts, members, votes)
  };
};

const buildRevealResults = (
  prompts: RoomPromptRecord[],
  members: MemberRecord[],
  votes: VoteRecord[]
): RevealedPromptResult[] => {
  const membersById = new Map(members.map((member) => [member.id, member]));

  return [...prompts].sort((left, right) => left.position - right.position).map((prompt) => {
    const promptVotes = votes.filter((vote) => vote.roomPromptId === prompt.id);
    const counts = new Map<string, number>();
    for (const vote of promptVotes) {
      counts.set(vote.candidateMemberId, (counts.get(vote.candidateMemberId) ?? 0) + 1);
    }

    const maxVotes = Math.max(0, ...counts.values());
    const top = [...counts.entries()]
      .filter(([, count]) => count === maxVotes && count > 0)
      .map(([memberId, count]) => {
        const member = membersById.get(memberId);
        if (member === undefined) {
          return null;
        }

        return {
          memberToken: member.memberToken,
          pseudo: member.pseudo,
          votes: count
        };
      })
      .filter((entry): entry is { memberToken: string; pseudo: string; votes: number } => entry !== null)
      .sort((left, right) => left.pseudo.localeCompare(right.pseudo, "fr-FR"));

    return {
      promptKey: prompt.promptKey,
      text: prompt.promptText,
      top,
      totalVotes: promptVotes.length
    };
  });
};
