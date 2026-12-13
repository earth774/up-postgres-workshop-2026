import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

const productSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  price: z.number().min(0),
  stock: z.number().int().min(0).optional(),
});

const isP2025 = (error: unknown) =>
  (error as { code?: string } | null)?.code === "P2025";

const parseId = (id: string) => (/^\d+$/.test(id) ? Number(id) : null);

export const products = Router();

products.get("/", async (_req, res) => {
  const list = await prisma.product.findMany({ orderBy: { id: "asc" } });
  res.json(list);
});

products.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(404).json({ error: "not found" });
    return;
  }
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) {
    res.status(404).json({ error: "not found" });
    return;
  }
  res.json(product);
});

products.post("/", async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const product = await prisma.product.create({ data: parsed.data });
  res.status(201).json(product);
});

products.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(404).json({ error: "not found" });
    return;
  }
  const parsed = productSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  try {
    const product = await prisma.product.update({
      where: { id },
      data: parsed.data,
    });
    res.json(product);
  } catch (error) {
    if (isP2025(error)) {
      res.status(404).json({ error: "not found" });
      return;
    }
    throw error;
  }
});

products.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(404).json({ error: "not found" });
    return;
  }
  try {
    await prisma.product.delete({ where: { id } });
    res.status(204).end();
  } catch (error) {
    if (isP2025(error)) {
      res.status(404).json({ error: "not found" });
      return;
    }
    throw error;
  }
});
