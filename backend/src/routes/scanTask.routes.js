import { Router } from "express";
import * as scanTaskController from "../controllers/scanTask.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = Router();

router.use(authenticate);

router.get("/", authorize("scan:read"), scanTaskController.list);
router.get("/:id", authorize("scan:read"), scanTaskController.getById);
router.post("/", authorize("scan:write"), auditLog("scan.create", "scan_task"), scanTaskController.create);
router.post("/:id/cancel", authorize("scan:write"), auditLog("scan.cancel", "scan_task"), scanTaskController.cancel);
router.post("/:id/retry", authorize("scan:write"), auditLog("scan.retry", "scan_task"), scanTaskController.retry);

export default router;
