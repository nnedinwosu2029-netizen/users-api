/*import stuff we need*/
import "dotenv/config"; /*reads and copies each .env value into process.env (process.env is where backend can access .env)*/
import express from "express" /*the framework for defining API routes*/
import cors from "cors" /*allows React app (different port/server/address) to call this API form the browser */
import { Pool } from "pg" /*the library that lets Node (which hosts/runs Express) talk to Postgres */

import { createClient } from "@supabase/supabase-js"; /*the function from Supabase's library that sets up a connection to frontrow*/
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY); /*imports supabase functions -> lets the API query the database without writing raw SQL*/




/*code that runs on every request (before the routes)*/
const app = express(); /*creates your server application. Routes get attached to app*/
app.use(cors()); /*adds the permission for cross-server requests*/
app.use(express.json()); /*lets the server read JSON sent in a request body (so only needed for POST and PUT)*/

/*pool keeps a few connections to the database open, so each request doesn't have to reconnect from scratch (only understands raw SQL strings (like pool.query("SELECT * FROM users")).*/
const pool = new Pool ({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }, /*means "you passed, carry on" -> connect using encryption (Render Postgres requires encrypted connections)*/
}) /*read from .env file*/




/*middleware -> checks that the token React sends is valid (React logs in via Supabase, gets a token, sends it here; we ask Supabase if it's valid (yes → users, no → 401))*/
async function requireLogin(req, res, next){
    const token = req.headers.authorization?.split(" ")[1]; /*grab the token (React sends a header that looks like Authorization: Bearer abc123. You only want abc123)*/
    if (!token){
        res.status(401).json({message: "No token"});
        return;
    }
    const { data, error } = await supabase.auth.getUser(token); /*check if token is valid (if we're able to get a user, token is valid) -> data is the whole box getUser sends back, and the user is inside it*/
    if (error){
        res.status(401).json({message: "Invalid token"});
        return;
    }
    req.user = data.user; /*.user contains login info*/
    next(); //hands the request to the next function (one of the routes)
}




const USER_COLUMNS = `id, first_name AS "firstName", last_name AS "lastName", email, major, graduation_year AS "graduationYear", bio, profile_picture AS "profilePicture", age, school, interests, instagram, clubs, spotify_connected AS "spotifyConnected", top_artists AS "topArtists"`;
const INSERT_COLUMNS = "first_name, last_name, email, major, graduation_year, bio, profile_picture, age, school, interests, instagram, clubs, spotify_connected, top_artists, auth_id";



/*Route #1: getAllUsers (When a GET (method) request arrives at /users (path), run this function (req = what the client sent, res = what we send back).)*/
app.get("/users", async (req, res) => {
    try {
        const result = await pool.query(`SELECT ${USER_COLUMNS} FROM users`); /*run SELECT * FROM users*/
        res.json(result.rows) /*send result back to client as JSON array (grab "rows", the part with the actual data)*/

    } catch (error) {
        console.error("Failed to fetch users:", error); /*log the error*/
        res.status(500).json({message: "Internal server error"}); /*send a 500 error response so the client/browser isn't left waiting forever*/
    }
});


/*Supabase Route: users/profiles -> use for Browse compoent*/
app.get("/users/profiles", requireLogin, async (req, res) => {
    const {data, error} = await supabase.from("users").select("id, firstName:first_name, lastName:last_name, email, user_profiles(major, graduationYear:graduation_year, bio, profilePicture:profile_picture, age, school, interests, instagram, clubs, spotifyConnected:spotify_connected, topArtists:top_artists)");
    if (error) {
        console.error("Failed to fetch users:", error); 
        res.status(500).json({message: "Internal server error"});
        return
    }
    const users = data.map(({user_profiles, ...user}) => ({...user, ...user_profiles})) /*profile fields come back nested in an array, so extract*/ /* ... = collects leftovers when taking apart, unpacks items when building */
    res.json(users) /* data is already the array, so no need for ".rows". That's a pg thing.*/
});



/*Route #2: getUserById*/
app.get("/users/:id", async (req, res) => {
    try {
        const result = await pool.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [req.params.id]); /*$1 = placeholder for id being passed ("1" is the position of the value in the array handed over (req.params.id))*/
        if (result.rows.length === 0){
            res.status(404).json({message: "User not found"});
        } else {
            res.json(result.rows[0]) /*sends back single-element array, so grab the element*/
        }

    } catch (error) {
        console.error(`Failed to fetch user ${req.params.id}:`, error); /*log the error*/
        res.status(500).json({message: "Internal server error"}); /*send a 500 error response so the client/browser isn't left waiting forever*/
    }
});

/*Route #3: createUser*/
app.post("/users", requireLogin, async (req, res) => {
    const {firstName, lastName, email, major, graduationYear, bio, profilePicture, age, school, interests, instagram, clubs, spotifyConnected, topArtists} = req.body; /*deconstrcuting for ease*/
    /*check if required fields are NULL/chekc if reuired field is missing*/
    if (!firstName || !lastName || !email){
        return res.status(400).json({message: "First name, last name, and email are required"});
    }  
    try { 
        /*Postgres returns/sends back the row of the new user*/
        const result = await pool.query(
            `INSERT INTO users (first_name, last_name, email, auth_id) 
            VALUES ($1, $2, $3, $4) RETURNING id, first_name AS "firstName", last_name AS "lastName", email`, 
            [firstName, lastName, email, req.user.id] //token gives you the user's login id, and you store it in the auth_id column
        ); 
        const newUser = result.rows[0] /*save the new user object*/

        const {data: profile, error: profileError} = await supabase
            .from("user_profiles")
            .insert({id: newUser.id, major: major , graduation_year: graduationYear, bio: bio, profile_picture: profilePicture, age: age, school: school, interests: interests, instagram: instagram, clubs: clubs, spotify_connected: spotifyConnected, top_artists: topArtists})
            .select("major, graduationYear:graduation_year, bio, profilePicture:profile_picture, age, school, interests, instagram, clubs, spotifyConnected:spotify_connected, topArtists:top_artists")
            .single(); /*turns data into single object instaed of an array fo an object*/

        if (profileError){
            await pool.query("DELETE FROM users WHERE id = $1", [newUser.id]);/*delete user just made (intial info was added to users tabe so we need to remove it since htis failed*/
            console.error(`Failed to create new user ${req.user.id}:`, profileError); 
            res.status(500).json({message: "Internal server error"});
            return;
        }
        res.status(201).json({ ...newUser, ...profile }); /*send the new user object*/

    } catch (error) {
        /*check for duplciate emails*/
        if (error.code === "23505") { /*23505 is Postgres's code for breaking a UNIQUE rule, which email has, and 409 means "conflict"*/
            return res.status(409).json({ message: "Profile already exists" });
        }
        console.error("Failed to create new user", error); /*log the error*/
        res.status(500).json({message: "Internal server error"}); /*send a 500 error response so the client/browser isn't left waiting forever*/
    }
});

/*Route #4: updateUser*/
app.put("/users/:id", requireLogin, async (req, res) => {
    const {firstName, lastName, email, major, graduationYear, bio, profilePicture, age, school, interests, instagram, clubs, spotifyConnected, topArtists} = req.body; /*deconstrcuting for ease*/
    /*check if required fields are NULL/chekc if reuired field is missing*/
    if (!firstName || !lastName || !email){
        return res.status(400).json({message: "First name, last name, and email are required"});
    }
    try {
        const result = await pool.query(`UPDATE users SET first_name = $1, last_name = $2, email = $3 WHERE id = $4 AND auth_id = $5 RETURNING id, first_name AS "firstName", last_name AS "lastName", email`, [firstName, lastName, email, req.params.id, req.user.id]);
        if (result.rows.length === 0){ /*empty row = no user had that id*/
            return res.status(404).json({message: "User not found"});
        }
        const updatedUser = result.rows[0] /*saves the updated user object*/    

        const {data: profile, error: profileError} = await supabase
            .from("user_profiles")
            .upsert({id: updatedUser.id, major: major , graduation_year: graduationYear, bio: bio, profile_picture: profilePicture, age: age, school: school, interests: interests, instagram: instagram, clubs: clubs, spotify_connected: spotifyConnected, top_artists: topArtists})
            .select("major, graduationYear:graduation_year, bio, profilePicture:profile_picture, age, school, interests, instagram, clubs, spotifyConnected:spotify_connected, topArtists:top_artists")
            .single(); 

        if (profileError){
            console.error(`Failed to update user ${req.user.id}:`, profileError); 
            res.status(500).json({message: "Internal server error"});
            return;
        }
        res.status(200).json({ ...updatedUser, ...profile }); /*send the updated user object*/

    } catch (error) {
        if (error.code === "23505") { /*23505 is Postgres's code for breaking a UNIQUE rule, which email has, and 409 means "conflict"*/
            return res.status(409).json({ message: "Email already in use" });
        }
        console.error(`Failed to update user ${req.params.id}`, error); /*log the error*/
        res.status(500).json({message: "Internal server error"}); /*send a 500 error response so the client/browser isn't left waiting forever*/
    }
});


/*Route #5: deleteUser*/
app.delete("/users/:id", requireLogin, async (req, res) => {
    try {
        const result = await pool.query("DELETE FROM users WHERE id = $1 AND auth_id = $2", [req.params.id, req.user.id]);
        if (result.rowCount === 0){ /*don't return row, so we can't chekc its length. do this instead*/
            res.status(404).json({message: "User not found"});
        } else {
            res.status(200).json({message: `User ${req.params.id} successfully deleted`});
        }
        
    } catch (error) {
        console.error(`Failed to delete user ${req.params.id}`, error); /*log the error*/
        res.status(500).json({message: "Internal server error"}); /*send a 500 error response so the client/browser isn't left waiting forever*/
    }
});

/*Route #6: save user (Find me: which users.id has auth_id = req.user.id, Insert: the id passed from the URL is the person you're saving.)*/
app.post("/saves/:id", requireLogin, async (req, res) => {
   /* find my row: the users.id whose auth_id matches the logged-in user*/
    const {data: me, error: meError} = await supabase.from("users").select("id").eq("auth_id", `${req.user.id}`).maybeSingle(); /*find and get my row -> find and get which users.id corresponds to req.user.id (auth_id); maybeSingle(): ensures that no row gives me = null with no error*/
    if (meError) { 
        console.error(`Failed to find logged-in user ${req.user.id}:`, meError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }
    if (!me){ /*id/user not found (no row)?*/
        res.status(404).json({message: "User not found"});
        return;
    }
    /* save: add a row saying I (me.id) saved the user in the URL */
    const {data: save, error: saveError} = await supabase.from("saves").insert({ user_id: me.id, saved_user_id: req.params.id }).select();
    if (saveError) { 
        console.error(`Failed to save user ${req.params.id} saves:`, saveError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }
    res.status(201).json(save) /*sends back the new save row*/
});


/*Route #7: unsave user*/
app.delete("/saves/:id", requireLogin, async (req, res) => {
    /* find my row: the users.id whose auth_id matches the logged-in user*/
    const {data: me, error: meError} = await supabase.from("users").select("id").eq("auth_id", `${req.user.id}`).maybeSingle(); /*find and get my row -> find and get which users.id corresponds to req.user.id (auth_id); maybeSingle(): ensures that no row gives me = null with no error*/
    if (meError) { 
        console.error(`Failed to find logged-in user ${req.user.id}:`, meError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }
    if (!me){ /*id/user not found (no row)?*/
        res.status(404).json({message: "User not found"});
        return;
    }
    /*delete the save*/
    const { error } = await supabase.from("saves").delete().eq("user_id", `${me.id}`).eq("saved_user_id", `${req.params.id}`);
    if (error) { 
        console.error(`Failed to unsave user ${req.params.id}:`, error); 
        res.status(500).json({message: "Internal server error"});
        return;
    }
    res.status(200).json({message: `Save successfully deleted`});
});


/*Route 8: get saves (so React knows who you've saved when the page loads)*/
app.get("/saves", requireLogin, async (req, res) => {
    /* find my row: the users.id whose auth_id matches the logged-in user*/
    const {data: me, error: meError} = await supabase.from("users").select("id").eq("auth_id", `${req.user.id}`).maybeSingle(); 
    if (meError) { 
        console.error(`Failed to find logged-in user ${req.user.id}:`, meError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }
    /*row not found*/
    if (!me){ 
        res.status(404).json({message: "User not found"});
        return;
    }

    /*return the logged-in users saves (saved_user_id where user_id = me.id)*/
    const {data: saves, error: savesError} = await supabase.from("saves").select("saved_user_id").eq("user_id", `${me.id}`)
    if (savesError) { 
        console.error(`Failed to access ${me.id} user's saves:`, savesError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }

    const myIds = saves.map((row) => (row.saved_user_id)) 
    res.json(myIds) /*sends back the logged-in user's saved ids*/
});

/*Route 9: check if mutual match*/
app.get("/matches", requireLogin, async (req, res) => {

    /* find my row: the users.id whose auth_id matches the logged-in user*/
    const {data: me, error: meError} = await supabase.from("users").select("id").eq("auth_id", `${req.user.id}`).maybeSingle(); 
    if (meError) { 
        console.error(`Failed to find logged-in user ${req.user.id}:`, meError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }

    /*row does not exist*/
    if (!me){ 
        res.status(404).json({message: "User not found"});
        return;
    }

    /*return the logged-in users saves (saved_user_id where user_id = me.id)*/
    const {data: saves, error: savesError} = await supabase.from("saves").select("saved_user_id").eq("user_id", `${me.id}`)
    if (savesError) { 
        console.error(`Failed to access ${me.id} user's saves:`, savesError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }
    const myIds = saves.map((row) => (row.saved_user_id));

    /*from saves, get rows where the I am saved and the person who saved me is in my list from step*/
    const {data: matches, error: matchesError} = await supabase.from("saves").select("user_id").eq("saved_user_id", `${me.id}`).in("user_id", myIds);
    if (matchesError) { 
        console.error(`Failed to find mutual matches for user ${req.user.id}:`, macthesError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }

    const myMatches = matches.map((row) => (row.user_id));
    res.json(myMatches) /*sends back the multialmatches*/
});

/*Route 10: get my profile*/
app.get("/users/myuser", requireLogin, async (req, res) => {
    /* find my row: the users.id whose auth_id matches the logged-in user*/
    const {data: me, error: meError} = await supabase
        .from("users")
        .select("id, firstName:first_name, lastName:last_name, email, user_profiles(major, graduationYear:graduation_year, bio, profilePicture:profile_picture, age, school, interests, instagram, clubs, spotifyConnected:spotify_connected, topArtists:top_artists)")
        .eq("auth_id", `${req.user.id}`)
        .maybeSingle(); 
    if (meError) { 
        console.error(`Failed to find logged-in user ${req.user.id}:`, meError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }
    /*row not found*/
    if (!me){ 
        res.status(404).json({message: "User not found"});
        return;
    }

    const {user_profiles, ...user} = me
    res.json({...user, ...user_profiles}) /*sends back the logged-in user's profile*/
});






/*Use PORT from the .env (enviroment) if one is set. Otherwise, use 3000.*/
const PORT = process.env.PORT || 3000;
/*starts the server and keeps it waiting for reuests (keeps Node running Express)*/
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));



