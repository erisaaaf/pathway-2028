import { ownedCollection } from "@/lib/api/crud";
import { profileItem } from "@/lib/validation/schemas";
export const { GET, POST } = ownedCollection("profile_items", profileItem);
