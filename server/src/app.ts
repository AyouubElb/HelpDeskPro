import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Request } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { z } from 'zod';
import { env } from './config/env.js';
import { openApiDocument } from './docs/openapi.js';
import { errorHandler, notFoundHandler } from './middlewares/error.js';
import { originCheck } from './middlewares/origin-check.js';
import { requestId } from './middlewares/request-id.js';
import { apiRouter } from './routes.js';

// The UI displays API messages as is, validation messages included.
z.config(z.locales.fr());

morgan.token<Request>('id', (req) => req.id);
const logFormat =
  env.NODE_ENV === 'production'
    ? '[:id] :remote-addr - :remote-user [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent"'
    : '[:id] :method :url :status :response-time ms';

export const app = express();

if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use(requestId);
app.use(
  helmet({
    // Swagger UI is served over plain HTTP locally and in Docker.
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  }),
);
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
if (env.NODE_ENV !== 'test') app.use(morgan(logFormat));
app.use(express.json({ limit: '50kb' }));
app.use(cookieParser());
app.use(originCheck);

app.get('/api/docs.json', (_req, res) => {
  res.json(openApiDocument);
});
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument, { customSiteTitle: 'HelpDeskPro API' }));
app.use('/api', apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);
