/*controllers (the functions that run when a request comes in)*/
import { supabase } from "../config/db.js";

/*save user (Find me: which users.id has auth_id = req.user.id, Insert: the id passed from the URL is the person you're saving.)*/
export async function saveUser (req, res){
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
}

/*unsave user*/
export async function unsaveUser (req, res){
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
}

/*get saves (so React knows who you've saved when the page loads)*/
export async function getSaves (req, res){
    /* find my row: the users.id whose auth_id matches the logged-in user*/
    const {data: me, error: meError} = await supabase.from("users").select("id").eq("auth_id", `${req.user.id}`).maybeSingle(); 
    if (meError) { 
        console.error(`Failed to find logged-in user ${req.user.id}:`, meError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }

    /*row does not exist*/
    if (!me){ 
        return res.json([]); //return empty list
    }
    
    /*return the logged-in users saves (saved_user_id where user_id = me.id)*/
    const {data: saves, error: savesError} = await supabase.from("saves").select("saved_user_id").eq("user_id", `${me.id}`)
    if (savesError) { 
        console.error(`Failed to access ${me.id} user's saves:`, savesError); 
        return res.status(500).json({message: "Internal server error"});
    }
    
    const myIds = saves.map((row) => (row.saved_user_id)) 
    res.json(myIds) /*sends back the logged-in user's saved ids*/
}

/*check if mutual match*/
export async function getMatches (req, res){
/* find my row: the users.id whose auth_id matches the logged-in user*/
    const {data: me, error: meError} = await supabase.from("users").select("id").eq("auth_id", `${req.user.id}`).maybeSingle(); 
    if (meError) { 
        console.error(`Failed to find logged-in user ${req.user.id}:`, meError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }

    /*row does not exist*/
    if (!me){ 
        return res.json([]); //return empty list
    }

    /*return the logged-in users saves (saved_user_id where user_id = me.id)*/
    const {data: saves, error: savesError} = await supabase.from("saves").select("saved_user_id").eq("user_id", `${me.id}`)
    if (savesError) { 
        console.error(`Failed to access ${me.id} user's saves:`, savesError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }
    const myIds = saves.map((row) => (row.saved_user_id));

    if (myIds.length === 0) {
        return res.json([]); //prevents .in() crash on empty list
    }

    /*from saves, get rows where the I am saved and the person who saved me is in my list from step*/
    const {data: matches, error: matchesError} = await supabase.from("saves").select("user_id").eq("saved_user_id", `${me.id}`).in("user_id", myIds);
    if (matchesError) { 
        console.error(`Failed to find mutual matches for user ${req.user.id}:`, matchesError); 
        res.status(500).json({message: "Internal server error"});
        return;
    }

    const myMatches = matches.map((row) => (row.user_id));
    res.json(myMatches) /*sends back the multialmatches*/
}