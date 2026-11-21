import { ownedCollection } from "@/lib/api/crud";
import { milestoneCreate } from "@/lib/validation/schemas";
export const { GET, POST } = ownedCollection("roadmap_milestones", milestoneCreate, "target_date");
