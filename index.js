/*import stuff we need*/
import "dotenv/config"; /*reads and copies each .env value into process.env (process.env is where backend can access .env)*/
import express from "express" /*the framework for defining API routes*/
import cors from "cors" /*allows React app (different port/server/address) call this API formt he browser */
import { Pool } from "pg" /*the library that lets Node (which hosts/runs Express) talk to Postgres */
import { useParams } from 'react-router-dom'



/*code that runs on every request (before the routes)*/
const app = express(); /*creates your server application. Routes get attached to app*/
app.use(cors()); /*adds the permission cross-server request*/
app.use(express.json()); /*lets the server read JSON sent in a request body (so only needed for POST and PUT)*/

/*pool keeps a few connections to the database open, so each request doesn't have to reconnect from scratch (only understands raw SQL strings (like pool.query("SELECT * FROM users")).*/
const pool = new Pool ({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }, /*connect using encryption (Render Postgres requires encrypted connections)*/
}) /*read from .env file*/

const USER_COLUMNS = `id, first_name AS "firstName", last_name AS "lastName", email, major, graduation_year AS "graduationYear", bio, profile_picture AS "profilePicture", age, school, interests, instagram, clubs, spotify_connected AS "spotifyConnected", top_artists AS "topArtists"`;


/*Route #1: getAllUsers (When a GET (method) request arrives at /users (path), run this function (req = what the client sent, res = what we send back).)*/
app.get("/users", async (req, res) => {
    try {
        const result = await pool.query(`SELECT ${USER_COLUMNS} FROM users`); /*run SELECT * FROM users*/
        res.json(result.rows) /*send result back to client as JSON array ( grab "rows", the part with the actual data)*/

    } catch (error) {
        console.error("Failed to fetch users:", error); /*log the error*/
        res.status(500).json({message: "Internal server error"}); /*send a 500 error response so the client/browser isn't left waiting forever*/
        }
});


/*Route #2: getUserById*/
app.get("/users/:id", async (req, res) => {
    try {
        const result = await pool.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [req.params.id]); /*$1 = placeholder for id being passed ("1" is the position of the value in the array handed over (req.params.id))*/
        if (result.rows.length === 0){
            res.status(404).json({message: "User not found"});
        } else {
            res.json(result.rows[0]) /*sends back single-element array*/
        }

    } catch (error) {
        console.error(`Failed to fetch user ${[req.params.id]}:`, error); /*log the error*/
        res.status(500).json({message: "Internal server error"}); /*send a 500 error response so the client/browser isn't left waiting forever*/
    }
});

const INSERT_COLUMNS = "first_name, last_name, email, major, graduation_year, bio, profile_picture, age, school, interests, instagram, clubs, spotify_connected, top_artists";
/*Route #3: createUser*/
app.post("/users", async (req, res) => {
    const {firstName, lastName, email, major, graduationYear, bio, profilePicture, age, school, interests, instagram, clubs, spotifyConnected, topArtists} = req.body; /*deconstrcuting for ease*/
    try {
        const result = await pool.query(`INSERT INTO users (${INSERT_COLUMNS}) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING ${USER_COLUMNS}`, [firstName, lastName, email, major, graduationYear, bio, profilePicture, age, school, interests, instagram, clubs, spotifyConnected, topArtists]);
        res.status(201).json(result.rows[0]) /*sends back user object*/
        

    } catch (error) {
        console.error("Failed to create new user", error); /*log the error*/
        res.status(500).json({message: "Internal server error"}); /*send a 500 error response so the client/browser isn't left waiting forever*/
    }
});

/*Route #4: updateUser*/

/*Route #5: deleteUser*/
app.delete("/users/:id", async (req, res) => {
    try {
        const result = await pool.query("DELETE FROM users WHERE id = $1", [req.params.id]);
        if (result.rows.length === 0){
            res.status(404).json({message: "User not found"});
        } else {
            res.status(200).json({message: `User ${[req.params.id]} successfully deleted`});
        }
        
    } catch (error) {
        console.error(`Failed to delete user ${[req.params.id]}`, error); /*log the error*/
        res.status(500).json({message: "Internal server error"}); /*send a 500 error response so the client/browser isn't left waiting forever*/
    }
});





/*Use PORT from the .env (enviroment) if one is set. Otherwise, use 3000.*/
const PORT = process.env.PORT || 3000;
/*starts the server and keeps it waiting for reuests (keeps Node running Express)*/
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));