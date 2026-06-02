export type AnalyticsEventName =
  | "room_created"
  | "invite_opened"
  | "invite_shared"
  | "joined"
  | "user_joined"
  | "vote_submitted"
  | "reveal_seen"
  | "share_clicked"
  | "share_completed"
  | "result_shared"
  | "install_prompt_shown"
  | "installed";

export type AnalyticsPayload = {
  roomToken?: string;
  promptKey?: string;
  channel?: string;
  method?: string;
  supported?: boolean;
};

export type AnalyticsEvent = {
  name: AnalyticsEventName;
  payload: AnalyticsPayload;
  createdAt: string;
};

const eventQueue: AnalyticsEvent[] = [];

export const trackAnalyticsEvent = (name: AnalyticsEventName, payload: AnalyticsPayload = {}): void => {
  const event: AnalyticsEvent = {
    name,
    payload,
    createdAt: new Date().toISOString()
  };

  eventQueue.push(event);

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<AnalyticsEvent>("ayeaye:analytics", { detail: event }));
  }
};

export const getQueuedAnalyticsEvents = (): AnalyticsEvent[] => [...eventQueue];

export const clearQueuedAnalyticsEvents = (): void => {
  eventQueue.length = 0;
};
