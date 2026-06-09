import { Router } from "express";
import * as monitorController from "../controllers/monitor.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = Router();

router.use(authenticate);

router.get("/policies", authorize("scan:read"), monitorController.listPolicies);
router.post("/policies", authorize("scan:write"), auditLog("monitor.create"), monitorController.createPolicy);
router.put("/policies/:id", authorize("scan:write"), auditLog("monitor.update"), monitorController.updatePolicy);
router.delete("/policies/:id", authorize("scan:write"), auditLog("monitor.delete"), monitorController.removePolicy);
router.post("/policies/:id/run", authorize("scan:write"), monitorController.runNow);

router.get("/changes", authorize("asset:read"), monitorController.listChanges);
router.get("/search-syntax", authorize("asset:read"), monitorController.syntaxHelp);

export default router;
