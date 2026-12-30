/*creates the two database connections: supabase and pg*/

import "dotenv/config"; /*pulls one thing, Pool, out of the pg library, like destructuring*/
import { Pool } from "pg"; /*the library that lets Node (which hosts/runs Express) talk to Postgres */
import { createClient } from '@supabase/supabase-js';  /*the function from Supabase's library that sets up a connection to frontrow*/

/*normal client/connection - for regular operations*/
export const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY ); /*imports supabase functions -> lets the API query the database without writing raw SQL*/

/*pool keeps a few connections to the database open, so each request doesn't have to reconnect from scratch (only understands raw SQL strings (like pool.query("SELECT * FROM users")).*/
export const pool = new Pool ({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }, /*means "you passed, carry on" -> connect using encryption (Render Postgres requires encrypted connections)*/
}); /*read from .env file*/

