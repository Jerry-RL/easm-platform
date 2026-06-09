import { Router } from "express";
import * as clueController from "../controllers/clue.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = Router();

router.use(authenticate);

router.get("/types", authorize("clue:read"), clueController.getTypes);
router.get("/", authorize("clue:read"), clueController.list);
router.post("/", authorize("clue:write"), auditLog("clue.create", "clue"), clueController.create);
router.put("/:id", authorize("clue:write"), auditLog("clue.update", "clue"), clueController.update);
router.delete("/:id", authorize("clue:write"), auditLog("clue.delete", "clue"), clueController.remove);

export default router;
