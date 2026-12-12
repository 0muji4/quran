import { readFileSync } from 'fs';
import path from 'path';
import express, { type Response } from 'express';
import cors from 'cors';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { createYoga } from 'graphql-yoga';
import { authMiddleware, authRouter, buildContext, type AuthedRequest } from '../auth/index.js';
import { graphqlHttpStatusPlugin } from '../graphql/httpStatus.js';
import { resolvers } from '../graphql/index.js';
import { meRouter } from '../me/index.js';
import { rscRouter, restRouter } from '../rest/index.js';
import { otelMiddleware } from '../telemetry/index.js';

// The schema lives at the repo root; cwd is the root or apps/bff.
const projectRoot = process.cwd().endsWith('apps/bff')
  ? path.resolve(process.cwd(), '../..')
  : process.cwd();
const schemaPath = path.resolve(projectRoot, 'schemas/graphql/schema.graphql');
const typeDefs = readFileSync(schemaPath, 'utf8');

export const schema = makeExecutableSchema({ typeDefs, resolvers });

export const createApp = () => {
  const app = express();

  // First, so every request is traced.
  app.use(otelMiddleware);

  app.use(
    cors({
      origin: process.env.WEB_URL || 'http://localhost:3000',
      credentials: true
    })
  );
  app.use(express.json());
  app.use(authMiddleware);

  app.get('/healthz', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(authRouter);
  app.use(restRouter);
  app.use(meRouter);
  const yoga = createYoga<{ req: AuthedRequest; res: Response }>({
    schema,
    context: ({ req }) => buildContext(req),
    // Express already applies CORS, and nothing here takes file uploads.
    cors: false,
    multipart: false,
    landingPage: false,
    plugins: [graphqlHttpStatusPlugin()]
  });
  app.use(yoga.graphqlEndpoint, (req: AuthedRequest, res) => {
    void yoga(req, res);
  });

  app.use('/rsc', rscRouter);

  return app;
};
