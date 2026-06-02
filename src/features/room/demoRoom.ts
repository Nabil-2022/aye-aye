import type { ClientRoom, RoomMember, RoomPrompt, RoomResult, RoomVote } from "./types";

const prompts: RoomPrompt[] = [
  { key: "best-01", text: "Qui a le rire le plus contagieux ?", position: 0 },
  { key: "best-02", text: "Qui donne les meilleurs conseils ?", position: 1 },
  { key: "best-03", text: "Qui a toujours une recommandation parfaite ?", position: 2 },
  { key: "best-04", text: "Qui rend le groupe plus vivant sans effort ?", position: 3 }
];

export const createDemoRoom = (title: string, ownerPseudo: string): ClientRoom => {
  const owner: RoomMember = {
    memberToken: `member_${crypto.randomUUID().replaceAll("-", "")}`,
    pseudo: ownerPseudo.trim(),
    isOwner: true
  };

  return {
    inviteToken: `room_${crypto.randomUUID().replaceAll("-", "")}`,
    title: title.trim() || "Room du groupe",
    minimumParticipants: 4,
    status: "waiting",
    members: [owner],
    prompts,
    votesByMemberToken: {}
  };
};

export const saveClientRoom = (room: ClientRoom, storage: Storage | undefined = getLocalStorage()): void => {
  storage?.setItem(roomStorageKey(room.inviteToken), JSON.stringify(room));
};

export const loadClientRoom = (
  inviteToken: string,
  storage: Storage | undefined = getLocalStorage()
): ClientRoom | null => {
  const serialized = storage?.getItem(roomStorageKey(inviteToken));
  if (serialized === undefined || serialized === null) {
    return null;
  }

  try {
    return JSON.parse(serialized) as ClientRoom;
  } catch {
    return null;
  }
};

export const createDemoJoinRoom = (inviteToken: string): ClientRoom => ({
  inviteToken,
  title: "Room privee",
  minimumParticipants: 4,
  status: "waiting",
  members: [
    { memberToken: "member_lina", pseudo: "Lina", isOwner: true },
    { memberToken: "member_sami", pseudo: "Sami", isOwner: false },
    { memberToken: "member_ines", pseudo: "Ines", isOwner: false }
  ],
  prompts,
  votesByMemberToken: {}
});

export const addMember = (room: ClientRoom, pseudo: string): { room: ClientRoom; member: RoomMember } => {
  const member: RoomMember = {
    memberToken: `member_${crypto.randomUUID().replaceAll("-", "")}`,
    pseudo: pseudo.trim(),
    isOwner: false
  };
  const members = [...room.members, member];

  return {
    member,
    room: {
      ...room,
      status: members.length >= room.minimumParticipants ? "vote" : "waiting",
      members
    }
  };
};

export const submitLocalVote = (
  room: ClientRoom,
  voterMemberToken: string,
  vote: RoomVote
): ClientRoom => {
  const previousVotes = room.votesByMemberToken[voterMemberToken] ?? [];
  const nextVotes = [...previousVotes.filter((entry) => entry.promptKey !== vote.promptKey), vote];

  return {
    ...room,
    votesByMemberToken: {
      ...room.votesByMemberToken,
      [voterMemberToken]: nextVotes
    }
  };
};

export const revealLocalRoom = (room: ClientRoom): ClientRoom => ({
  ...room,
  status: "revealed"
});

export const buildResults = (room: ClientRoom): RoomResult[] =>
  room.prompts.map((prompt) => {
    const counts = new Map<string, number>();
    for (const votes of Object.values(room.votesByMemberToken)) {
      const vote = votes.find((entry) => entry.promptKey === prompt.key);
      if (vote !== undefined) {
        counts.set(vote.candidateMemberToken, (counts.get(vote.candidateMemberToken) ?? 0) + 1);
      }
    }

    const sorted = [...counts.entries()].sort((left, right) => right[1] - left[1]);
    const winnerToken = sorted[0]?.[0] ?? null;
    const winner = winnerToken === null ? null : room.members.find((member) => member.memberToken === winnerToken) ?? null;

    return {
      promptKey: prompt.key,
      text: prompt.text,
      winner,
      votes: sorted[0]?.[1] ?? 0
    };
  });

const roomStorageKey = (inviteToken: string): string => `ayeaye.room.${inviteToken}`;

const getLocalStorage = (): Storage | undefined => {
  if (typeof window === "undefined") {
    return undefined;
  }

  return window.localStorage;
};
