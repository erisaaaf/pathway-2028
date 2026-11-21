import { route } from "@/lib/api/handler";
import { suggestionsFor } from "@/modules/roadmap/service";

export const GET = route({}, async ({ supabase, user }) => suggestionsFor(supabase, user.id));
