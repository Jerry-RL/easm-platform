import { Router } from "express";
import * as ticketController from "../controllers/ticket.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = Router();

router.use(authenticate);

router.get("/stats", authorize("scan:read"), ticketController.stats);
router.get("/", authorize("scan:read"), ticketController.list);
router.post("/", authorize("scan:write"), auditLog("ticket.create"), ticketController.create);
router.get("/:id", authorize("scan:read"), ticketController.getById);
router.put("/:id", authorize("scan:write"), auditLog("ticket.update"), ticketController.update);
router.post("/:id/comments", authorize("scan:write"), ticketController.addComment);
router.post("/:id/verify", authorize("scan:write"), auditLog("ticket.verify"), ticketController.verify);

export default router;
