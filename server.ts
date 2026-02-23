import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("properties.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS properties (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL,
    location TEXT NOT NULL,
    type TEXT NOT NULL, -- Casa, Apartamento, Terreno, Local
    operation TEXT NOT NULL, -- Venta, Alquiler
    bedrooms INTEGER,
    bathrooms INTEGER,
    area INTEGER,
    garage INTEGER,
    images TEXT, -- JSON array of image URLs
    featured INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL
  );
`);

// Seed data if empty
const count = db.prepare("SELECT COUNT(*) as count FROM properties").get() as { count: number };
if (count.count === 0) {
  const insert = db.prepare(`
    INSERT INTO properties (title, description, price, location, type, operation, bedrooms, bathrooms, area, garage, images, featured)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insert.run(
    "Villa Moderna en Marbella",
    "Espectacular villa de lujo con vistas al mar y piscina infinita.",
    2500000,
    "Marbella, Málaga",
    "Casa",
    "Venta",
    5,
    6,
    450,
    3,
    JSON.stringify(["https://picsum.photos/seed/villa1/1200/800", "https://picsum.photos/seed/villa1-2/1200/800"]),
    1
  );

  insert.run(
    "Ático de Lujo en Madrid",
    "Ático exclusivo en el barrio de Salamanca con terraza privada.",
    1200000,
    "Madrid, Centro",
    "Apartamento",
    "Venta",
    3,
    3,
    180,
    2,
    JSON.stringify(["https://picsum.photos/seed/apt1/1200/800", "https://picsum.photos/seed/apt1-2/1200/800"]),
    1
  );

  insert.run(
    "Apartamento Moderno en Barcelona",
    "Apartamento recién reformado cerca de la playa.",
    3500,
    "Barcelona, Poblenou",
    "Apartamento",
    "Alquiler",
    2,
    2,
    95,
    1,
    JSON.stringify(["https://picsum.photos/seed/apt2/1200/800"]),
    0
  );
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/properties", (req, res) => {
    const { type, operation, minPrice, maxPrice, bedrooms } = req.query;
    let query = "SELECT * FROM properties WHERE 1=1";
    const params: any[] = [];

    if (type) {
      query += " AND type = ?";
      params.push(type);
    }
    if (operation) {
      query += " AND operation = ?";
      params.push(operation);
    }
    if (minPrice) {
      query += " AND price >= ?";
      params.push(Number(minPrice));
    }
    if (maxPrice) {
      query += " AND price <= ?";
      params.push(Number(maxPrice));
    }
    if (bedrooms) {
      query += " AND bedrooms >= ?";
      params.push(Number(bedrooms));
    }

    query += " ORDER BY created_at DESC";
    const properties = db.prepare(query).all(...params);
    res.json(properties);
  });

  app.get("/api/properties/featured", (req, res) => {
    const properties = db.prepare("SELECT * FROM properties WHERE featured = 1 LIMIT 6").all();
    res.json(properties);
  });

  app.get("/api/properties/:id", (req, res) => {
    const property = db.prepare("SELECT * FROM properties WHERE id = ?").get(req.params.id);
    if (property) {
      res.json(property);
    } else {
      res.status(404).json({ error: "Property not found" });
    }
  });

  app.post("/api/contact", (req, res) => {
    const { name, email, phone, message } = req.body;
    console.log("Contact form submission:", { name, email, phone, message });
    // In a real app, send email here
    res.json({ success: true, message: "Mensaje enviado con éxito" });
  });

  // Admin Routes (Simplified for demo)
  app.post("/api/admin/login", (req, res) => {
    const { username, password } = req.body;
    if (username === "admin" && password === "admin123") {
      res.json({ success: true, token: "fake-jwt-token" });
    } else {
      res.status(401).json({ error: "Credenciales inválidas" });
    }
  });

  app.post("/api/admin/properties", (req, res) => {
    const { title, description, price, location, type, operation, bedrooms, bathrooms, area, garage, images, featured } = req.body;
    const stmt = db.prepare(`
      INSERT INTO properties (title, description, price, location, type, operation, bedrooms, bathrooms, area, garage, images, featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(title, description, price, location, type, operation, bedrooms, bathrooms, area, garage, JSON.stringify(images), featured ? 1 : 0);
    res.json({ id: info.lastInsertRowid });
  });

  app.delete("/api/admin/properties/:id", (req, res) => {
    db.prepare("DELETE FROM properties WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
