import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware";
import { AppError } from "../utils/AppError";
import { Friend } from "../models";
import { syncFriends, compareWithFriend } from "../services/psnFriendsService";
import { findAccountIdByOnlineId } from "../services/psnSyncService";
import { getValidAccessToken } from "../services/psnAuthService";

const router = Router();

/** GET /friends - lista guardada en la DB */
router.get("/", authMiddleware, async (req, res) => {
    const friends = await Friend.findAll({
        where: { userId: req.userId },
        order: [["friendOnlineId", "ASC"]],
    });
    res.json(friends);
});

/** POST /friends/sync - refresca la lista desde PSN */
router.post("/sync", authMiddleware, async (req, res) => {
    const result = await syncFriends(req.userId!);
    res.json(result);
});

/** GET /friends/search/:onlineId - buscar cualquier usuario por nick */
router.get<{ onlineId: string }>("/search/:onlineId", authMiddleware, async (req, res) => {
    const accessToken = await getValidAccessToken(req.userId!);
    const accountId = await findAccountIdByOnlineId(
        { accessToken },
        req.params.onlineId  // ahora es string ✅
    );
    res.json({ accountId, onlineId: req.params.onlineId });
});

/** GET /friends/:accountId/compare - la comparación */
router.get<{ accountId: string }>("/:accountId/compare", authMiddleware, async (req, res) => {
    try {
        const result = await compareWithFriend(req.userId!, req.params.accountId);
        res.json(result);
    } catch (err: any) {
        throw new AppError(err.message, 403);
    }
});

export default router;