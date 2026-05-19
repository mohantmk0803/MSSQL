/*
|--------------------------------------------------------------------------
| IMPORTS
|--------------------------------------------------------------------------
*/
const express = require("express"); // Express framework
const path = require("path"); // Path module to serve frontend
const sql = require("mssql"); // MS SQL client (Tedious driver – Node v24 compatible)
const dotenv = require("dotenv");

// Load environment variables
require("dotenv").config();
/*
require("dotenv").config({
  path: path.join(__dirname, "/.env"),
}); */

/*
|--------------------------------------------------------------------------
| APP SETUP
|--------------------------------------------------------------------------
*/

const app = express();
const PORT = process.env.PORT || 3000;

// Parse JSON request body
app.use(express.json());

// Serve static frontend files. This is where frontend loading starts
app.use(express.static(__dirname));

/*
|--------------------------------------------------------------------------
| DATABASE CONFIGURATION
|--------------------------------------------------------------------------
| SQL Server 2022 + Node.js (Tedious driver)
*/
// reads DB config from .env & connects to SQL Server
const dbConfig = {
  user: process.env.DB_USER, // sa (or custom SQL user)
  password: process.env.DB_PASSWORD, // strong password
  server: process.env.DB_SERVER, // localhost , Location of SQL Server
  database: process.env.DB_DATABASE, // CrudDB
  port: 1433, //Port 1433 is the default port used by Microsoft SQL Server
  options: {
    encrypt: false, // local SQL Server
    trustServerCertificate: true, // avoid TLS issues locally
  },
};

/*
|--------------------------------------------------------------------------
| CONNECT TO DATABASE
|--------------------------------------------------------------------------
*/

sql
  .connect(dbConfig)
  .then(() => console.log("✅ Connected to MS SQL Server"))
  .catch((err) => console.error("❌ DB Connection Error:", err.message));

/*
|--------------------------------------------------------------------------
| API ROUTES
|--------------------------------------------------------------------------
*/

// ✅ DB connection test
app.get("/api/db-test", async (req, res) => {
  try {
    const result = await sql.query`SELECT GETDATE() AS currentTime`;
    res.json(result.recordset[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    message: "Server is healthy",
    time: new Date().toISOString(),
  });
});

/*
|--------------------------------------------------------------------------
| (CRUD ROUTES WILL COME HERE NEXT)
|--------------------------------------------------------------------------
*/

// CREATE user
app.post("/api/users", async (req, res) => {
  try {
    const { name, age } = req.body;

    if (!name || typeof age !== "number") {
      return res.status(400).json({ error: "Name and valid age required" });
    }
    //Output Inserted.* will fetch the value inserted now.
    const result = await sql.query`
      INSERT INTO Users (name, age)
      OUTPUT INSERTED.*
      VALUES (${name}, ${age})
    `;

    res.status(201).json(result.recordset[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// READ users (✅ supports ?search=)
app.get("/api/users", async (req, res) => {
  try {
    const { search } = req.query;
    // console.log("Query :", search);
    let result;
    if (search) {
      result = await sql.query`
        SELECT * FROM Users
        WHERE LOWER(name) LIKE '%' + LOWER(${search}) + '%'
      `;
    } else {
      result = await sql.query("SELECT * FROM Users");
    }

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// UPDATE user
app.put("/api/users/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, age } = req.body;

    if (!name || typeof age !== "number") {
      return res.status(400).json({ error: "Name and valid age required" });
    }

    const result = await sql.query`
      UPDATE Users
      SET name = ${name}, age = ${age}
      WHERE userid = ${id};
    `;

    /*if (result.recordset.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }*/

    res.json(`User ${id} updated`);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE user
app.delete("/api/users/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    const check = await sql.query`
      SELECT * FROM Users WHERE userid = ${id}
    `;

    if (!check.recordset.length) {
      return res.status(404).json({ error: "User not found" });
    }

    await sql.query`DELETE FROM Users WHERE userid = ${id}`;

    res.json({ message: "User deleted successfully", id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// LF read and populate logic

app.get("/api/users/LF", async (req, res) => {
  const result = await sql.query`
    SELECT * FROM userslf
  `;
  res.json(result.recordset);
});

/*
|--------------------------------------------------------------------------
| FRONTEND FALLBACK
|--------------------------------------------------------------------------
*/

app.use((req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

/*
|--------------------------------------------------------------------------
| START SERVER
|--------------------------------------------------------------------------
*/

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
