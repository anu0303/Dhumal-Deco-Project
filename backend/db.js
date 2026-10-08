import mysql from "mysql2";

// Database settings come from backend/.env
// A pool re-opens connections by itself — important on hosted databases that close idle connections.
const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "dhumal_deco",
  waitForConnections: true,
  connectionLimit: 10,
  // Hosted MySQL (Aiven, Railway, …) usually needs an encrypted connection: set DB_SSL=true
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});

db.getConnection((err, conn) => {
  if (err) {
    console.error("❌ DB connection failed:", err.message);
  } else {
    console.log("✅ MySQL Connected");
    conn.release();
  }
});

export default db;
