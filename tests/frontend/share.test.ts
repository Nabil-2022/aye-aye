import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createShareFallbackState, shareOrFallback } from "../../src/features/room/share.js";

const request = {
  title: "Aye-aye",
  text: "Ines remporte le prompt",
  url: "https://example.test/room/room_demo"
};

describe("shareOrFallback", () => {
  it("uses navigator.share when supported", async () => {
    let called = false;
    const navigatorRef = {
      share: async () => {
        called = true;
      }
    } as unknown as Navigator;

    const result = await shareOrFallback(request, { navigatorRef });

    assert.equal(called, true);
    assert.deepEqual(result, { kind: "shared", method: "native" });
  });

  it("copies the link and returns fallback links when native share is missing", async () => {
    let copiedText = "";
    const navigatorRef = {
      clipboard: {
        writeText: async (text: string) => {
          copiedText = text;
        }
      }
    } as unknown as Navigator;

    const result = await shareOrFallback(request, { navigatorRef });

    assert.equal(result.kind, "fallback");
    assert.equal(result.copied, true);
    assert.equal(copiedText.includes(request.url), true);
    assert.equal(result.links[0]?.label, "WhatsApp");
    assert.equal(result.links[1]?.label, "Telegram");
  });

  it("does not block when native share fails", async () => {
    const errors: unknown[] = [];
    const navigatorRef = {
      share: async () => {
        throw new Error("Share dismissed");
      }
    } as unknown as Navigator;

    const result = await shareOrFallback(request, {
      navigatorRef,
      logger: {
        error: (...args: unknown[]) => {
          errors.push(args);
        }
      }
    });

    assert.equal(result.kind, "fallback");
    assert.equal(errors.length, 1);
  });

  it("builds WhatsApp and Telegram deep links", () => {
    const fallback = createShareFallbackState(request);

    assert.match(fallback.links[0]?.href ?? "", /^https:\/\/wa\.me\//);
    assert.match(fallback.links[1]?.href ?? "", /^https:\/\/t\.me\/share\/url/);
  });
});
