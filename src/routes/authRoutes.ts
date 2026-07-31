import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { User } from "../models";
import { AppError } from "../utils/AppError";
import { authMiddleware } from "../middlewares/authMiddleware";
import { authenticateWithNpsso } from "../services/psnAuthService";
import { findAccountIdByOnlineId } from "../services/psnSyncService";
import { getProfileFromAccountId } from "psn-api";

const router = Router();

function generateToken(userId: string) {
    return jwt.sign({ userId }, process.env.JWT_SECRET!, { expiresIn: "7d" });
}

/** POST /auth/register */
router.post("/register", async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) throw new AppError("Email y contraseña son requeridos", 400);
    if (password.length < 6) throw new AppError("La contraseña debe tener al menos 6 caracteres", 400);

    const existing = await User.findOne({ where: { email } });
    if (existing) throw new AppError("Ese email ya está registrado", 409);

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ email, passwordHash });

    res.status(201).json({
        token: generateToken(user.id),
        user: { id: user.id, email: user.email, psnLinked: false },
    });
});

/** POST /auth/login */
router.post("/login", async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ where: { email } });
    // Mismo mensaje para email inexistente y password incorrecta,
    // así no le revelamos a un atacante qué emails existen
    if (!user) throw new AppError("Credenciales inválidas", 401);

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new AppError("Credenciales inválidas", 401);

    res.json({
        token: generateToken(user.id),
        user: {
            id: user.id,
            email: user.email,
            psnLinked: !!user.psnRefreshToken,
            psnOnlineId: user.psnOnlineId,
        },
    });
});

/** GET /auth/me - datos del usuario logueado */
router.get("/me", authMiddleware, async (req, res) => {
    const user = await User.findByPk(req.userId);
    if (!user) throw new AppError("Usuario no encontrado", 404);

    res.json({
        id: user.id,
        email: user.email,
        psnOnlineId: user.psnOnlineId,
        psnAvatarUrl: user.psnAvatarUrl,
        psnNpssoLinkedAt: user.psnNpssoLinkedAt,
        lastFullSyncAt: user.lastFullSyncAt,
        isSyncing: user.isSyncing,
        psnLinked: !!user.psnRefreshToken,
    });
});

/** POST /auth/psn/link - vincular cuenta de PSN con el NPSSO */
router.post("/psn/link", authMiddleware, async (req, res) => {
    const { npsso, onlineId } = req.body;

    if (!npsso || npsso.length < 60) {
        throw new AppError("NPSSO inválido (debe tener 64 caracteres)", 400);
    }

    // Si nos pasaron el nickname, resolvemos y guardamos el accountId
    await authenticateWithNpsso(req.userId!, npsso);


    res.json({ message: "Cuenta de PSN vinculada correctamente", psnLinked: true });
});

router.put('/password', authMiddleware, async (req, res) => {
    const { currentPassword, newPassword } = req.body

    if (!currentPassword || !newPassword) {
        throw new AppError("Faltan datos", 400);
    }
    if (newPassword.length < 6) {
        throw new AppError("La contraseña nueva debe tener al menos 6 caracteres", 400);
    }

    const user = await User.findByPk(req.userId);
    if (!user) throw new AppError("Usuario no encontrado", 404);

    const valida = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valida) throw new AppError("La contraseña actual no es correcta", 401);

    const nuevoHash = await bcrypt.hash(newPassword, 10);
    await user.update({ passwordHash: nuevoHash });

    res.json({ message: "Contraseña actualizada" });
})

export default router;