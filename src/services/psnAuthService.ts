import {
    exchangeNpssoForAccessCode,
    exchangeAccessCodeForAuthTokens,
    exchangeRefreshTokenForAuthTokens,
    type AuthTokensResponse,
} from "psn-api";
import { User } from "../models";
import { where } from "sequelize";

/**
 * Paso 1: primera autenticación con el NPSSO.
 * Guarda los tokens resultantes en el usuario.
 */
export async function authenticateWithNpsso(userId: string, npsso: string) {
    const accessCode = await exchangeNpssoForAccessCode(npsso);
    const authorization = await exchangeAccessCodeForAuthTokens(accessCode);

    await saveTokens(userId, npsso, authorization);
    await User.update({ psnNpssoLinkedAt: new Date() }, { where: { id: userId } });  // 👈

    return authorization;
}

/**
 * Paso 2: devuelve un accessToken válido.
 * Si el guardado está vencido, lo refresca automáticamente.
 * Este es el método que van a usar TODOS los demás servicios.
 */
export async function getValidAccessToken(userId: string): Promise<string> {
    const user = await User.findByPk(userId);
    if (!user) throw new Error("Usuario no encontrado");
    if (!user.psnRefreshToken) throw new Error("El usuario no vinculó su cuenta de PSN");

    const now = new Date();
    const isExpired =
        !user.tokenExpiresAt || new Date(user.tokenExpiresAt).getTime() < now.getTime();

    if (!isExpired && user.psnAccessToken) {
        return user.psnAccessToken;
    }

    // Token vencido → lo renovamos con el refresh token
    const updatedAuth = await exchangeRefreshTokenForAuthTokens(user.psnRefreshToken);
    await saveTokens(userId, user.psnNpsso, updatedAuth);

    return updatedAuth.accessToken;
}

/**
 * Helper interno: persiste los tokens calculando la fecha de expiración.
 */
async function saveTokens(
    userId: string,
    npsso: string | null,
    auth: AuthTokensResponse
) {
    const expirationDate = new Date(Date.now() + auth.expiresIn * 1000);

    await User.update(
        {
            psnNpsso: npsso,
            psnAccessToken: auth.accessToken,
            psnRefreshToken: auth.refreshToken,
            tokenExpiresAt: expirationDate,
        },
        { where: { id: userId } }
    );
}