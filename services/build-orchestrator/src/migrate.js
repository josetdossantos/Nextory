import pg from "pg";
import {PostgresBuildStore} from "./postgres-store.js";
import {PostgresNativeExecutionStore} from "./native-execution-store.js";
if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL is required for migrations.");
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==="true"?{rejectUnauthorized:true}:undefined,max:2});
try{
 await new PostgresBuildStore(pool).migrate();
 await new PostgresNativeExecutionStore(pool).migrate();
 process.stdout.write("NEXORA Build Orchestrator database migration completed.\n");
}finally{await pool.end();}
