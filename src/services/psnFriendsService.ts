import {
    getUserFriendsAccountIds,
    getProfileFromAccountId,
    getUserTitles,
    getUserTrophyProfileSummary,
    type AuthorizationPayload,
} from "psn-api";
import { Friend, Game, UserGame, User } from "../models";
import { getValidAccessToken } from "./psnAuthService";

/**
 * Trae la lista de amigos de PSN y la guarda en la tabla Friend.
 * PSN devuelve solo accountIds, así que hay que pedir el perfil de cada uno.
 */
export async function syncFriends(userId: string) {
    const accessToken = await getValidAccessToken(userId);
    const auth: AuthorizationPayload = { accessToken };

    const response = await getUserFriendsAccountIds(auth, "me", { limit: 100 });
    const accountIds: string[] = response.friends ?? [];

    let saved = 0;
    let failed = 0;

    for (const accountId of accountIds) {
        try {
            const profile = await getProfileFromAccountId(auth, accountId);

            await Friend.findOrCreate({
                where: { userId, friendAccountId: accountId },
                defaults: {
                    userId,
                    friendAccountId: accountId,
                    friendOnlineId: profile.onlineId,
                    friendAvatarUrl: profile.avatars?.[0]?.url ?? null,
                },
            });
            saved++;
        } catch {
            // Perfil privado o inaccesible: lo salteamos sin romper todo
            failed++;
        }

        await new Promise((r) => setTimeout(r, 200));
    }

    return { total: accountIds.length, saved, failed };
}

/**
 * Compara tus juegos (que ya están en la DB) contra los del amigo
 * (que traemos en vivo desde PSN, porque no los guardamos).
 */
export async function compareWithFriend(userId: string, friendAccountId: string) {
    const accessToken = await getValidAccessToken(userId);
    const auth: AuthorizationPayload = { accessToken };

    // 1. Perfil y resumen del amigo
    let friendProfile: any;
    let friendSummary: any;
    try {
        [friendProfile, friendSummary] = await Promise.all([
            getProfileFromAccountId(auth, friendAccountId),
            getUserTrophyProfileSummary(auth, friendAccountId),
        ]);
    } catch {
        throw new Error("No se pudo acceder al perfil (puede ser privado)");
    }

    // 2. Juegos del amigo
    let friendTitles: any[] = [];
    try {
        const res = await getUserTitles(auth, friendAccountId);
        friendTitles = res.trophyTitles;
    } catch {
        throw new Error("La lista de trofeos de este usuario es privada");
    }

    // 3. Tus juegos desde la DB
    const myGames: any[] = await UserGame.findAll({
        where: { userId },
        include: [{ model: Game, as: "game" }],
    });

    // Indexamos por npCommunicationId para cruzar rápido
    const myGamesMap = new Map(
        myGames.map((ug) => [ug.game.npCommunicationId, ug])
    );

    const shared: any[] = [];
    const onlyFriend: any[] = [];

    for (const title of friendTitles) {
        const mine = myGamesMap.get(title.npCommunicationId);

        if (mine) {
            shared.push({
                name: title.trophyTitleName,
                iconUrl: title.trophyTitleIconUrl,
                platform: title.trophyTitlePlatform,
                myProgress: mine.progress,
                friendProgress: title.progress,
                myPlatinum: mine.earnedPlatinum > 0,
                friendPlatinum: title.earnedTrophies.platinum > 0,
                // 1 = ganás vos, -1 = gana el amigo, 0 = empate
                winner:
                    mine.progress > title.progress ? 1 : mine.progress < title.progress ? -1 : 0,
            });
            myGamesMap.delete(title.npCommunicationId);
        } else {
            onlyFriend.push({
                name: title.trophyTitleName,
                iconUrl: title.trophyTitleIconUrl,
                platform: title.trophyTitlePlatform,
                friendProgress: title.progress,
            });
        }
    }

    // Lo que quedó en el Map son juegos que solo tenés vos
    const onlyMine = Array.from(myGamesMap.values()).map((ug: any) => ({
        name: ug.game.name,
        iconUrl: ug.game.iconUrl,
        platform: ug.game.platform,
        myProgress: ug.progress,
    }));

    const myWins = shared.filter((g) => g.winner === 1).length;
    const friendWins = shared.filter((g) => g.winner === -1).length;

    return {
        friend: {
            accountId: friendAccountId,
            onlineId: friendProfile.onlineId,
            avatarUrl: friendProfile.avatars?.[0]?.url ?? null,
            trophyLevel: friendSummary.trophyLevel,
            earnedTrophies: friendSummary.earnedTrophies,
        },
        summary: {
            sharedGames: shared.length,
            onlyMineCount: onlyMine.length,
            onlyFriendCount: onlyFriend.length,
            myWins,
            friendWins,
            ties: shared.length - myWins - friendWins,
        },
        shared: shared.sort((a, b) => b.myProgress - a.myProgress),
        onlyMine,
        onlyFriend,
    };
}