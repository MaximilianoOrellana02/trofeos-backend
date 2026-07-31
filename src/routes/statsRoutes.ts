import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware";
import { sequelize, Game, Trophy, UserGame, UserTrophy, User } from "../models";
import { Op } from "sequelize";

const router = Router();

/** GET /stats - resumen global del perfil */
router.get("/", authMiddleware, async (req, res) => {
    const userId = req.userId;

    const userGames: any[] = await UserGame.findAll({
        where: { userId },
        include: [{ model: Game, as: "game" }],
    });

    const user = await User.findByPk(userId, {
        attributes: ["psnOnlineId", "psnAvatarUrl", "psnTrophyLevel", "lastFullSyncAt"],
    })

    const recent: any[] = await UserTrophy.findAll({
        where: { userId, earned: true, earnedAt: { [Op.ne]: null } },
        include: [
            { model: Trophy, as: "trophy", include: [{ model: Game, as: "game" }] },
        ],
        order: [["earnedAt", "DESC"]],
        limit: 5,
    });

    // Totales de trofeos ganados por tipo
    const earned = { bronze: 0, silver: 0, gold: 0, platinum: 0 };
    const defined = { bronze: 0, silver: 0, gold: 0, platinum: 0 };

    for (const ug of userGames) {
        earned.bronze += ug.earnedBronze;
        earned.silver += ug.earnedSilver;
        earned.gold += ug.earnedGold;
        earned.platinum += ug.earnedPlatinum;

        defined.bronze += ug.game.totalBronze;
        defined.silver += ug.game.totalSilver;
        defined.gold += ug.game.totalGold;
        defined.platinum += ug.game.totalPlatinum;
    }

    const totalEarned = earned.bronze + earned.silver + earned.gold + earned.platinum;
    const totalDefined = defined.bronze + defined.silver + defined.gold + defined.platinum;

    // Nivel de trofeo (fórmula aproximada estilo PSN)
    const points =
        earned.bronze * 15 + earned.silver * 30 + earned.gold * 90 + earned.platinum * 300;

    // Trofeos más raros que conseguiste
    const rarest: any[] = await UserTrophy.findAll({
        where: { userId, earned: true },
        include: [
            {
                model: Trophy,
                as: "trophy",
                include: [{ model: Game, as: "game" }],
            },
        ],
        order: [[{ model: Trophy, as: "trophy" }, "rarity", "ASC"]],
        limit: 5,
    });

    res.json({
        profile: {
            onlineId: user?.psnOnlineId ?? null,
            avatarUrl: user?.psnAvatarUrl ?? null,
            trophyLevel: user?.psnTrophyLevel ?? null,
            lastFullSyncAt: user?.lastFullSyncAt ?? null,
        },
        totals: {
            games: userGames.length,
            completedGames: userGames.filter((ug) => ug.progress === 100).length,
            trophiesEarned: totalEarned,
            trophiesDefined: totalDefined,
            completionRate:
                totalDefined > 0 ? Number(((totalEarned / totalDefined) * 100).toFixed(2)) : 0,
            points,
        },
        earned,
        defined,
        rarestTrophies: rarest.map((ut) => ({
            gameId: ut.trophy?.game?.id ?? null,
            name: ut.trophy?.name ?? "Trofeo",
            type: ut.trophy?.type ?? "bronze",
            iconUrl: ut.trophy?.iconUrl ?? null,
            rarity: ut.trophy?.rarity !== null && ut.trophy?.rarity !== undefined ? Number(ut.trophy.rarity) : null,
            gameName: ut.trophy?.game?.name ?? "Juego",
            earnedAt: ut.earnedAt,
        })),
        recentTrophies: recent.map((ut) => ({
            gameId: ut.trophy?.game?.id ?? null,
            name: ut.trophy?.name ?? "Trofeo",
            type: ut.trophy?.type ?? "bronze",
            iconUrl: ut.trophy?.iconUrl ?? null,
            gameName: ut.trophy?.game?.name ?? "Juego",
            gameIconUrl: ut.trophy?.game?.iconUrl ?? null,
            earnedAt: ut.earnedAt,
        })),
    });
});

/** GET /stats/timeline - trofeos ganados por mes, para gráficos */
router.get("/timeline", authMiddleware, async (req, res) => {
    const rows = await sequelize.query(
        `
    SELECT 
      TO_CHAR(ut."earnedAt", 'YYYY-MM') AS month,
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE t.type = 'platinum')::int AS platinum
    FROM user_trophies ut
    JOIN trophies t ON t.id = ut."trophyId"
    WHERE ut."userId" = :userId AND ut.earned = true AND ut."earnedAt" IS NOT NULL
    GROUP BY month
    ORDER BY month ASC
    `,
        { replacements: { userId: req.userId }, type: "SELECT" as any }
    );

    res.json(rows);
});

export default router;