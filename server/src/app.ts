import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { requireAuth } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import { adminRouter } from './routes/admin.routes';
import { authRouter } from './routes/auth.routes';
import { categoryRouter } from './routes/category.routes';
import { claimRouter } from './routes/claim.routes';
import { configRouter } from './routes/config.routes';
import { handoverRouter } from './routes/handover.routes';
import { healthRouter } from './routes/health.routes';
import { itemTagRouter } from './routes/itemTag.routes';
import { messageRouter } from './routes/message.routes';
import { moderationRouter } from './routes/moderation.routes';
import { notificationRouter } from './routes/notification.routes';
import { reportRouter } from './routes/report.routes';
import { uploadRouter } from './routes/upload.routes';
import { userRouter } from './routes/user.routes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: env.corsOriginsList,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/users', userRouter);
  app.use('/api/categories', categoryRouter);
  app.use('/api/config', configRouter);
  app.use('/api/reports', reportRouter);
  app.use('/api/claims', requireAuth, claimRouter, messageRouter);
  app.use('/api/handovers', handoverRouter);
  app.use('/api/tags', itemTagRouter);
  app.use('/api/notifications', notificationRouter);
  app.use('/api/moderation', moderationRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/uploads', uploadRouter);

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Endpoint not found',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
