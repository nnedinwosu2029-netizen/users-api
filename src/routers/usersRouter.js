/*routers (defines which path calls which function)*/
import { Router } from "express"; /*the framework for defining API routes*/
import { requireLogin } from "../middleware/requireLogin.js"; //middleware
import { getAllUsers, getProfiles, getMyUser, getUserById, createUser, updateUser, deleteUser } from "../controllers/usersController.js"; //controllers

export const usersRouter = Router();

usersRouter.get("/users", requireLogin, getAllUsers);
usersRouter.get("/users/profiles", requireLogin, getProfiles);
usersRouter.get("/users/myuser", requireLogin, getMyUser);
usersRouter.get("/users/:id", requireLogin, getUserById);
usersRouter.post("/users", requireLogin, createUser);
usersRouter.put("/users/:id", requireLogin, updateUser);
usersRouter.delete("/users/:id", requireLogin, deleteUser);