import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AppError } from "../utils/AppError";

interface JwtPayload {
    userId: string
}

export function authMiddleware(req: Request, _res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return next(new AppError("Token no proporcionado", 401));
    }

    const token = authHeader.split(" ")[1];

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET!) as JwtPayload;
        req.userId = payload.userId;
        next()
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            return next(new AppError("Token expirado, volvé a iniciar sesión", 401));
        }
        return next(new AppError("Token inválido", 401));
    }
}