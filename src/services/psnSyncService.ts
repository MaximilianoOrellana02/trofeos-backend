import {
    getUserTitles,
    getTitleTrophies,
    getUserTrophiesEarnedForTitle,
    getUserTrophyProfileSummary,
    getProfileFromAccountId,
    makeUniversalSearch,
    type AuthorizationPayload,
    getProfileFromUserName,
} from "psn-api";
import { Game, Trophy, UserGame, UserTrophy, User } from "../models";
import { getValidAccessToken } from "./psnAuthService";

// ---------------------------------------------------------------------------
// Configuración
// ---------------------------------------------------------------------------

/** Minutos que deben pasar entre sincronizaciones automáticas. */
const SYNC_COOLDOWN_MINUTES = 5;

/** Pausa entre juegos para no comerse un rate limit de Sony. Subir si aparecen 429. */
const DELAY_BETWEEN_GAMES_MS = 300;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export interface NewTrophy {
    trophyName: string;
    trophyType: string;
    gameName: string;
    earnedAt: string | null;
}

export interface SyncSummary {
    gamesProcessed: number;
    gamesSkipped: number;
    total: number;
    newlyEarned: NewTrophy[];
}

export type CanSyncResult =
    | { ok: true }
    | { ok: false; reason: "already_running" }
    | { ok: false; reason: "not_linked" }
    | { ok: false; reason: "throttled"; minutesAgo: number };

export type SmartSyncResult =
    | { status: "already_running" }
    | { status: "not_linked" }
    | { status: "throttled"; minutesAgo: number }
    | ({ status: "completed" } & SyncSummary);

// ---------------------------------------------------------------------------
// Búsqueda de cuentas
// ---------------------------------------------------------------------------

/**
 * Resuelve el accountId de PSN a partir del nickname (onlineId).
 * PSN identifica cuentas internamente por un ID numérico, no por el nick.
 */
export async function findAccountIdByOnlineId(
    auth: AuthorizationPayload,
    onlineId: string
): Promise<string> {
    const results = await makeUniversalSearch(auth, onlineId, "SocialAllAccounts");
    const first = results.domainResponses[0]?.results[0];

    if (!first) {
        throw new Error(`No se encontró el usuario "${onlineId}" en PSN`);
    }

    return first.socialMetadata.accountId;
}

// ---------------------------------------------------------------------------
// Sincronización de trofeos de un título
// ---------------------------------------------------------------------------

/**
 * Trae las definiciones de trofeos de un juego + el estado ganado/no ganado
 * del usuario, y los mergea en la base de datos.
 *
 * Devuelve la lista de trofeos que pasaron de "no ganado" a "ganado" en esta
 * corrida, para poder mostrar notificaciones en el frontend.
 */
async function syncTitleTrophies(
    auth: AuthorizationPayload,
    userId: string,
    gameId: string,
    title: any
): Promise<NewTrophy[]> {
    const newlyEarned: NewTrophy[] = [];

    // Los títulos legacy (PS3 / PS4 / Vita) usan la API v1 y necesitan que se les
    // pase npServiceName: "trophy" explícitamente. Los de PS5 usan la v2 (default).
    const options =
        title.npServiceName === "trophy"
            ? { npServiceName: "trophy" as const }
            : undefined;

    const [definitions, earnedData] = await Promise.all([
        getTitleTrophies(auth, title.npCommunicationId, "all", options),
        getUserTrophiesEarnedForTitle(auth, "me", title.npCommunicationId, "all", options),
    ]);

    // Indexamos el estado ganado por trophyId para hacer el merge en O(1).
    const earnedMap = new Map(earnedData.trophies.map((t) => [t.trophyId, t]));

    for (const def of definitions.trophies) {
        const earned = earnedMap.get(def.trophyId);

        // trophyEarnedRate viene como string desde Sony (ej. "12.5").
        const rarity = earned?.trophyEarnedRate ? Number(earned.trophyEarnedRate) : null;

        // 1. Upsert de la definición del trofeo (catálogo global del juego).
        const [trophy] = await Trophy.findOrCreate({
            where: { gameId, trophyId: def.trophyId },
            defaults: {
                gameId,
                trophyId: def.trophyId,
                name: def.trophyName ?? "Trofeo sin nombre",
                description: def.trophyDetail,
                iconUrl: def.trophyIconUrl,
                type: def.trophyType,
                isHidden: def.trophyHidden,
                rarity,
            },
        });

        // La rareza cambia con el tiempo (más gente lo gana), así que la refrescamos.
        if (rarity !== null && Number(trophy.rarity) !== rarity) {
            await trophy.update({ rarity });
        }

        // 2. Upsert del estado del usuario para ese trofeo.
        const [userTrophy] = await UserTrophy.findOrCreate({
            where: { userId, trophyId: trophy.id },
            defaults: {
                userId,
                trophyId: trophy.id,
                earned: earned?.earned ?? false,
                earnedAt: earned?.earnedDateTime ? new Date(earned.earnedDateTime) : null,
            },
        });

        // 3. ¿Lo ganó desde la última vez? Lo registramos como novedad.
        if (earned?.earned && !userTrophy.earned) {
            await userTrophy.update({
                earned: true,
                earnedAt: earned.earnedDateTime ? new Date(earned.earnedDateTime) : null,
            });

            newlyEarned.push({
                trophyName: def.trophyName ?? "Trofeo sin nombre",
                trophyType: def.trophyType,
                gameName: title.trophyTitleName,
                earnedAt: earned.earnedDateTime ?? null,
            });
        }
    }

    return newlyEarned;
}

/**
 * Sincronización completa: trae todos los juegos del usuario y, para los que
 * cambiaron desde la última corrida, baja el detalle de trofeos.
 *
 * Esta función NO chequea locks ni cooldown: es el motor crudo.
 * Para uso desde rutas conviene llamar a smartSync().
 */
export async function syncUserTrophies(userId: string): Promise<SyncSummary> {
    const accessToken = await getValidAccessToken(userId);
    const auth: AuthorizationPayload = { accessToken };

    const user = await User.findByPk(userId);
    if (!user) throw new Error("Usuario no encontrado");

    try {
        const summary = await getUserTrophyProfileSummary(auth, "me");
        await user.update({ psnTrophyLevel: Number(summary.trophyLevel) });
    } catch (error) {
        console.warn("⚠️ No se pudo leer el nivel de trofeos:", error);
    }

    try {
        const respuesta: any = await getProfileFromUserName(auth, "me");
        const p = respuesta.profile ?? respuesta;

        const avatarBruto =
            p.avatarUrls?.[0]?.avatarUrl ?? p.avatarUrls?.[0]?.url ?? null;


        await user.update({
            psnOnlineId: p.onlineId ?? user.psnOnlineId,
            psnAccountId: p.accountId ?? user.psnAccountId,
            psnAvatarUrl: avatarBruto
                ? avatarBruto.replace(/^http:/, "https:")
                : user.psnAvatarUrl,
        });
    } catch (error) {
        console.warn("⚠️ No se pudo leer el perfil:", error);
    }
    // "me" apunta a la cuenta dueña del accessToken.
    const { trophyTitles } = await getUserTitles(auth, "me");

    const allNewTrophies: NewTrophy[] = [];
    let gamesProcessed = 0;
    let gamesSkipped = 0;

    for (const title of trophyTitles) {
        const lastUpdated = new Date(title.lastUpdatedDateTime);

        // 1. Upsert del juego en el catálogo global.
        const [game] = await Game.findOrCreate({
            where: { npCommunicationId: title.npCommunicationId },
            defaults: {
                npCommunicationId: title.npCommunicationId,
                name: title.trophyTitleName,
                iconUrl: title.trophyTitleIconUrl,
                platform: title.trophyTitlePlatform,
                trophySetVersion: title.trophySetVersion,
                totalBronze: title.definedTrophies.bronze,
                totalSilver: title.definedTrophies.silver,
                totalGold: title.definedTrophies.gold,
                totalPlatinum: title.definedTrophies.platinum,
            },
        });

        // Si el juego sumó DLC, los totales cambian: los mantenemos al día.
        if (game.totalBronze !== title.definedTrophies.bronze) {
            await game.update({
                totalBronze: title.definedTrophies.bronze,
                totalSilver: title.definedTrophies.silver,
                totalGold: title.definedTrophies.gold,
                totalPlatinum: title.definedTrophies.platinum,
                trophySetVersion: title.trophySetVersion,
            });
        }

        // 2. Upsert de la relación usuario-juego.
        const [userGame, created] = await UserGame.findOrCreate({
            where: { userId, gameId: game.id },
            defaults: {
                userId,
                gameId: game.id,
                progress: title.progress,
                earnedBronze: title.earnedTrophies.bronze,
                earnedSilver: title.earnedTrophies.silver,
                earnedGold: title.earnedTrophies.gold,
                earnedPlatinum: title.earnedTrophies.platinum,
                lastPlayedAt: lastUpdated,
            },
        });

        // 3. Optimización clave: si el juego no cambió desde la última sync,
        //    nos salteamos las 2 requests de detalle de trofeos.
        const needsSync =
            created ||
            !userGame.lastSyncedAt ||
            lastUpdated.getTime() > new Date(userGame.lastSyncedAt).getTime();

        if (!needsSync) {
            gamesSkipped++;
            continue;
        }

        if (!created) {
            await userGame.update({
                progress: title.progress,
                earnedBronze: title.earnedTrophies.bronze,
                earnedSilver: title.earnedTrophies.silver,
                earnedGold: title.earnedTrophies.gold,
                earnedPlatinum: title.earnedTrophies.platinum,
                lastPlayedAt: lastUpdated,
            });
        }

        // 4. Detalle de trofeos de ese juego.
        const newOnes = await syncTitleTrophies(auth, userId, game.id, title);
        allNewTrophies.push(...newOnes);

        await userGame.update({ lastSyncedAt: new Date() });
        gamesProcessed++;

        await sleep(DELAY_BETWEEN_GAMES_MS);
    }

    return {
        gamesProcessed,
        gamesSkipped,
        total: trophyTitles.length,
        newlyEarned: allNewTrophies,
    };
}


// ---------------------------------------------------------------------------
// Control de acceso a la sincronización
// ---------------------------------------------------------------------------

/**
 * Valida si el usuario puede sincronizar ahora mismo, sin ejecutar nada.
 * Pensado para llamarse desde la ruta y poder devolver el status HTTP correcto
 * antes de disparar el proceso en background.
 */
export async function canSync(userId: string, force = false): Promise<CanSyncResult> {
    const user = await User.findByPk(userId);
    if (!user) throw new Error("Usuario no encontrado");

    if (!user.psnRefreshToken) {
        return { ok: false, reason: "not_linked" };
    }

    if (user.isSyncing) {
        return { ok: false, reason: "already_running" };
    }

    if (!force && user.lastFullSyncAt) {
        const minutesAgo = (Date.now() - new Date(user.lastFullSyncAt).getTime()) / 60000;
        if (minutesAgo < SYNC_COOLDOWN_MINUTES) {
            return { ok: false, reason: "throttled", minutesAgo: Math.round(minutesAgo) };
        }
    }

    return { ok: true };
}

/**
 * Sincronización segura: aplica lock y cooldown, y libera el lock pase lo que pase.
 * Es el punto de entrada recomendado desde rutas, scripts y cron jobs.
 */
export async function smartSync(userId: string, force = false): Promise<SmartSyncResult> {
    const check = await canSync(userId, force);

    if (!check.ok) {
        if (check.reason === "throttled") return { status: "throttled", minutesAgo: check.minutesAgo };
        if (check.reason === "not_linked") return { status: "not_linked" };
        return { status: "already_running" };
    }

    const user = await User.findByPk(userId);
    if (!user) throw new Error("Usuario no encontrado");

    await user.update({ isSyncing: true });

    try {
        const result = await syncUserTrophies(userId);

        await user.update({
            isSyncing: false,
            lastFullSyncAt: new Date(),
            // Guardamos los trofeos nuevos para que el frontend los muestre.
            // Si no hubo ninguno, guardamos null en vez de un array vacío.
            lastSyncNewTrophies: result.newlyEarned.length
                ? JSON.stringify(result.newlyEarned)
                : null,
        });

        return { status: "completed", ...result };
    } catch (error) {
        await user.update({ isSyncing: false });
        throw error;
    }
}