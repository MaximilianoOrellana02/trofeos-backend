import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError";

export function errorHandler(
    err: Error,
    _req: Request,
    res: Response,
    _next: NextFunction
) {
    // Errores que nosotros tiramos a propósito
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({ error: err.message });
    }

    // Errores de validación de Sequelize
    if (err.name === "SequelizeValidationError" || err.name === "SequelizeUniqueConstraintError") {
        return res.status(400).json({
            error: "Datos inválidos",
            details: (err as any).errors?.map((e: any) => e.message),
        });
    }

    // Cualquier otra cosa = bug nuestro
    console.error("❌ Error no controlado:", err);
    res.status(500).json({ error: "Error interno del servidor" });
}