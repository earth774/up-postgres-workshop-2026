import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

const petSchema = z.object({
  name: z.string().trim().min(1),
  age: z.number().int().min(0),
});

const isP2025 = (error: unknown) =>
  (error as { code?: string } | null)?.code === "P2025";

const parseId = (id: string) => {
  if (!/^\d+$/.test(id)) return null;
  const n = Number(id);
  return Number.isSafeInteger(n) ? n : null;
};

export const pets = Router();

pets.get("/", async (_req, res) => {
  const list = await prisma.pet.findMany({ orderBy: { id: "asc" } });
  res.json(list);
});

pets.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(404).json({ error: "not found" });
    return;
  }
  const pet = await prisma.pet.findUnique({ where: { id } });
  if (!pet) {
    res.status(404).json({ error: "not found" });
    return;
  }
  res.json(pet);
});

pets.post("/", async (req, res) => {
  const parsed = petSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const pet = await prisma.pet.create({ data: parsed.data });
  res.status(201).json(pet);
});

pets.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(404).json({ error: "not found" });
    return;
  }
  const parsed = petSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  try {
    const pet = await prisma.pet.update({
      where: { id },
      data: parsed.data,
    });
    res.json(pet);
  } catch (error) {
    if (isP2025(error)) {
      res.status(404).json({ error: "not found" });
      return;
    }
    throw error;
  }
});

pets.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(404).json({ error: "not found" });
    return;
  }
  try {
    await prisma.pet.delete({ where: { id } });
    res.status(204).end();
  } catch (error) {
    if (isP2025(error)) {
      res.status(404).json({ error: "not found" });
      return;
    }
    throw error;
  }
});
