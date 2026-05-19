const express = require("express");
const path = require("path");
const sql = require("mssql");
require("dotenv").config();

const app = express();
app.use(express.json());

// ✅ Serve frontend
app.use(express.static(__dirname, { index: false }));

// ✅ DB CONFIG
const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  port: 1433,
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

// ✅ Connect DB
sql
  .connect(dbConfig)
  .then(() => console.log("✅ MSSQL Connected"))
  .catch((err) => console.log("❌ DB Error:", err.message));

// CREATE
app.post("/api/users", async (req, res) => {
  const { name, age } = req.body;

  if (!name || typeof age !== "number") {
    return res.status(400).json({ error: "Invalid data" });
  }

  const result = await sql.query`
    INSERT INTO Users (name, age)
    OUTPUT INSERTED.*
    VALUES (${name}, ${age})
  `;

  res.json(result.recordset[0]);
});

/* ================================
   ✅ PAGINATION + NUMBERING
================================ */

app.get("/api/users-paged", async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 3;

  const start = (page - 1) * limit + 1; //(2-1)* 5 + 1 = 6
  const end = page * limit; // 2 *5 = 10

  const result = await sql.query`
    SELECT * FROM (
      SELECT 
        ROW_NUMBER() OVER (ORDER BY userid) AS serial_no,
        userid,
        name,
        age
      FROM Users
    ) AS temp
    WHERE serial_no BETWEEN ${start} AND ${end}
  `;

  const countResult = await sql.query`
    SELECT COUNT(*) AS total FROM Users
  `;

  const total = countResult.recordset[0].total;

  res.json({
    page,
    totalPages: Math.ceil(total / limit), //Ceil -Round UP to the nearest whole number
    data: result.recordset,
  });
});

/* ================================
   FRONTEND
================================ */

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "pgindex.html"));
});

// START
app.listen(3000, () => console.log("🚀 http://localhost:3000"));
