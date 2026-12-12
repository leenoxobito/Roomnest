import rateLimit from "express-rate-limit";
import config from '../config/env';

const isProd = config.nodeEnv === 'production';

const makeLimiter = ( max: number ) =>{
    return rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: max,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
            success: false,
            message: 'Too many requests, please try again later',
        },
    });
}

export const apiLimiter = makeLimiter(isProd ? 100: 1000);
export const authLimiter = makeLimiter(isProd ? 10: 100);