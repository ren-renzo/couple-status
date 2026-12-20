const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 4,
  queueLimit: 0,
});

// Test the database connection on startup
(async () => {
  try {
    const connection = await pool.getConnection();
    console.log('Connected to database successfully!');
    connection.release(); // always return the connection to the pool
  } catch (err) {
    console.error('Error connecting to database:', err.message);
  }
})();

module.exports = pool;