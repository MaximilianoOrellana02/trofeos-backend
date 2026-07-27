import { DataTypes, Model } from "sequelize";
import sequelize from "../config/database";

class Trophy extends Model {
    declare id: string;
    declare gameId: string;
    declare trophyId: number;
    declare name: string;
    declare description: string | null;
    declare iconUrl: string | null;
    declare type: "bronze" | "silver" | "gold" | "platinum";
    declare rarity: number | null;
    declare isHidden: boolean;
}

Trophy.init(
    {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        gameId: { type: DataTypes.UUID, allowNull: false },
        trophyId: { type: DataTypes.INTEGER, allowNull: false },
        name: { type: DataTypes.STRING, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        iconUrl: { type: DataTypes.TEXT, allowNull: true },
        type: {
            type: DataTypes.ENUM("bronze", "silver", "gold", "platinum"),
            allowNull: false,
        },
        rarity: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
        isHidden: { type: DataTypes.BOOLEAN, defaultValue: false },
    },
    {
        sequelize,
        modelName: "Trophy",
        tableName: "trophies",
        timestamps: true,
        indexes: [{ unique: true, fields: ["gameId", "trophyId"] }],
    }
);

export default Trophy;