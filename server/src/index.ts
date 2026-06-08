import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { ZodError } from 'zod';
import { router } from './routes';
import { merchantRouter } from './merchantRoutes';
import { adminRouter } from './adminRoutes';

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/merchant', merchantRouter);
app.use('/api/admin', adminRouter);
app.use('/api', router);

// Central error handler.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Validation failed', details: err.issues });
  }
  const status = (err as any)?.status ?? 500;
  const message = (err as any)?.message ?? 'Internal server error';
  if (status >= 500) console.error(err);
  res.status(status).json({ error: message });
});

const PORT = Number(process.env.PORT ?? 4000);
app.listen(PORT, () => {
  console.log(`\n  Yaser BNPL API → http://localhost:${PORT}/api\n`);
});
