import { Router } from "express";
import * as healthController from "../controllers/health.controller.js";

const router = Router();

router.get("/", healthController.healthCheck);
router.get("/ready", healthController.readiness);

export default router;
