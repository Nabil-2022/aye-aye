"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreateRoomScreen,
  JoinRoomScreen,
  LandingScreen,
  RevealScreen,
  RoomFrame,
  VoteScreen,
  WaitingScreen
} from "./components";
import {
  addMember,
  buildResults,
  createDemoJoinRoom,
  createDemoRoom,
  loadClientRoom,
  revealLocalRoom,
  saveClientRoom,
  submitLocalVote
} from "./demoRoom";
import { useRoomRealtime } from "./useRoomRealtime";
import { trackAnalyticsEvent } from "./analytics";
import { buildResultShareText, downloadResultCard, createResultCardAsset } from "./resultCard";
import { shareOrFallback, type ShareFallbackState } from "./share";
import type { ClientRoom, InitialMode, RealtimeRoomEvent, RoomPhase } from "./types";

type RoomAppProps = {
  initialMode: InitialMode;
  initialInviteToken?: string;
};

export function RoomApp({ initialMode, initialInviteToken = "" }: RoomAppProps) {
  const [phase, setPhase] = useState<RoomPhase>(initialMode);
  const [room, setRoom] = useState<ClientRoom | null>(null);
  const [currentMemberToken, setCurrentMemberToken] = useState("");
  const [currentPromptIndex, setCurrentPromptIndex] = useState(0);
  const [selectedToken, setSelectedToken] = useState("");
  const [fallbackShare, setFallbackShare] = useState<ShareFallbackState | null>(null);
  const [showInstallCoachmark, setShowInstallCoachmark] = useState(false);

  const handleRealtimeEvent = useCallback((event: RealtimeRoomEvent) => {
    setRoom(event.room);
    if (event.room.status === "revealed") {
      setPhase("reveal");
    }
  }, []);

  const { isRealtimeReady, publish } = useRoomRealtime({
    room,
    onRoomEvent: handleRealtimeEvent
  });

  useEffect(() => {
    if (initialMode === "join" && initialInviteToken.length > 0) {
      trackAnalyticsEvent("invite_opened", { roomToken: initialInviteToken });
    }
  }, [initialInviteToken, initialMode]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
        console.error("Service worker registration failed.", error);
      });
    }

    const handleInstallPrompt = () => {
      trackAnalyticsEvent("install_prompt_shown", { method: "browser_prompt" });
    };

    const handleInstalled = () => {
      trackAnalyticsEvent("installed", { method: "appinstalled" });
    };

    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const stateLabel = useMemo(() => {
    if (phase === "waiting") {
      return "en attente";
    }

    if (phase === "vote") {
      return "vote";
    }

    if (phase === "reveal") {
      return "revelation";
    }

    return "room privee";
  }, [phase]);

  const handleCreate = (title: string, pseudo: string) => {
    const nextRoom = createDemoRoom(title, pseudo);
    const owner = nextRoom.members[0];
    setRoom(nextRoom);
    saveClientRoom(nextRoom);
    setCurrentMemberToken(owner?.memberToken ?? "");
    setPhase("waiting");
    trackAnalyticsEvent("room_created", { roomToken: nextRoom.inviteToken });
  };

  const handleJoin = (tokenOrLink: string, pseudo: string) => {
    const token = tokenOrLink.includes("/") ? tokenOrLink.split("/").filter(Boolean).at(-1) ?? tokenOrLink : tokenOrLink;
    const baseRoom = room ?? loadClientRoom(token) ?? createDemoJoinRoom(token);
    const joined = addMember(baseRoom, pseudo);
    setRoom(joined.room);
    saveClientRoom(joined.room);
    setCurrentMemberToken(joined.member.memberToken);
    setPhase(joined.room.status === "vote" ? "vote" : "waiting");
    trackAnalyticsEvent("user_joined", { roomToken: joined.room.inviteToken });
    void publish({ type: "member_joined", room: joined.room });
  };

  const handleStartVote = () => {
    if (room === null) {
      return;
    }

    const nextRoom: ClientRoom = { ...room, status: "vote" };
    setRoom(nextRoom);
    saveClientRoom(nextRoom);
    setPhase("vote");
  };

  const handleSubmitVote = () => {
    if (room === null || selectedToken.length === 0) {
      return;
    }

    const prompt = room.prompts[currentPromptIndex];
    if (prompt === undefined) {
      return;
    }

    const nextRoom = submitLocalVote(room, currentMemberToken, {
      promptKey: prompt.key,
      candidateMemberToken: selectedToken
    });
    setSelectedToken("");
    setRoom(nextRoom);
    saveClientRoom(nextRoom);
    trackAnalyticsEvent("vote_submitted", {
      roomToken: nextRoom.inviteToken,
      promptKey: prompt.key
    });
    void publish({ type: "vote_submitted", room: nextRoom });

    if (currentPromptIndex + 1 >= nextRoom.prompts.length) {
      const revealed = revealLocalRoom(nextRoom);
      setRoom(revealed);
      saveClientRoom(revealed);
      setPhase("reveal");
      trackAnalyticsEvent("reveal_seen", { roomToken: revealed.inviteToken });
      setShowInstallCoachmark(shouldShowInstallCoachmark());
      void publish({ type: "room_revealed", room: revealed });
      return;
    }

    setCurrentPromptIndex((index) => index + 1);
  };

  const handleDownload = () => {
    if (room === null) {
      return;
    }

    const result = buildResults(room)[0];
    if (result === undefined) {
      return;
    }

    downloadResultCard(result).catch((error: unknown) => {
      console.error("Result card download failed.", error);
    });
  };

  const handleInviteShare = () => {
    if (room === null) {
      return;
    }

    const inviteUrl = getRoomUrl(room.inviteToken);
    navigator.clipboard.writeText(inviteUrl).catch((error: unknown) => {
      console.error("Invite link copy failed.", error);
    });
    trackAnalyticsEvent("invite_shared", {
      roomToken: room.inviteToken,
      method: "clipboard"
    });
  };

  const handleShare = () => {
    if (room === null) {
      return;
    }

    const result = buildResults(room)[0];
    if (result === undefined) {
      return;
    }

    trackAnalyticsEvent("share_clicked", {
      roomToken: room.inviteToken,
      supported: typeof navigator.share === "function"
    });

    const url = getRoomUrl(room.inviteToken);

    createResultCardAsset(result)
      .then((asset) =>
        {
          const request = {
            title: asset.title,
            text: buildResultShareText(result),
            url
          };

          return shareOrFallback(
            asset.file === undefined ? request : { ...request, file: asset.file },
            { navigatorRef: navigator }
          );
        }
      )
      .then((shareResult) => {
        if (shareResult.kind === "fallback") {
          setFallbackShare(shareResult);
          if (shareResult.copied) {
            trackAnalyticsEvent("share_completed", {
              roomToken: room.inviteToken,
              method: "clipboard"
            });
            trackAnalyticsEvent("result_shared", {
              roomToken: room.inviteToken,
              method: "clipboard"
            });
          }
          return;
        }

        setFallbackShare(null);
        trackAnalyticsEvent("share_completed", {
          roomToken: room.inviteToken,
          method: shareResult.method
        });
        trackAnalyticsEvent("result_shared", {
          roomToken: room.inviteToken,
          method: shareResult.method
        });
      })
      .catch((error: unknown) => {
        console.error("Share flow failed; reveal remains available.", error);
        setFallbackShare({
          kind: "fallback",
          copyText: url,
          copied: false,
          links: [
            { label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(url)}` },
            { label: "Telegram", href: `https://t.me/share/url?url=${encodeURIComponent(url)}` }
          ]
        });
      });
  };

  const handleClone = () => {
    setRoom(null);
    setCurrentPromptIndex(0);
    setSelectedToken("");
    setFallbackShare(null);
    setPhase("create");
  };

  return (
    <RoomFrame stateLabel={stateLabel}>
      {phase === "landing" ? <LandingScreen onCreate={() => setPhase("create")} onJoin={() => setPhase("join")} /> : null}
      {phase === "create" ? <CreateRoomScreen onSubmit={handleCreate} onBack={() => setPhase("landing")} /> : null}
      {phase === "join" ? (
        <JoinRoomScreen inviteToken={initialInviteToken} onSubmit={handleJoin} onBack={() => setPhase("landing")} />
      ) : null}
      {phase === "waiting" && room !== null ? (
        <WaitingScreen
          room={room}
          isRealtimeReady={isRealtimeReady}
          inviteUrl={getRoomUrl(room.inviteToken)}
          onInviteShare={handleInviteShare}
          onStartVote={handleStartVote}
        />
      ) : null}
      {phase === "vote" && room !== null ? (
        <VoteScreen
          room={room}
          currentPromptIndex={currentPromptIndex}
          selectedToken={selectedToken}
          onSelect={setSelectedToken}
          onSubmit={handleSubmitVote}
        />
      ) : null}
      {phase === "reveal" && room !== null ? (
        <RevealScreen
          room={room}
          results={buildResults(room)}
          fallbackShare={fallbackShare}
          showInstallCoachmark={showInstallCoachmark}
          onDownload={handleDownload}
          onShare={handleShare}
          onClone={handleClone}
          onDismissInstallCoachmark={() => setShowInstallCoachmark(false)}
        />
      ) : null}
    </RoomFrame>
  );
}

const getRoomUrl = (inviteToken: string): string => {
  if (typeof window === "undefined") {
    return `/room/${inviteToken}`;
  }

  return `${window.location.origin}/room/${inviteToken}`;
};

const shouldShowInstallCoachmark = (): boolean => {
  if (typeof window === "undefined") {
    return false;
  }

  const key = "ayeaye.installCoachmarkShown";
  if (window.localStorage.getItem(key) === "true") {
    return false;
  }

  const isIphone = /iPhone|iPad|iPod/.test(window.navigator.userAgent);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches;
  if (!isIphone || isStandalone) {
    return false;
  }

  window.localStorage.setItem(key, "true");
  trackAnalyticsEvent("install_prompt_shown", { method: "ios_coachmark" });
  return true;
};
