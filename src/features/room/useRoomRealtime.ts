"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getBrowserSupabaseClient } from "./supabaseClient";
import type { RoomRealtimeChannel } from "./supabaseClient";
import type { ClientRoom, RealtimeRoomEvent } from "./types";

type UseRoomRealtimeOptions = {
  room: ClientRoom | null;
  onRoomEvent: (event: RealtimeRoomEvent) => void;
};

type UseRoomRealtimeResult = {
  isRealtimeReady: boolean;
  publish: (event: RealtimeRoomEvent) => Promise<void>;
};

export const useRoomRealtime = ({ room, onRoomEvent }: UseRoomRealtimeOptions): UseRoomRealtimeResult => {
  const [isRealtimeReady, setIsRealtimeReady] = useState(false);
  const supabase = useMemo(() => getBrowserSupabaseClient(), []);
  const channelRef = useRef<RoomRealtimeChannel | null>(null);

  useEffect(() => {
    if (supabase === null || room === null) {
      setIsRealtimeReady(false);
      return;
    }

    const channel = supabase.channel(`room:${room.inviteToken}`, {
      config: {
        broadcast: { self: false }
      }
    });
    channelRef.current = channel;

    channel.on("broadcast", { event: "room_event" }, ({ payload }: { payload: RealtimeRoomEvent }) => {
      onRoomEvent(payload);
    });

    channel.subscribe((status) => {
      setIsRealtimeReady(status === "SUBSCRIBED");
    });

    return () => {
      setIsRealtimeReady(false);
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [onRoomEvent, room, supabase]);

  const publish = async (event: RealtimeRoomEvent): Promise<void> => {
    if (supabase === null || room === null || channelRef.current === null) {
      return;
    }

    await channelRef.current.send({
      type: "broadcast",
      event: "room_event",
      payload: event
    });
  };

  return { isRealtimeReady, publish };
};
