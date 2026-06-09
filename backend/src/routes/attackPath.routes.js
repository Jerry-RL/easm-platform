import { Router } from "express";
import * as attackPathController from "../controllers/attackPath.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = Router();

router.use(authenticate);

router.post("/calculate", authorize("scan:write"), auditLog("attack_path.calculate"), attackPathController.calculate);
router.get("/", authorize("scan:read"), attackPathController.list);
router.get("/:id", authorize("scan:read"), attackPathController.getById);

export default router;
