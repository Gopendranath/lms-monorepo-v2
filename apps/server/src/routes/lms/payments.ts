import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import * as paymentController from "../../controllers/lms/payment.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.post("/checkout", ...paymentController.createCheckout);
router.get("/checkout/status", paymentController.getCheckoutStatus);

export default router;
