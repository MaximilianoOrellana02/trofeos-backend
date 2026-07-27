import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import { sequelize } from "./models";
import { notFound } from "./middlewares/notFound";
import { errorHandler } from "./middlewares/errorHandler";

import authRoutes from "./routes/authRoutes";
import syncRoutes from "./routes/syncRoutes";
import gameRoutes from "./routes/gameRoutes";
import statsRoutes from "./routes/statsRoutes";
import friendRoutes from './routes/friendsRoutes'

dotenv.config()

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors())
app.use(express.json());

app.get("/health", (_req, res) => {
    res.json({
        status: "ok",
        timestamp: new Date().toISOString()
    })
})

app.use("/api/auth", authRoutes);
app.use("/api/sync", syncRoutes);
app.use("/api/games", gameRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/friends", friendRoutes)

app.use(notFound);
app.use(errorHandler)

async function startServer() {
    try {
        await sequelize.authenticate();
        await sequelize.sync({ alter: true });
        console.log("Conexion a la base de datos establecida correctamente y sincronizada");

        app.listen(PORT, () => {
            console.log(`Servidor corriente en http://localhost:${PORT}`);

        })
    } catch (error) {
        console.error("No se puedo conectar a la base de datos:", error);
        process.exit(1)
    }
}

startServer()