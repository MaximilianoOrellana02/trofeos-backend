import sequelize from "../config/database";
import User from "./User";
import Game from "./Game";
import Trophy from "./Trophy";
import UserGame from "./UserGame";
import UserTrophy from "./UserTrophy";
import Friend from "./Friend";
import PlatinumGuide from "./PlatinumGuide";

// Un juego tiene muchos trofeos
Game.hasMany(Trophy, { foreignKey: "gameId", as: "trophies", onDelete: "CASCADE" });
Trophy.belongsTo(Game, { foreignKey: "gameId", as: "game" });

// Relación N:M entre User y Game, a través de UserGame
User.belongsToMany(Game, { through: UserGame, foreignKey: "userId", as: "games" });
Game.belongsToMany(User, { through: UserGame, foreignKey: "gameId", as: "players" });

UserGame.belongsTo(User, { foreignKey: "userId" });
UserGame.belongsTo(Game, { foreignKey: "gameId", as: "game" });
User.hasMany(UserGame, { foreignKey: "userId", as: "userGames" });
Game.hasMany(UserGame, { foreignKey: "gameId", as: "userGames" });

// Relación N:M entre User y Trophy, a través de UserTrophy
UserTrophy.belongsTo(User, { foreignKey: "userId" });
UserTrophy.belongsTo(Trophy, { foreignKey: "trophyId", as: "trophy" });
User.hasMany(UserTrophy, { foreignKey: "userId", as: "userTrophies" });
Trophy.hasMany(UserTrophy, { foreignKey: "trophyId", as: "userTrophies" });

// Amigos
User.hasMany(Friend, { foreignKey: "userId", as: "friends", onDelete: "CASCADE" });
Friend.belongsTo(User, { foreignKey: "userId" });

export { sequelize, User, Game, Trophy, UserGame, UserTrophy, Friend, PlatinumGuide };