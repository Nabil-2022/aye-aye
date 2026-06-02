"use client";

import { use } from "react";
import { RoomApp } from "../../../src/features/room/RoomApp";

type RoomPageProps = {
  params: Promise<{
    inviteToken: string;
  }>;
};

export default function RoomPage({ params }: RoomPageProps) {
  const { inviteToken } = use(params);
  return <RoomApp initialMode="join" initialInviteToken={inviteToken} />;
}
