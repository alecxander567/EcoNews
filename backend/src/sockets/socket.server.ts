import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';

import { corsOrigins, env } from '../config/env';
import { logger } from '../infrastructure/logging/logger';
import { verifyAccessToken } from '../modules/auth/auth.security';
import { usersService } from '../modules/users/users.service';
import { registerMessagingHandlers } from './messaging.socket';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  MessagingSocketData,
} from './messaging.events';

type MessagingServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  MessagingSocketData
>;

/**
 * Socket.IO is a delivery mechanism, not the source of truth. Every connection
 * is authenticated with the same access token as REST, and every handler
 * authorizes the conversation against live database state.
 */
export function createSocketServer(httpServer: HttpServer): MessagingServer {
  const io: MessagingServer = new Server(httpServer, {
    cors: {
      origin: corsOrigins,
      credentials: env.CORS_ORIGIN !== '*',
    },
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;

    if (typeof token !== 'string' || token.length === 0) {
      next(new Error('UNAUTHORIZED'));
      return;
    }

    const payload = verifyAccessToken(token);

    if (!payload) {
      next(new Error('UNAUTHORIZED'));
      return;
    }

    try {
      const user = await usersService.getAuthenticatedUser(payload.userId);

      socket.data.userId = user.id;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    logger.info('Socket connected', { userId: socket.data.userId });
    registerMessagingHandlers(io, socket);

    socket.on('disconnect', (reason) => {
      logger.info('Socket disconnected', { userId: socket.data.userId, reason });
    });
  });

  return io;
}
