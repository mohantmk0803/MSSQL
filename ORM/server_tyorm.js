//npm install typeorm reflect-metadata mssql

require("reflect-metadata");
const express = require("express");
const path = require("path");
const { DataSource } = require("typeorm");
const User = require("./user"); // entity

require("dotenv").config();

const app = express();
app.use(express.json());

// ✅ Serve frontend
app.use(express.static(__dirname));

/* ================================
   DATABASE (TypeORM)
================================ */

const AppDataSource = new DataSource({
  type: "mssql",
  host: process.env.DB_SERVER,
  port: 1433,
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  synchronize: false, // DON'T change schema automatically
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
  entities: [User],
});

AppDataSource.initialize()
  .then(() => console.log("✅ TypeORM Connected"))
  .catch((err) => console.log("❌ DB Error:", err));

/* ================================
   HEALTH
================================ */

app.get("/api/health", (req, res) => {
  res.json({ status: "OK", time: new Date() });
});

/* ================================
   CRUD USING ORM
================================ */

// CREATE
app.post("/api/users", async (req, res) => {
  try {
    const repo = AppDataSource.getRepository("User");

    const user = repo.create(req.body);
    const saved = await repo.save(user);

    res.status(201).json(saved);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// READ
app.get("/api/users", async (req, res) => {
  const repo = AppDataSource.getRepository("User");

  const { search } = req.query;

  let users;

  if (search) {
    users = await repo
      .createQueryBuilder("user")
      .where("LOWER(user.name) LIKE LOWER(:search)", {
        search: `%${search}%`,
      })
      .getMany();
  } else {
    users = await repo.find();
  }

  res.json(users);
});

// UPDATE
app.put("/api/users/:id", async (req, res) => {
  const repo = AppDataSource.getRepository("User");

  const id = Number(req.params.id);

  await repo.update(id, req.body);

  const updated = await repo.findOneBy({ userid: id });

  if (!updated) {
    return res.status(404).json({ error: "User not found" });
  }

  res.json(updated);
});

// DELETE
app.delete("/api/users/:id", async (req, res) => {
  const repo = AppDataSource.getRepository("User");

  const id = Number(req.params.id);

  const user = await repo.findOneBy({ userid: id });

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  await repo.delete(id);

  res.json({ message: "Deleted", id });
});

/* ================================
   ✅ PAGINATION + NUMBERING
================================ */

app.get("/api/users-paged", async (req, res) => {
  const repo = AppDataSource.getRepository("User");

  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 3;

  const [data, total] = await repo.findAndCount({
    order: { userid: "ASC" },
    skip: (page - 1) * limit,
    take: limit,
  });

  // ✅ Add serial number manually
  const finalData = data.map((item, index) => ({
    serial_no: (page - 1) * limit + index + 1,
    ...item,
  }));

  res.json({
    page,
    totalPages: Math.ceil(total / limit),
    data: finalData,
  });
});

/* ================================
   FRONTEND
================================ */

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

/* ================================
   START SERVER
================================ */

app.listen(3000, () => console.log("🚀 http://localhost:3000"));
