import { io, type Socket } from "socket.io-client";

import { env } from "../../config/env";

/** Socket.IO shares the API origin; the REST path suffix is not part of it. */
function realtimeUrl(): string {
  return env.apiUrl.replace(/\/api\/v1\/?$/, "");
}

/**
 * The access token lives in memory and is sent in the handshake only. The
 * server re-validates the account and every conversation authorization.
 */
export function createRealtimeSocket(accessToken: string): Socket {
  return io(realtimeUrl(), {
    auth: { token: accessToken },
    transports: ["websocket"],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  });
}
