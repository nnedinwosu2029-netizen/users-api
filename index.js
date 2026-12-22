/*import stuff we need*/
import "dotenv/config"; /*reads and copies each .env value into process.env (process.env is where backend can access .env)*/
import express from "express" /*the framework for defining API routes*/
import cors from "cors" /*allows React app (different port/server/address) call this API formt he browser */
import { Pool } from "pg" /*the library that lets Node (which hosts/runs Express) talk to Postgres */




/*code that runs on every request (before the routes)*/
const app = express(); /*creates your server application. Routes get attached to app*/
app.use(cors()); /*adds the permission cross-server request*/
app.use(express.json()); /*lets the server read JSON sent in a request body (so only needed for POST and PUT)*/

/*pool keeps a few connections to the database open, so each request doesn't have to reconnect from scratch (only understands raw SQL strings (like pool.query("SELECT * FROM users")).*/
const pool = new Pool ({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }, /*connect using encryption (Render Postgres requires encrypted connections)*/
}) /*read from .env file*/


/*Route #1: When a GET (method) request arrives at /users (path), run this function (req = what the client sent, res = what we send back).*/
app.get("/users", async (req, res) => {
try {
    const result = await pool.query('SELECT id, first_name AS "firstName", last_name AS "lastName", email, major, profile_picture AS "profilePicture", graduation_year AS "graduationYear", school, bio, interests, spotify_connected AS "spotifyConnected", top_artists AS "topArtists" FROM users'); /*run SELECT * FROM users*/
    res.json(result.rows) /*send result back to client as JSON array ( grab "rows", the part with the actual data)*/

} catch(error){
    console.error("Failed to fetch users:", error); /*log the error*/
    res.status(500).json({message: "Internal server error"}); /*send a 500 error response so the client/browser isn't left waiting forever*/
    }
});




/*Route #2*/

/*Route #3*/

/*Route #4*/





/*Use PORT from the .env (enviroment) if one is set. Otherwise, use 3000.*/
const PORT = process.env.PORT || 3000;
/*starts the server and keeps it waiting for reuests (keeps Node running Express)*/
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));