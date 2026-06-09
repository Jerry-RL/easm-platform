import { Router } from "express";
import authRoutes from "./auth.routes.js";
import healthRoutes from "./health.routes.js";
import organizationRoutes from "./organization.routes.js";
import clueRoutes from "./clue.routes.js";
import scanTaskRoutes from "./scanTask.routes.js";
import assetRoutes from "./asset.routes.js";
import monitorRoutes from "./monitor.routes.js";
import alertRoutes from "./alert.routes.js";
import notificationRoutes from "./notification.routes.js";
import riskRoutes from "./risk.routes.js";
import ticketRoutes from "./ticket.routes.js";
import attackPathRoutes from "./attackPath.routes.js";
import vulnerabilityRoutes from "./vulnerability.routes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/organizations", organizationRoutes);
router.use("/clues", clueRoutes);
router.use("/scan-tasks", scanTaskRoutes);
router.use("/assets", assetRoutes);
router.use("/monitor", monitorRoutes);
router.use("/alerts", alertRoutes);
router.use("/notifications", notificationRoutes);
router.use("/risks", riskRoutes);
router.use("/tickets", ticketRoutes);
router.use("/attack-paths", attackPathRoutes);
router.use("/vulnerabilities", vulnerabilityRoutes);

export default router;
