import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

export const getBrowserSupabaseClient = (): SupabaseClient | null => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url === undefined || anonKey === undefined || url.length === 0 || anonKey.length === 0) {
    return null;
  }

  browserClient ??= createClient(url, anonKey);
  return browserClient;
};

export type RoomRealtimeChannel = RealtimeChannel;
