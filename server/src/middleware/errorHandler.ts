import { ErrorRequestHandler } from "express";
import config from '../config/env';
import AppError from "../utils/AppError";
const errorHandler: ErrorRequestHandler = (err: any, _req, res, _next) => {
    let status = err.statusCode ?? 500;
    let message = err.message ?? 'Something went wrong';
    let errors = err.errors;

    if (err.message === 'ValidationErorr') {
        status= 400;
        message = 'Validation Failed';
        errors = Object.values(err.errors).map((e: any) => ({
            field: e.path,
            message: e.messag,
        }));
    }
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue ?? {}) [0];
        status = 409;
        message = 'Duplicate value';
        errors = [{field, message: `${field} already exist`}];
    }
    if (err.name === 'CastError') {
        status= 400;
        message = `Invalid ${err.path}`;
    }
    if (status === 500) {
        console.error(err);
        if (config.nodeEnv == 'production') message = 'Something went wrong';
    }

    res.status(status).json({
        success: false,
        message,
        ...(errors && { errors}),
    });
};

export default errorHandler;