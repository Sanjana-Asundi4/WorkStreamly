const mysql = require('mysql2/promise');
require('dotenv').config();

const connectionUrl =
  process.env.MYSQL_URL ||
  process.env.MYSQL_PUBLIC_URL ||
  process.env.DATABASE_URL;

const host = process.env.MYSQLHOST || process.env.DB_HOST || 'localhost';
const user = process.env.MYSQLUSER || process.env.DB_USER || 'root';
const password = process.env.MYSQLPASSWORD || process.env.DB_PASSWORD || '';
const database =
  process.env.MYSQLDATABASE || process.env.DB_NAME || 'workstreamly_db';
const port = Number(process.env.MYSQLPORT || process.env.DB_PORT) || 3306;

const ssl =
  process.env.MYSQL_SSL === 'true' || process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: false }
    : undefined;

const db = connectionUrl
  ? mysql.createPool(connectionUrl)
  : mysql.createPool({
      host,
      user,
      password,
      database,
      port,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      ...(ssl ? { ssl } : {}),
    });

(async () => {
  try {
    const connection = await db.getConnection();
    console.log(
      connectionUrl
        ? 'Connected to MySQL database via connection URL.'
        : `Connected to MySQL database "${database}" on ${host}:${port}.`
    );
    connection.release();
  } catch (err) {
    console.error('MySQL database connection failed:', err.message);
  }
})();

module.exports = db;