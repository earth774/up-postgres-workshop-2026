import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const products = Router();

const body = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  price: z.number().nonnegative(),
  stock: z.number().int().nonnegative().optional(), // ไม่ใส่ → DB ใช้ default 0
});
const patch = body.partial();

const idOf = (v: string) => (/^\d+$/.test(v) ? Number(v) : NaN);

products.get("/", async (_req, res) => {
  // SELECT * FROM products ORDER BY id ASC
  res.json(await prisma.product.findMany({ 
    orderBy: { id: "asc" } 
  }));
});

products.get("/:id", async (req, res) => {
  const id = idOf(req.params.id);
  const item = Number.isNaN(id) ? null : await prisma.product.findUnique({ where: { id } });
  if (!item) return res.status(404).json({ error: "not found" });
  res.json(item);
});

products.post("/", async (req, res) => {
  const parsed = body.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  res.status(201).json(await prisma.product.create({ data: parsed.data }));
});

products.patch("/:id", async (req, res) => {
  const id = idOf(req.params.id);
  const parsed = patch.safeParse(req.body);
  if (Number.isNaN(id)) return res.status(404).json({ error: "not found" });
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  try {
    res.json(await prisma.product.update({ where: { id }, data: parsed.data }));
  } catch {
    res.status(404).json({ error: "not found" });
  }
});

products.delete("/:id", async (req, res) => {
  const id = idOf(req.params.id);
  if (Number.isNaN(id)) return res.status(404).json({ error: "not found" });
  try {
    await prisma.product.delete({ where: { id } });
    res.status(204).end();
  } catch {
    res.status(404).json({ error: "not found" });
  }
});