import { RequestHandler } from "express";
import type { ZodType } from "zod";
import AppError from "../utils/AppError";



const validate = (schema: ZodType): RequestHandler => (req, _res, next) => {
    const result = schema.safeParse(req.body);

    if(!result.success) {
        const errors = result.error.issues.map((issue) => ({
            field: issue.path.join('.'), 
            message: issue.message,
        }));
        return next(new AppError('Validation Failed', 400, errors));
    }

    req.body = result.data;
    next();
}

export default validate;