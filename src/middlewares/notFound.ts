import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError";

export function notFound(req: Request, _res: Response, next: NextFunction) {
    next(new AppError(`Ruta no encontrada: ${req.method} ${req.originalUrl}`, 404));
}