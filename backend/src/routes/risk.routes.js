import { Router } from "express";
import * as riskController from "../controllers/risk.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = Router();

router.use(authenticate);

router.get("/stats", authorize("scan:read"), riskController.stats);
router.post("/recalculate", authorize("scan:write"), auditLog("risk.recalculate"), riskController.recalculate);
router.get("/", authorize("scan:read"), riskController.list);
router.get("/:id", authorize("scan:read"), riskController.getById);
router.put("/:id", authorize("scan:write"), auditLog("risk.update"), riskController.update);

export default router;
