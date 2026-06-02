import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  LandingScreen,
  RevealScreen,
  RoomFrame,
  VoteScreen,
  WaitingScreen
} from "../../src/features/room/components.js";
import { addMember, buildResults, createDemoRoom, submitLocalVote } from "../../src/features/room/demoRoom.js";
import type { ClientRoom } from "../../src/features/room/types.js";

const noop = (): void => undefined;

const render = (element: React.ReactElement): string => renderToStaticMarkup(element);

const makeReadyRoom = (): ClientRoom => {
  const base = createDemoRoom("Room test", "Nabil");
  const withAlice = addMember(base, "Alice").room;
  const withInes = addMember(withAlice, "Ines").room;
  return addMember(withInes, "Sami").room;
};

describe("frontend room rendering", () => {
  it("renders the mobile landing with one primary create action", () => {
    const html = render(
      <RoomFrame stateLabel="room privee">
        <LandingScreen onCreate={noop} onJoin={noop} />
      </RoomFrame>
    );

    assert.match(html, /Qui dans le groupe/);
    assert.match(html, /Creer une room/);
    assert.match(html, /Rejoindre/);
  });

  it("renders waiting state with disabled vote until the participant threshold", () => {
    const room = createDemoRoom("Room test", "Nabil");
    const html = render(
      <WaitingScreen
        room={room}
        isRealtimeReady={false}
        inviteUrl="/room/demo"
        onInviteShare={noop}
        onStartVote={noop}
      />
    );

    assert.match(html, /en attente/);
    assert.match(html, /3 personnes encore/);
    assert.match(html, /disabled/);
    assert.match(html, /Synchro locale/);
    assert.match(html, /Invitation/);
  });

  it("renders vote progress and keeps submit disabled until a member is selected", () => {
    const room = makeReadyRoom();
    const html = render(
      <VoteScreen room={room} currentPromptIndex={0} selectedToken="" onSelect={noop} onSubmit={noop} />
    );

    assert.match(html, /Questions 1\/4/);
    assert.match(html, /Qui a le rire le plus contagieux/);
    assert.match(html, /disabled/);
  });

  it("renders reveal result card without internal ids", () => {
    const room = makeReadyRoom();
    const candidate = room.members.find((member) => member.pseudo === "Ines");
    assert(candidate !== undefined);
    const voted = submitLocalVote(room, room.members[0]?.memberToken ?? "", {
      promptKey: "best-01",
      candidateMemberToken: candidate.memberToken
    });
    const results = buildResults(voted);
    const html = render(
      <RevealScreen
        room={{ ...voted, status: "revealed" }}
        results={results}
        fallbackShare={null}
        showInstallCoachmark={false}
        onDownload={noop}
        onShare={noop}
        onClone={noop}
        onDismissInstallCoachmark={noop}
      />
    );

    assert.match(html, /Carte de resultat/);
    assert.match(html, /Ines/);
    assert.doesNotMatch(html, /roomId|ownerMemberId| id=/);
  });

  it("renders fallback share links and install coachmark", () => {
    const room = makeReadyRoom();
    const html = render(
      <RevealScreen
        room={room}
        results={buildResults(room)}
        fallbackShare={{
          kind: "fallback",
          copied: true,
          copyText: "http://127.0.0.1:3000/room/room_demo",
          links: [
            { label: "WhatsApp", href: "https://wa.me/?text=demo" },
            { label: "Telegram", href: "https://t.me/share/url?url=demo" }
          ]
        }}
        showInstallCoachmark={true}
        onDownload={noop}
        onShare={noop}
        onClone={noop}
        onDismissInstallCoachmark={noop}
      />
    );

    assert.match(html, /WhatsApp/);
    assert.match(html, /Telegram/);
    assert.match(html, /Ajouter a l&#x27;ecran d&#x27;accueil/);
  });
});
