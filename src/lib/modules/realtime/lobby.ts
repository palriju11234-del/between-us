import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { SharedSanitizedRoomState } from "@/lib/supabase/types";

export type ReactionEmoji = "😂" | "😳" | "🔥" | "❤️";

export interface EphemeralReaction {
  id: string;
  emoji: ReactionEmoji;
  fromPlayerId: string;
}

export interface LobbyRealtimeHandle {
  notifyRoomUpdated: (sharedState?: SharedSanitizedRoomState) => Promise<void>;
  sendReaction: (emoji: ReactionEmoji) => Promise<void>;
  unsubscribe: () => void;
}

/**
 * Subscribes to a room's Supabase Realtime Presence + Broadcast channel.
 * Broadcasts carry sanitized SharedSanitizedRoomState so receiving clients
 * update immediately without an extra GET /api/rooms/state round-trip.
 */
export function subscribeToRoomLobby(params: {
  roomId: string;
  playerId: string;
  onRoomUpdate: (sharedState?: SharedSanitizedRoomState) => void;
  onPresenceChange: (onlinePlayerIds: Set<string>) => void;
  onReaction?: (reaction: EphemeralReaction) => void;
}): LobbyRealtimeHandle {
  const supabase = getSupabaseBrowserClient();
  const channelName = `room:${params.roomId}`;

  const existing = supabase
    .getChannels()
    .find((ch) => ch.topic === `realtime:${channelName}`);
  if (existing) {
    void supabase.removeChannel(existing);
  }

  const channel = supabase.channel(channelName, {
    config: {
      presence: {
        key: params.playerId,
      },
    },
  });

  const emitPresence = () => {
    const state = channel.presenceState();
    const online = new Set<string>(Object.keys(state));
    params.onPresenceChange(online);
  };

  channel
    .on("broadcast", { event: "room_updated" }, ({ payload }) => {
      const p = payload as { state?: SharedSanitizedRoomState } | undefined;
      params.onRoomUpdate(p?.state);
    })
    .on("broadcast", { event: "reaction" }, ({ payload }) => {
      if (!params.onReaction || !payload) return;
      const p = payload as Partial<EphemeralReaction>;
      if (
        typeof p.emoji === "string" &&
        typeof p.fromPlayerId === "string" &&
        typeof p.id === "string"
      ) {
        params.onReaction({
          id: p.id,
          emoji: p.emoji as ReactionEmoji,
          fromPlayerId: p.fromPlayerId,
        });
      }
    })
    .on("presence", { event: "sync" }, () => {
      emitPresence();
    })
    .on("presence", { event: "join" }, () => {
      emitPresence();
    })
    .on("presence", { event: "leave" }, () => {
      emitPresence();
    })
    .subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({
          player_id: params.playerId,
          online_at: new Date().toISOString(),
        });
      }
    });

  return {
    notifyRoomUpdated: async (sharedState?: SharedSanitizedRoomState) => {
      await channel.send({
        type: "broadcast",
        event: "room_updated",
        payload: {
          by: params.playerId,
          at: Date.now(),
          state: sharedState,
        },
      });
    },
    sendReaction: async (emoji: ReactionEmoji) => {
      const id = `${params.playerId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await channel.send({
        type: "broadcast",
        event: "reaction",
        payload: {
          id,
          emoji,
          fromPlayerId: params.playerId,
        } satisfies EphemeralReaction,
      });
    },
    unsubscribe: () => {
      void supabase.removeChannel(channel);
    },
  };
}

/**
 * One-shot broadcast helper used right after joining a room before navigating to /lobby.
 */
export async function broadcastRoomUpdatedOnce(
  roomId: string,
  playerId: string,
  sharedState?: SharedSanitizedRoomState,
): Promise<void> {
  try {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase.channel(`room:${roomId}`);
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, 1200);
      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timeout);
          await channel.send({
            type: "broadcast",
            event: "room_updated",
            payload: { by: playerId, at: Date.now(), state: sharedState },
          });
          resolve();
        }
      });
    });
    await supabase.removeChannel(channel);
  } catch {
    // Non-fatal: lobby presence sync & visibilitychange also refresh state
  }
}
