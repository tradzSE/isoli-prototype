import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { sendMessageSchema } from '@isoli/shared';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { assertClaimParticipant, createClaimMessage } from '../services/message.service';
import { verifyAccessToken } from '../utils/crypto';

let ioInstance: Server | null = null;

export function getIO(): Server | null {
  return ioInstance;
}

export function initSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOriginsList,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const authToken =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token
          : typeof socket.handshake.headers.authorization === 'string' &&
              socket.handshake.headers.authorization.startsWith('Bearer ')
            ? socket.handshake.headers.authorization.slice(7).trim()
            : null;

      if (!authToken) {
        return next(new Error('UNAUTHORIZED'));
      }

      const payload = verifyAccessToken(authToken);
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, status: true, emailVerifiedAt: true },
      });

      if (!user || !user.emailVerifiedAt || user.status === 'SUSPENDED') {
        return next(new Error('UNAUTHORIZED'));
      }

      socket.data.userId = user.id;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;

    socket.on('claim:join', async (claimId: string, ack?: (res: { ok: boolean; error?: string }) => void) => {
      try {
        await assertClaimParticipant(claimId, userId);
        await socket.join(`claim:${claimId}`);
        ack?.({ ok: true });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'Forbidden' });
      }
    });

    socket.on('claim:leave', async (claimId: string) => {
      await socket.leave(`claim:${claimId}`);
    });

    socket.on('typing:start', (claimId: string) => {
      if (socket.rooms.has(`claim:${claimId}`)) {
        socket.to(`claim:${claimId}`).emit('typing:update', {
          claimId,
          userId,
          isTyping: true,
        });
      }
    });

    socket.on('typing:stop', (claimId: string) => {
      if (socket.rooms.has(`claim:${claimId}`)) {
        socket.to(`claim:${claimId}`).emit('typing:update', {
          claimId,
          userId,
          isTyping: false,
        });
      }
    });

    socket.on(
      'message:send',
      async (
        payload: { claimId: string; content: string },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        try {
          const parsed = sendMessageSchema.parse({ content: payload?.content });
          const message = await createClaimMessage(payload.claimId, userId, parsed.content);
          io.to(`claim:${payload.claimId}`).emit('message:new', message);
          ack?.({ ok: true });
        } catch (err) {
          ack?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to send' });
        }
      }
    );
  });

  ioInstance = io;
  return io;
}
