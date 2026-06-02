export type RoomPhase = "landing" | "create" | "join" | "waiting" | "vote" | "reveal";

export type RoomMember = {
  memberToken: string;
  pseudo: string;
  isOwner: boolean;
};

export type RoomPrompt = {
  key: string;
  text: string;
  position: number;
};

export type RoomVote = {
  promptKey: string;
  candidateMemberToken: string;
};

export type RoomResult = {
  promptKey: string;
  text: string;
  winner: RoomMember | null;
  votes: number;
};

export type ClientRoom = {
  inviteToken: string;
  title: string;
  minimumParticipants: number;
  status: "waiting" | "vote" | "revealed";
  members: RoomMember[];
  prompts: RoomPrompt[];
  votesByMemberToken: Record<string, RoomVote[]>;
};

export type RealtimeRoomEvent =
  | { type: "member_joined"; room: ClientRoom }
  | { type: "vote_submitted"; room: ClientRoom }
  | { type: "room_revealed"; room: ClientRoom };

export type InitialMode = "landing" | "join";
