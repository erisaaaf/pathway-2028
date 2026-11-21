import { ownedItem } from "@/lib/api/crud";
import { profileItem } from "@/lib/validation/schemas";
export const { PATCH, DELETE } = ownedItem("profile_items", profileItem.partial());
