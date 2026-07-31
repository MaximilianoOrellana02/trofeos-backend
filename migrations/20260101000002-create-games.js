"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("games", {
            id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
            npCommunicationId: { type: Sequelize.STRING, allowNull: false, unique: true },
            name: { type: Sequelize.STRING, allowNull: false },
            iconUrl: { type: Sequelize.TEXT, allowNull: true },
            platform: { type: Sequelize.STRING, allowNull: false },
            trophySetVersion: { type: Sequelize.STRING, allowNull: true },
            totalBronze: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
            totalSilver: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
            totalGold: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
            totalPlatinum: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
            createdAt: { type: Sequelize.DATE, allowNull: false },
            updatedAt: { type: Sequelize.DATE, allowNull: false },
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("games");
    },
};