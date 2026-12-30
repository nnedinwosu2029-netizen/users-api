/*import stuff we need*/
import "dotenv/config"; /*reads and copies each .env value into process.env (process.env is where backend can access .env)*/
import express from "express" /*the framework for defining API routes*/
import cors from "cors" /*allows React app (different port/server/address) to call this API form the browser */
import { savesRouter } from "./routers/savesRouter.js";
import { usersRouter } from "./routers/usersRouter.js";




/*code that runs on every request (before the routes)*/
const app = express(); /*creates your server application. Routes get attached to app*/
app.use(cors({  /*adds the permission for cross-server requests*/
  origin: ["https://disc-app-bb2fa.web.app", "http://localhost:5173"],
}));
app.use(express.json()); /*lets the server read JSON sent in a request body (so only needed for POST and PUT)*/

app.use(savesRouter); /*accesses the routes defined inside savesRouter*/
app.use(usersRouter); /*accesses the users defined inside savesRouter*/



/*Use PORT from the .env (enviroment) if one is set. Otherwise, use 3000.*/
const PORT = process.env.PORT || 3000;
/*starts the server and keeps it waiting for reuests (keeps Node running Express)*/
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));



