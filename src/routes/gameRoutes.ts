import { Router } from "express";
import { Op } from "sequelize";
import { authMiddleware } from "../middlewares/authMiddleware";
import { AppError } from "../utils/AppError";
import { Game, Trophy, UserGame, UserTrophy } from "../models";
import { obtenerGuia } from "../services/psnGuideService";

const router = Router();

/** GET /games?platform=PS5&search=elden&sort=progress */
router.get("/", authMiddleware, async (req, res) => {
    const { platform, search, sort } = req.query;

    const gameWhere: any = {};
    if (platform) gameWhere.platform = { [Op.iLike]: `%${platform}%` };
    if (search) gameWhere.name = { [Op.iLike]: `%${search}%` };

    // Definimos el orden según el query param
    let order: any[] = [["lastPlayedAt", "DESC"]];
    if (sort === "progress") order = [["progress", "DESC"]];
    if (sort === "name") order = [[{ model: Game, as: "game" }, "name", "ASC"]];

    const userGames = await UserGame.findAll({
        where: { userId: req.userId },
        include: [{ model: Game, as: "game", where: gameWhere, required: true }],
        order,
    });

    res.json(
        userGames.map((ug: any) => ({
            id: ug.game.id,
            name: ug.game.name,
            iconUrl: ug.game.iconUrl,
            platform: ug.game.platform,
            progress: ug.progress,
            earned: {
                bronze: ug.earnedBronze,
                silver: ug.earnedSilver,
                gold: ug.earnedGold,
                platinum: ug.earnedPlatinum,
            },
            total: {
                bronze: ug.game.totalBronze,
                silver: ug.game.totalSilver,
                gold: ug.game.totalGold,
                platinum: ug.game.totalPlatinum,
            },
            lastPlayedAt: ug.lastPlayedAt,
        }))
    );
});

router.get('/suggestions', authMiddleware, async (req, res) => {
    const userGames: any[] = await UserGame.findAll({
        where: { userId: req.userId, earnedPlatinum: 0 },
        include: [{ model: Game, as: "game" }],
    });
    const gameIds = userGames.map((ug) => ug.gameId);
    const platinos: any[] = await Trophy.findAll({
        where: { gameId: gameIds, type: "platinum" },
    });
    const rarezaPorJuego = new Map(
        platinos.map((p) => [p.gameId, p.rarity !== null ? Number(p.rarity) : null])
    );

    const candidatos = userGames
        .filter((ug) => rarezaPorJuego.has(ug.gameId))
        .map((ug) => ({
            id: ug.game.id,
            name: ug.game.name,
            iconUrl: ug.game.iconUrl,
            platform: ug.game.platform,
            progress: ug.progress,
            platinumRarity: rarezaPorJuego.get(ug.gameId),
        }));

    // Sin rareza conocida (todavía no sincronizado el detalle) va al final.
    const conRareza = candidatos.filter((c) => c.platinumRarity !== null);
    const sinRareza = candidatos.filter((c) => c.platinumRarity === null);

    const empezados = conRareza
        .filter((c) => c.progress > 0)
        .sort((a, b) => b.platinumRarity! - a.platinumRarity!);

    const sinEmpezar = conRareza
        .filter((c) => c.progress === 0)
        .sort((a, b) => b.platinumRarity! - a.platinumRarity!);

    res.json({
        enProgreso: empezados,
        sinEmpezar: [...sinEmpezar, ...sinRareza],
    });

})

router.get("/goals", authMiddleware, async (req, res) => {
    const metas: any[] = await UserGame.findAll({
        where: { userId: req.userId, isGoal: true },
        include: [{ model: Game, as: "game" }],
        order: [["progress", "DESC"]],
    });

    res.json(
        metas.map((ug) => ({
            id: ug.game.id,
            name: ug.game.name,
            iconUrl: ug.game.iconUrl,
            platform: ug.game.platform,
            progress: ug.progress,
            earned: {
                bronze: ug.earnedBronze,
                silver: ug.earnedSilver,
                gold: ug.earnedGold,
                platinum: ug.earnedPlatinum,
            },
        }))
    );
});

/** GET /games/:id - detalle con todos los trofeos */
router.get("/:id", authMiddleware, async (req, res) => {
    const userGame: any = await UserGame.findOne({
        where: { userId: req.userId, gameId: req.params.id },
        include: [{ model: Game, as: "game" }],
    });
    if (!userGame) throw new AppError("Juego no encontrado", 404);

    const trophies: any[] = await Trophy.findAll({
        where: { gameId: req.params.id },
        include: [
            {
                model: UserTrophy,
                as: "userTrophies",
                where: { userId: req.userId },
                required: false, // LEFT JOIN: traemos el trofeo aunque no lo tengas
            },
        ],
        order: [["trophyId", "ASC"]],
    });

    res.json({
        game: {
            id: userGame.game.id,
            name: userGame.game.name,
            iconUrl: userGame.game.iconUrl,
            platform: userGame.game.platform,
            progress: userGame.progress,
            lastPlayedAt: userGame.lastPlayedAt,
            isGoal: userGame.isGoal
        },
        trophies: trophies.map((t) => {
            const status = t.userTrophies?.[0];
            return {
                id: t.id,
                name: t.name,
                description: t.description,
                iconUrl: t.iconUrl,
                type: t.type,
                // ⚠️ DECIMAL viene como string desde Sequelize
                rarity: t.rarity !== null ? Number(t.rarity) : null,
                isHidden: t.isHidden,
                earned: status?.earned ?? false,
                earnedAt: status?.earnedAt ?? null,
            };
        }),
    });
});

router.get<{ id: string }>("/:id/guide", authMiddleware, async (req, res) => {
    const force = req.query.force === "true";
    const guia = await obtenerGuia(req.userId!, req.params.id, force);

    const conLinks = {
        ...guia,
        orden: guia.orden.map((t) => ({
            ...t,
            youtubeUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(t.busquedaYoutube)}`,
        })),
    };

    res.json(conLinks);
});

router.put<{ id: string }>("/:id/goal", authMiddleware, async (req, res) => {
    const { isGoal } = req.body;

    const [filas] = await UserGame.update(
        { isGoal: !!isGoal },
        { where: { userId: req.userId, gameId: req.params.id } }
    );

    if (filas === 0) throw new AppError("Juego no encontrado en tu biblioteca", 404);

    res.json({ id: req.params.id, isGoal: !!isGoal });
});


export default router;