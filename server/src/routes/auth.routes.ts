import { Router } from 'express';
import * as ctrl from '../controllers/auth.controller'; import validate from '../middleware/validate';
import { protect } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimiters'; 
import { registerSchema, loginSchema, emailSchema, passwordSchema } from '../validators/auth.validators'; 

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), ctrl.register); 
router.get('/verify-email/:token', ctrl.verifyEmail);
router.post('/resend-verification', authLimiter, validate(emailSchema), ctrl.resendVerification); 
router.post('/login', authLimiter, validate(loginSchema), ctrl.login);
router.post('/refresh', ctrl.refresh); router.post('/logout', protect, ctrl.logout);
router.post('/forgot-password', authLimiter, validate(emailSchema), ctrl.forgotPassword); 
router.post('/reset-password/:token', authLimiter, validate(passwordSchema), ctrl.resetPassword);

export default router;