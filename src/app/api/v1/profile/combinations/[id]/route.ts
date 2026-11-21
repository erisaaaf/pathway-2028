import { ownedItem } from "@/lib/api/crud";
import { z } from "zod";
export const { PATCH, DELETE } = ownedItem("degree_combination_preferences", z.object({ priority: z.number().int().min(1).max(10) }).strict());
