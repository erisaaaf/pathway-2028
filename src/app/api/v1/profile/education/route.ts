import { ownedCollection } from "@/lib/api/crud";
import { educationRecord } from "@/lib/validation/schemas";
export const { GET, POST } = ownedCollection("education_records", educationRecord, "start_date");
