import { supabase } from "../config/db.js";

/*checks that the token React sends is valid (React logs in via Supabase, gets a token, sends it here; we ask Supabase if it's valid (yes → users, no → 401))*/
export async function requireLogin(req, res, next){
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
    if(!data.user.email?.toLowerCase().endsWith("@.u.northwestern.edu")){
        res.status(403).json({message: "Northwestern email required"});
        return;
    }
    req.user = data.user; /*.user contains login info*/
    next(); //hands the request to the next function (one of the routes)
}