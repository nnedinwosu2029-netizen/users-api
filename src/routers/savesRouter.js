/*routers (defines which path calls which function)*/
import { Router } from "express"; /*the framework for defining API routes*/
import { requireLogin } from "../middleware/requireLogin.js"; //middleware
import { saveUser, unsaveUser, getSaves, getMatches } from "../controllers/savesController.js"; //controllers

export const savesRouter = Router();

savesRouter.post("/saves/:id", requireLogin, saveUser);
savesRouter.delete("/saves/:id", requireLogin, unsaveUser);
savesRouter.get("/saves", requireLogin, getSaves);
savesRouter.get("/matches", requireLogin, getMatches);