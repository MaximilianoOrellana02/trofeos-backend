"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("friends", {
            id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
            userId: {
                type: Sequelize.UUID,
                allowNull: false,
                references: { model: "users", key: "id" },
                onDelete: "CASCADE",
                onUpdate: "CASCADE",
            },
            friendAccountId: { type: Sequelize.STRING, allowNull: false },
            friendOnlineId: { type: Sequelize.STRING, allowNull: false },
            friendAvatarUrl: { type: Sequelize.TEXT, allowNull: true },
            createdAt: { type: Sequelize.DATE, allowNull: false },
            updatedAt: { type: Sequelize.DATE, allowNull: false },
        });

        await queryInterface.addIndex("friends", ["userId", "friendAccountId"], {
            unique: true,
            name: "friends_user_friend_unique",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("friends");
    },
};