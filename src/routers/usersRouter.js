/*routers (defines which path calls which function)*/
import express from "express" /*the framework for defining API routes*/
import { requireLogin } from "../middleware/requireLogin.js"; //middleware
import { getAllUsers, getProfiles, getMyUser, getUserById, createUser, updateUser, deleteUser } from "../controllers/usersController.js"; //controllers

export const usersRouter = Router();

savesRouter.get("/users", requireLogin, getAllUsers);
savesRouter.get("/users/profiles", requireLogin, getProfiles);
savesRouter.get("/users/myuser", requireLogin, getMyUser);
savesRouter.get("/users/:id", requireLogin, getUserById);
savesRouter.post("/users", requireLogin, createUser);
savesRouter.put("/users/:id", requireLogin, updateUser);
savesRouter.delete("/users/:id", requireLogin, deleteUser);