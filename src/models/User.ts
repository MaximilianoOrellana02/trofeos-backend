import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database";

class User extends Model {
    declare id: string;
    declare email: string;
    declare passwordHash: string;
    declare psnNpsso: string | null;
    declare psnAccessToken: string | null;
    declare psnRefreshToken: string | null;
    declare psnOnlineId: string | null;
    declare psnAccountId: string | null;
    declare tokenExpiresAt: Date | null;
    declare lastFullSyncAt: Date | null;
    declare isSyncing: boolean;
    declare psnTrophyLevel: number | null;
    declare psnAvatarUrl: string | null;
    declare psnNpssoLinkedAt: Date | null;
    declare lastSyncNewTrophies: string | null
}

User.init(
    {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        email: { type: DataTypes.STRING, allowNull: false, unique: true },
        passwordHash: { type: DataTypes.STRING, allowNull: false },
        psnNpsso: { type: DataTypes.TEXT, allowNull: true },
        psnAccessToken: { type: DataTypes.TEXT, allowNull: true },
        psnRefreshToken: { type: DataTypes.TEXT, allowNull: true },
        psnOnlineId: { type: DataTypes.STRING, allowNull: true },
        psnAccountId: { type: DataTypes.STRING, allowNull: true },
        tokenExpiresAt: { type: DataTypes.DATE, allowNull: true },
        lastFullSyncAt: { type: DataTypes.DATE, allowNull: true },
        isSyncing: { type: DataTypes.BOOLEAN, defaultValue: false },
        psnTrophyLevel: { type: DataTypes.INTEGER, allowNull: true },
        psnAvatarUrl: { type: DataTypes.TEXT, allowNull: true },
        psnNpssoLinkedAt: { type: DataTypes.DATE, allowNull: true },
        lastSyncNewTrophies: { type: DataTypes.TEXT, allowNull: true },
    },
    { sequelize, modelName: "User", tableName: "users", timestamps: true }
);

export default User;