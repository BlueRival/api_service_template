import dotenv from 'dotenv';

// Load environment variables from a .env file before anything else.
dotenv.config({
  path: process.env.APP_ENV_FILE ?? '.env',
  override: true,
});

