"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("user_games", {
            id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
            userId: {
                type: Sequelize.UUID,
                allowNull: false,
                references: { model: "users", key: "id" },
                onDelete: "CASCADE",
                onUpdate: "CASCADE",
            },
            gameId: {
                type: Sequelize.UUID,
                allowNull: false,
                references: { model: "games", key: "id" },
                onDelete: "CASCADE",
                onUpdate: "CASCADE",
            },
            progress: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
            earnedBronze: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
            earnedSilver: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
            earnedGold: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
            earnedPlatinum: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
            lastPlayedAt: { type: Sequelize.DATE, allowNull: true },
            lastSyncedAt: { type: Sequelize.DATE, allowNull: true },
            isGoal: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
            createdAt: { type: Sequelize.DATE, allowNull: false },
            updatedAt: { type: Sequelize.DATE, allowNull: false },
        });

        await queryInterface.addIndex("user_games", ["userId", "gameId"], {
            unique: true,
            name: "user_games_user_game_unique",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("user_games");
    },
};