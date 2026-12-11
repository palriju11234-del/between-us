import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export type ReactionEmoji = "😂" | "😳" | "🔥" | "❤️";

export interface EphemeralReaction {
  id: string;
  emoji: ReactionEmoji;
  fromPlayerId: string;
}

export interface LobbyRealtimeHandle {
  notifyRoomUpdated: () => Promise<void>;
  sendReaction: (emoji: ReactionEmoji) => Promise<void>;
  unsubscribe: () => void;
}

/**
 * Subscribes to a room's Supabase Realtime Presence + Broadcast channel.
 * Realtime messages act as notifications only; callers re-fetch authoritative state.
 */
export function subscribeToRoomLobby(params: {
  roomId: string;
  playerId: string;
  onRoomUpdate: () => void;
  onPresenceChange: (onlinePlayerIds: Set<string>) => void;
  onReaction?: (reaction: EphemeralReaction) => void;
}): LobbyRealtimeHandle {
  const supabase = getSupabaseBrowserClient();
  const channelName = `room:${params.roomId}`;

  // Remove any stale channel with the same topic (e.g. from React Strict Mode double-mount)
  // before attaching .on() callbacks, since Supabase forbids .on() after .subscribe().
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
    .on("broadcast", { event: "room_updated" }, () => {
      params.onRoomUpdate();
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
      params.onRoomUpdate();
    })
    .on("presence", { event: "leave" }, () => {
      emitPresence();
      params.onRoomUpdate();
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
    notifyRoomUpdated: async () => {
      await channel.send({
        type: "broadcast",
        event: "room_updated",
        payload: { by: params.playerId, at: Date.now() },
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
      // Remove synchronously so React Strict Mode remount gets a clean channel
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
            payload: { by: playerId, at: Date.now() },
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
