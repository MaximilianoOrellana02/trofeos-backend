"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("platinum_guides", {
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
            missingHash: { type: Sequelize.STRING, allowNull: false },
            content: { type: Sequelize.TEXT, allowNull: false },
            createdAt: { type: Sequelize.DATE, allowNull: false },
            updatedAt: { type: Sequelize.DATE, allowNull: false },
        });

        await queryInterface.addIndex("platinum_guides", ["userId", "gameId"], {
            unique: true,
            name: "platinum_guides_user_game_unique",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("platinum_guides");
    },
};