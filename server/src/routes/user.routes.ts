import { Router, type RequestHandler } from 'express'; import { protect } from '../middleware/auth';

const router = Router();

const getMe: RequestHandler = (req, res) => { 
    res.json({ success: true, user: req.user });
};

router.get('/me', protect, getMe); 

export default router;