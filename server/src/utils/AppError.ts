export type FieldError = { field: string; message: string };
export default class AppError extends Error {
    statusCode: number;
    errors?:FieldError[];
    constructor(message: string, statusCode: number, errors?: FieldError[])
    { super(message);
        this.name= 'AppError';
        this.statusCode = statusCode;
        this.errors = errors;
        Error.captureStackTrace(this, this.constructor);
    }
}