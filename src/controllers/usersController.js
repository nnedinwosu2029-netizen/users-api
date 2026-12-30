/*controllers (the functions that run when a request comes in)*/
import { supabase, pool } from "../config/db.js"; 

const USER_COLUMNS = `id, first_name AS "firstName", last_name AS "lastName", email, major, graduation_year AS "graduationYear", bio, profile_picture AS "profilePicture", age, school, interests, instagram, clubs, spotify_connected AS "spotifyConnected", top_artists AS "topArtists"`;

/*getAllUsers (when a GET (method) request arrives at /users (path), run this function (req = what the client sent, res = what we send back))*/
export async function getAllUsers (req, res){
    try {
        const result = await pool.query(`SELECT ${USER_COLUMNS} FROM users`); /*run SELECT * FROM users*/
        res.json(result.rows) /*send result back to client as JSON array (grab "rows", the part with the actual data)*/
    } catch (error) {
        console.error("Failed to fetch users:", error); /*log the error*/
        res.status(500).json({message: "Internal server error"}); /*send a 500 error response so the client/browser isn't left waiting forever*/
    }
}
/*getProfiles (users/profiles -> use for Browse component (supabase route))*/
export async function getProfiles (req, res){
    const {data, error} = await supabase.from("users").select("id, firstName:first_name, lastName:last_name, email, user_profiles(major, graduationYear:graduation_year, bio, profilePicture:profile_picture, age, school, interests, instagram, clubs, spotifyConnected:spotify_connected, topArtists:top_artists)");
    if (error) {
        console.error("Failed to fetch users:", error); 
        res.status(500).json({message: "Internal server error"});
        return
    }
    const users = data.map(({user_profiles, ...user}) => ({...user, ...user_profiles})) /*profile fields come back nested in an array, so extract*/ /* ... = collects leftovers when taking apart, unpacks items when building */
    res.json(users) /* data is already the array, so no need for ".rows". That's a pg thing.*/
}

/*getMyUser (get my profile)*/
export async function getMyUser (req, res){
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
}

/*getUserById*/
export async function getUserById (req, res){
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
}

/*createUser*/
export async function createUser (req, res){
    const {firstName, lastName, major, graduationYear, bio, profilePicture, age, school, interests, instagram, clubs, spotifyConnected, topArtists} = req.body; /*deconstrcuting for ease*/
    /*check if required fields are NULL/chekc if reuired field is missing*/
    const email = req.user.email; //exclude email from req.body so user can never edit it again and siturb authentication (lock email)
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
}

/*updateUser*/
export async function updateUser (req, res){
    const {firstName, lastName, major, graduationYear, bio, profilePicture, age, school, interests, instagram, clubs, spotifyConnected, topArtists} = req.body; /*deconstrcuting for ease*/
    /*check if required fields are NULL/chekc if reuired field is missing*/
    const email = req.user.email;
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
}

/*deleteUser*/
export async function deleteUser (req, res){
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
}