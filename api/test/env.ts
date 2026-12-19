import { config } from 'dotenv';

// Tests run in their own Postgres schema so they never touch real data.
export function loadTestEnv() {
  config({ quiet: true });
  const url = new URL(process.env.DATABASE_URL ?? 'postgresql://nominull:nominull@localhost:5432/nominull');
  url.searchParams.set('schema', 'nominull_test');
  process.env.DATABASE_URL = url.toString();
  process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-0000';
  process.env.ALLOW_SIGNUP = 'false';
  process.env.COOKIE_SECURE = 'false';
  delete process.env.AI_API_KEY;
}
