import { Router, type IRouter } from "express";
import users from "./users.js";
import courses from "./courses.js";
import roles from "./roles.js";
import enrollments from "./enrollments.js";
import content from "./content.js";
import analytics from "./analytics.js";
import system from "./system.js";
import permissions from "./permissions.js";
import uploads from "./uploads.js";

const router: IRouter = Router();

router.use("/users", users);
router.use("/courses", courses);
router.use("/roles", roles);
router.use("/enrollments", enrollments);
router.use("/content", content);
router.use("/analytics", analytics);
router.use("/system", system);
router.use("/permissions", permissions);
router.use("/uploads", uploads);

export default router;
