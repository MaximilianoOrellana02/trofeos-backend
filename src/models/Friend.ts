import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database";

class Friend extends Model {
    declare id: string;
    declare userId: string;
    declare friendAccountId: string;
    declare friendOnlineId: string;
    declare friendAvatarUrl: string | null;
}

Friend.init(
    {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        userId: { type: DataTypes.UUID, allowNull: false },
        friendAccountId: { type: DataTypes.STRING, allowNull: false },
        friendOnlineId: { type: DataTypes.STRING, allowNull: false },
        friendAvatarUrl: { type: DataTypes.TEXT, allowNull: true },
    },
    {
        sequelize,
        modelName: "Friend",
        tableName: "friends",
        timestamps: true,
        indexes: [{ unique: true, fields: ["userId", "friendAccountId"] }],
    }
);

export default Friend;