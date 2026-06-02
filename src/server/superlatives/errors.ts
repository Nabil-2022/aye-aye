export type SuperlativesErrorCode =
  | "ROOM_NOT_FOUND"
  | "ROOM_DELETED"
  | "ROOM_CLOSED"
  | "ROOM_FULL"
  | "PACK_NOT_FOUND"
  | "PSEUDO_INVALID"
  | "PSEUDO_TAKEN"
  | "MEMBER_NOT_FOUND"
  | "MEMBER_BLOCKED"
  | "PROMPT_NOT_FOUND"
  | "DUPLICATE_VOTE"
  | "REVEAL_FORBIDDEN"
  | "MINIMUM_PARTICIPANTS_NOT_REACHED"
  | "CONTENT_REJECTED"
  | "RATE_LIMITED"
  | "REPORT_NOT_FOUND";

export class SuperlativesError extends Error {
  readonly code: SuperlativesErrorCode;

  constructor(code: SuperlativesErrorCode, message: string) {
    super(message);
    this.name = "SuperlativesError";
    this.code = code;
  }
}

export const fail = (code: SuperlativesErrorCode, message: string): never => {
  throw new SuperlativesError(code, message);
};
