import { Router } from "express";
import * as alertController from "../controllers/alert.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = Router();

router.use(authenticate);

router.get("/stats", authorize("scan:read"), alertController.stats);
router.get("/", authorize("scan:read"), alertController.list);
router.get("/rules", authorize("scan:read"), alertController.listRules);
router.post("/rules", authorize("scan:write"), auditLog("alert_rule.create"), alertController.createRule);
router.put("/rules/:id", authorize("scan:write"), alertController.updateRule);
router.delete("/rules/:id", authorize("scan:write"), alertController.removeRule);
router.get("/:id", authorize("scan:read"), alertController.getById);
router.put("/:id", authorize("scan:write"), auditLog("alert.update"), alertController.update);
router.post("/:id/false-positive", authorize("scan:write"), alertController.falsePositive);
router.post("/:id/create-ticket", authorize("scan:write"), auditLog("alert.create_ticket"), alertController.createTicket);

export default router;
