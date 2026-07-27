import { Sequelize } from "sequelize";
import dotenv from "dotenv"

dotenv.config();

const sequelize = new Sequelize(process.env.DATABASE_URL as string, {
    dialect: "postgres",
    logging: false,
    dialectOptions: {
        ssl: process.env.NODE_ENV === 'production'
            ? { require: true, rejectUnauthorized: false }
            : false,
    }
})

export default sequelize