import express from 'express';
import cors from 'cors';
import session from 'express-session';
import { config } from './config.js';
import appointmentsRouter from './routes/appointments.js';
import servicesRouter from './routes/services.js';
import therapistsRouter from './routes/therapists.js';
import dashboardRouter from './routes/dashboard.js';
import { startScheduler } from './scripts/scheduler.js';

const app = express();

app.use(cors({ origin: config.appUrl || true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: config.session.secret,
    resave: false,
    saveUninitialized: false,
    cookie: { secure: config.nodeEnv === 'production', maxAge: config.session.maxAge },
  })
);

app.use('/api/services', servicesRouter);
app.use('/api/therapists', therapistsRouter);
app.use('/api/appointments', appointmentsRouter);
app.use('/api/dashboard', dashboardRouter);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

startScheduler();

app.listen(config.port, () => {
  console.log(`Therapy Booking API: http://localhost:${config.port}`);
});
