import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database";

class PlatinumGuide extends Model {
    declare id: string;
    declare userId: string;
    declare gameId: string;
    /** Hash de los trofeos faltantes. Si cambia, la guía guardada quedó vieja. */
    declare missingHash: string;
    /** JSON serializado de la respuesta de la IA (sin los links, esos se arman al vuelo). */
    declare content: string;
}

PlatinumGuide.init(
    {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        userId: { type: DataTypes.UUID, allowNull: false },
        gameId: { type: DataTypes.UUID, allowNull: false },
        missingHash: { type: DataTypes.STRING, allowNull: false },
        content: { type: DataTypes.TEXT, allowNull: false },
    },
    {
        sequelize,
        modelName: "PlatinumGuide",
        tableName: "platinum_guides",
        timestamps: true,
        indexes: [{ unique: true, fields: ["userId", "gameId"] }],
    }
);

export default PlatinumGuide;