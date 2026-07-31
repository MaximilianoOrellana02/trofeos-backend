import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware";
import { AppError } from "../utils/AppError";
import { smartSync } from "../services/psnSyncService";
import { User } from "../models";

const router = Router();

/** POST /sync - dispara la sincronización en background */
router.post("/", authMiddleware, async (req, res) => {
    const user = await User.findByPk(req.userId);
    if (!user) throw new AppError("Usuario no encontrado", 404);
    if (!user.psnRefreshToken) throw new AppError("Primero vinculá tu cuenta de PSN", 400);
    if (user.isSyncing) throw new AppError("Ya hay una sincronización en curso", 409);

    const force = req.body?.force === true;

    // Chequeo de throttle ANTES de responder, para poder avisar
    if (!force && user.lastFullSyncAt) {
        const minutesAgo = (Date.now() - new Date(user.lastFullSyncAt).getTime()) / 60000;
        if (minutesAgo < 5) {
            throw new AppError(
                `Sincronizaste hace ${Math.round(minutesAgo)} min. Esperá un poco.`,
                429
            );
        }
    }

    // 🔑 Clave: NO usamos await. Disparamos y respondemos al toque.
    smartSync(req.userId!, force).catch((err) => {
        console.error("❌ Error en sync background:", err.message);
    });

    res.status(202).json({
        message: "Sincronización iniciada",
        status: "running",
    });
});

/** GET /sync/status - el frontend pollea esto para saber si terminó */
router.get("/status", authMiddleware, async (req, res) => {
    const user = await User.findByPk(req.userId, {
        attributes: ["isSyncing", "lastFullSyncAt"],
    });
    if (!user) throw new AppError("Usuario no encontrado", 404);

    res.json({
        isSyncing: user.isSyncing,
        lastFullSyncAt: user.lastFullSyncAt,
    });
});

/**
 * GET /sync/new-trophies
 * Devuelve los trofeos detectados en la última sincronización y los borra
 * de la DB al hacerlo: es "leer y marcar como visto" en un solo paso, para
 * que no vuelvan a aparecer si el usuario refresca la página después.
 */
router.get("/new-trophies", authMiddleware, async (req, res) => {
    const user = await User.findByPk(req.userId, {
        attributes: ["lastSyncNewTrophies"],
    });
    if (!user) throw new AppError("Usuario no encontrado", 404);

    const trofeos = user.lastSyncNewTrophies
        ? JSON.parse(user.lastSyncNewTrophies)
        : [];

    if (trofeos.length) {
        await User.update({ lastSyncNewTrophies: null }, { where: { id: req.userId } });
    }

    res.json(trofeos);
});

export default router;