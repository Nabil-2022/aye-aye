import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clearQueuedAnalyticsEvents,
  getQueuedAnalyticsEvents,
  trackAnalyticsEvent
} from "../../src/features/room/analytics.js";
import { buildResultShareText } from "../../src/features/room/resultCard.js";
import type { RoomResult } from "../../src/features/room/types.js";

describe("analytics and share card helpers", () => {
  it("queues typed analytics events", () => {
    clearQueuedAnalyticsEvents();

    trackAnalyticsEvent("invite_shared", {
      roomToken: "room_demo",
      method: "clipboard"
    });

    const events = getQueuedAnalyticsEvents();
    assert.equal(events.length, 1);
    assert.equal(events[0]?.name, "invite_shared");
    assert.equal(events[0]?.payload.roomToken, "room_demo");
  });

  it("builds image-ready card share text", () => {
    const result: RoomResult = {
      promptKey: "best-01",
      text: "Qui a le rire le plus contagieux ?",
      winner: {
        memberToken: "member_ines",
        pseudo: "Ines",
        isOwner: false
      },
      votes: 3
    };

    const text = buildResultShareText(result, "https://example.test/room/room_demo");

    assert.match(text, /Ines/);
    assert.match(text, /https:\/\/example\.test\/room\/room_demo/);
  });
});
