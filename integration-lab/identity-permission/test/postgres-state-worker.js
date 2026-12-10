import { Pool } from "pg";
import { PostgresAuthorizationStore } from "../src/postgres-authorization-store.js";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const store = new PostgresAuthorizationStore(pool);
try {
  const [principalRevoked, grantActive] = await Promise.all([
    store.isPrincipalRevoked(process.argv[2], process.argv[3]),
    store.isGrantActive(process.argv[2], process.argv[4])
  ]);
  process.stdout.write(JSON.stringify({ principalRevoked, grantActive }));
} finally {
  await store.close();
}
