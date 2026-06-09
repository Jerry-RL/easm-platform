import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = Router();

router.post("/login", auditLog("auth.login"), authController.login);
router.post("/refresh", authController.refresh);
router.post("/logout", authenticate, authController.logout);
router.get("/me", authenticate, authController.getProfile);

export default router;
