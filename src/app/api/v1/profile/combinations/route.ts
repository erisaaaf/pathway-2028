import { ownedCollection } from "@/lib/api/crud";
import { degreeCombination } from "@/lib/validation/schemas";
export const { GET, POST } = ownedCollection("degree_combination_preferences", degreeCombination, "priority");
