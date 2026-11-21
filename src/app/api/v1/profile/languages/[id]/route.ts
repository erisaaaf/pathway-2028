import { ownedItem } from "@/lib/api/crud";
import { languageSkill } from "@/lib/validation/schemas";
export const { PATCH, DELETE } = ownedItem("language_skills", languageSkill.partial());
