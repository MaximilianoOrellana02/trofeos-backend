import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database";

class UserTrophy extends Model {
    declare id: string;
    declare userId: string;
    declare trophyId: string;
    declare earned: boolean;
    declare earnedAt: Date | null;
}

UserTrophy.init(
    {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        userId: { type: DataTypes.UUID, allowNull: false },
        trophyId: { type: DataTypes.UUID, allowNull: false },
        earned: { type: DataTypes.BOOLEAN, defaultValue: false },
        earnedAt: { type: DataTypes.DATE, allowNull: true },
    },
    {
        sequelize,
        modelName: "UserTrophy",
        tableName: "user_trophies",
        timestamps: true,
        indexes: [{ unique: true, fields: ["userId", "trophyId"] }],
    }
);

export default UserTrophy;