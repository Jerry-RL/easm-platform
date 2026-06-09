import { Router } from "express";
import * as orgController from "../controllers/organization.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = Router();

router.use(authenticate);

router.get("/", authorize("org:read"), orgController.list);
router.post("/", authorize("org:write"), auditLog("org.create", "organization"), orgController.create);
router.put("/:id", authorize("org:write"), auditLog("org.update", "organization"), orgController.update);
router.delete("/:id", authorize("org:write"), auditLog("org.delete", "organization"), orgController.remove);

export default router;
