import { Pool } from "pg";
import { PostgresAuthorizationStore } from "../src/postgres-authorization-store.js";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const store = new PostgresAuthorizationStore(pool);
try {
  const result = await store.consumeApproval({
    tenantId: process.argv[2],
    approvalId: process.argv[3],
    operationDigest: process.argv[4]
  });
  process.stdout.write(JSON.stringify({ consumed: Boolean(result) }));
} finally {
  await store.close();
}
