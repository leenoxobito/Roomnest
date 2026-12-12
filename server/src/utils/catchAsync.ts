import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { unknown } from 'zod/v4';

type AsyncHandler = (
    req: Request,
    res: Response,
    next: NextFunction,
) => Promise<unknown>;

const catchAsync = ( fn: AsyncHandler ): RequestHandler =>
(req, res, next) => {
    void fn(req, res, next).catch(next);
};

export default catchAsync;