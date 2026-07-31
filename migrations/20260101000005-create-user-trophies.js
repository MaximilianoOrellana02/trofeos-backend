"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("user_trophies", {
            id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
            userId: {
                type: Sequelize.UUID,
                allowNull: false,
                references: { model: "users", key: "id" },
                onDelete: "CASCADE",
                onUpdate: "CASCADE",
            },
            trophyId: {
                type: Sequelize.UUID,
                allowNull: false,
                references: { model: "trophies", key: "id" },
                onDelete: "CASCADE",
                onUpdate: "CASCADE",
            },
            earned: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
            earnedAt: { type: Sequelize.DATE, allowNull: true },
            createdAt: { type: Sequelize.DATE, allowNull: false },
            updatedAt: { type: Sequelize.DATE, allowNull: false },
        });

        await queryInterface.addIndex("user_trophies", ["userId", "trophyId"], {
            unique: true,
            name: "user_trophies_user_trophy_unique",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("user_trophies");
    },
};