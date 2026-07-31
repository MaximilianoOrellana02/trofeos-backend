import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database";

class UserGame extends Model {
    declare id: string;
    declare userId: string;
    declare gameId: string;
    declare progress: number;
    declare earnedBronze: number;
    declare earnedSilver: number;
    declare earnedGold: number;
    declare earnedPlatinum: number;
    declare lastPlayedAt: Date | null;
    declare lastSyncedAt: Date | null;
    declare isGoal: boolean
}

UserGame.init(
    {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        userId: { type: DataTypes.UUID, allowNull: false },
        gameId: { type: DataTypes.UUID, allowNull: false },
        progress: { type: DataTypes.INTEGER, defaultValue: 0 },
        earnedBronze: { type: DataTypes.INTEGER, defaultValue: 0 },
        earnedSilver: { type: DataTypes.INTEGER, defaultValue: 0 },
        earnedGold: { type: DataTypes.INTEGER, defaultValue: 0 },
        earnedPlatinum: { type: DataTypes.INTEGER, defaultValue: 0 },
        lastPlayedAt: { type: DataTypes.DATE, allowNull: true },
        lastSyncedAt: { type: DataTypes.DATE, allowNull: true },
        isGoal: { type: DataTypes.BOOLEAN, defaultValue: false },
    },
    {
        sequelize,
        modelName: "UserGame",
        tableName: "user_games",
        timestamps: true,
        indexes: [{ unique: true, fields: ["userId", "gameId"] }],
    }
);

export default UserGame;