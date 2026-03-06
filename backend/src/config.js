export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  database: {
    host: process.env.PG_HOST || 'localhost',
    port: parseInt(process.env.PG_PORT || '5432', 10),
    user: process.env.PG_USER || 'therapy',
    password: process.env.PG_PASSWORD || 'therapy_dev_2025',
    database: process.env.PG_DATABASE || 'therapy_booking',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
  },

  session: {
    secret: process.env.SESSION_SECRET || 'therapy-booking-secret-2025',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },

  // 预约锁定超时 (分钟) - 超时自动释放 Reserved
  reservationTimeoutMinutes: 10,

  // Buffer 时间 (分钟) - 预约间隙
  bufferMinutes: 15,

  email: {
    host: process.env.SMTP_HOST || 'smtp.ethereal.email',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'noreply@therapy-booking.example.com',
  },

  appUrl: process.env.APP_URL || 'http://localhost:3000',
  apiUrl: process.env.API_URL || 'http://localhost:4000',
};
