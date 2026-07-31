"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("trophies", {
            id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
            gameId: {
                type: Sequelize.UUID,
                allowNull: false,
                references: { model: "games", key: "id" },
                onDelete: "CASCADE",
                onUpdate: "CASCADE",
            },
            trophyId: { type: Sequelize.INTEGER, allowNull: false },
            name: { type: Sequelize.STRING, allowNull: false },
            description: { type: Sequelize.TEXT, allowNull: true },
            iconUrl: { type: Sequelize.TEXT, allowNull: true },
            type: {
                type: Sequelize.ENUM("bronze", "silver", "gold", "platinum"),
                allowNull: false,
            },
            rarity: { type: Sequelize.DECIMAL(5, 2), allowNull: true },
            isHidden: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
            createdAt: { type: Sequelize.DATE, allowNull: false },
            updatedAt: { type: Sequelize.DATE, allowNull: false },
        });

        await queryInterface.addIndex("trophies", ["gameId", "trophyId"], {
            unique: true,
            name: "trophies_game_trophy_unique",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("trophies");
        // El ENUM de Postgres sobrevive al DROP TABLE: hay que borrarlo aparte
        // para poder correr esta migración de nuevo sin choque de nombres.
        await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_trophies_type";');
    },
};