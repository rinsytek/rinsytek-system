import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { errorHandler, notFound } from './middleware/errorHandler';
import { authRouter } from './routes/auth.routes';
import { quoteRouter } from './routes/quote.routes';
import { clientRouter } from './routes/client.routes';
import { driveRouter } from './routes/drive.routes';
import { dashboardRouter } from './routes/dashboard.routes';
import { billingRouter } from './routes/billing.routes';
import { companyRouter } from './routes/company.routes';

const app = express();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
});

app.use(helmet());
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(limiter);

app.get('/api/health', (_req, res) => {
  res.json({ success: true, status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/quotes', quoteRouter);
app.use('/api/clients', clientRouter);
app.use('/api/drive', driveRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/billing', billingRouter);
app.use('/api/company', companyRouter);

app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`🚀 API listening on http://localhost:${config.port}`);
    console.log(`   Health check: http://localhost:${config.port}/api/health`);
  });
}

export default app;
