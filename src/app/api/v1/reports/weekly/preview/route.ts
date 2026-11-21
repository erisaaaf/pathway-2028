import { z } from "zod";
import { route } from "@/lib/api/handler";
import { generateDigestForUser } from "@/modules/notifications/service";

/** Preview (and optionally test-send) this week's recap (Doc 10 §4). */
export const POST = route({ body: z.object({ send_test: z.boolean().default(false) }).strict(), rateLimit: { bucket: "digest-preview", limit: 10, windowSeconds: 3600 } }, async ({ user, body }) => {
  const r = await generateDigestForUser(user.id, { preview: true, sendTest: body.send_test });
  return r;
});
