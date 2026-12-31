import cors from 'cors';
import express, { type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as helmetNs from 'helmet';
import { serverEnv } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiRouter } from './routes/index.js';

type HelmetFactory = (options?: Readonly<helmetNs.HelmetOptions>) => RequestHandler;

/** Resolve Helmet callable safely across both ESM NodeNext and CJS/Vercel TypeScript builds. */
function resolveHelmet(): HelmetFactory {
  if (typeof helmetNs === 'function') {
    return helmetNs as unknown as HelmetFactory;
  }
  return helmetNs.default as unknown as HelmetFactory;
}

export function createApp() {
  const app = express();
  const helmet = resolveHelmet();

  app.set('trust proxy', 1);

  app.use(helmet());

  const allowedOrigins = [
    ...serverEnv.CLIENT_ORIGIN.split(','),
    serverEnv.APP_URL || '',
    serverEnv.VITE_APP_URL || '',
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '',
  ]
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      const host = req.headers.host;
      const sameHostOrigins = host ? [`https://${host}`, `http://${host}`] : [];

      if (!origin || allowedOrigins.includes(origin) || sameHostOrigins.includes(origin)) {
        callback(null, { origin: true, credentials: true });
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    })
  );

  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests, please try again later.',
        },
      },
    })
  );

  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
