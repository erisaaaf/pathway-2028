import { ownedItem } from "@/lib/api/crud";
import { educationRecord } from "@/lib/validation/schemas";
export const { PATCH, DELETE } = ownedItem("education_records", educationRecord.partial());
