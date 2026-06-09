import { Router } from "express";
import * as notificationController from "../controllers/notification.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = Router();

router.use(authenticate);

router.get("/", authorize("scan:read"), notificationController.list);
router.post("/", authorize("scan:write"), auditLog("notification.create"), notificationController.create);
router.put("/:id", authorize("scan:write"), notificationController.update);
router.delete("/:id", authorize("scan:write"), notificationController.remove);
router.post("/:id/test", authorize("scan:write"), notificationController.test);

export default router;
