import dotenv from "dotenv";
import bcrypt from "bcrypt";
import { sequelize, User } from "../models";
import { authenticateWithNpsso } from "../services/psnAuthService";
import { syncUserTrophies } from "../services/psnSyncService";

dotenv.config();

async function main() {
    // 1. Conectamos y nos aseguramos de que las tablas existan
    await sequelize.authenticate();
    await sequelize.sync({ alter: true });
    console.log("✅ DB conectada");

    // 2. Buscamos (o creamos) un usuario de prueba
    const [user] = await User.findOrCreate({
        where: { email: "maxi@test.com" },
        defaults: {
            email: "maxi@test.com",
            passwordHash: await bcrypt.hash("test1234", 10),
        },
    });
    console.log(`👤 Usuario de prueba: ${user.id}`);

    // 3. Autenticamos contra PSN con el NPSSO del .env
    //    (esto guarda accessToken y refreshToken en la tabla users)
    console.log("🔑 Autenticando con PSN...");
    await authenticateWithNpsso(user.id, process.env.PSN_NPSSO!);
    console.log("✅ Autenticado");

    // 4. Sincronizamos
    console.log("🔄 Sincronizando trofeos (esto puede tardar varios minutos)...");
    const result = await syncUserTrophies(user.id);

    console.log("🏆 Sincronización terminada:", result);
    await sequelize.close();
}

main().catch((err) => {
    console.error("❌ Error:", err);
    process.exit(1);
});