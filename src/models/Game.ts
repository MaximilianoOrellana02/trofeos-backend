import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database";

class Game extends Model {
    declare id: string;
    declare npCommunicationId: string;
    declare name: string;
    declare iconUrl: string | null;
    declare platform: string;
    declare trophySetVersion: string | null;
    declare totalBronze: number;
    declare totalSilver: number;
    declare totalGold: number;
    declare totalPlatinum: number;
}

Game.init(
    {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        npCommunicationId: { type: DataTypes.STRING, allowNull: false, unique: true },
        name: { type: DataTypes.STRING, allowNull: false },
        iconUrl: { type: DataTypes.TEXT, allowNull: true },
        platform: { type: DataTypes.STRING, allowNull: false },
        trophySetVersion: { type: DataTypes.STRING, allowNull: true },
        totalBronze: { type: DataTypes.INTEGER, defaultValue: 0 },
        totalSilver: { type: DataTypes.INTEGER, defaultValue: 0 },
        totalGold: { type: DataTypes.INTEGER, defaultValue: 0 },
        totalPlatinum: { type: DataTypes.INTEGER, defaultValue: 0 },
    },
    { sequelize, modelName: "Game", tableName: "games", timestamps: true }
);

export default Game;