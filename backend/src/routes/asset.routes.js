import { Router } from "express";
import * as assetController from "../controllers/asset.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = Router();

router.use(authenticate);

router.get("/", authorize("asset:read"), assetController.list);
router.post("/export", authorize("asset:read"), auditLog("asset.export", "asset"), assetController.exportAssets);
router.get("/:id/relations", authorize("asset:read"), assetController.getRelations);
router.post("/:id/relations/build", authorize("asset:write"), assetController.buildRelations);
router.get("/:id", authorize("asset:read"), assetController.getById);
router.put("/:id", authorize("asset:write"), auditLog("asset.update", "asset"), assetController.update);
router.post("/:id/claim", authorize("asset:claim"), auditLog("asset.claim", "asset"), assetController.claim);
router.post("/:id/ignore", authorize("asset:write"), auditLog("asset.ignore", "asset"), assetController.ignore);

export default router;
