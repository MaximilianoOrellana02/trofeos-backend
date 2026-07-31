"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("users", {
            id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
            email: { type: Sequelize.STRING, allowNull: false, unique: true },
            passwordHash: { type: Sequelize.STRING, allowNull: false },
            psnNpsso: { type: Sequelize.TEXT, allowNull: true },
            psnAccessToken: { type: Sequelize.TEXT, allowNull: true },
            psnRefreshToken: { type: Sequelize.TEXT, allowNull: true },
            psnOnlineId: { type: Sequelize.STRING, allowNull: true },
            psnAccountId: { type: Sequelize.STRING, allowNull: true },
            tokenExpiresAt: { type: Sequelize.DATE, allowNull: true },
            lastFullSyncAt: { type: Sequelize.DATE, allowNull: true },
            isSyncing: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
            psnTrophyLevel: { type: Sequelize.INTEGER, allowNull: true },
            psnAvatarUrl: { type: Sequelize.TEXT, allowNull: true },
            psnNpssoLinkedAt: { type: Sequelize.DATE, allowNull: true },
            createdAt: { type: Sequelize.DATE, allowNull: false },
            updatedAt: { type: Sequelize.DATE, allowNull: false },
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("users");
    },
};