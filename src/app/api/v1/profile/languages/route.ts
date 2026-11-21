import { ownedCollection } from "@/lib/api/crud";
import { languageSkill } from "@/lib/validation/schemas";
export const { GET, POST } = ownedCollection("language_skills", languageSkill);
