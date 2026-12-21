import { transaction } from "@/lib/platform/db";
import { config } from "@/lib/platform/operations";
import { failure } from "@/lib/platform/http";
import { website } from "@/lib/platform/public-site";
export async function GET() {
  try {
    return Response.json(
      await transaction(async (tx) => ({
        ...(await config(tx)),
        website: await website(tx),
      })),
    );
  } catch (e) {
    return failure(e);
  }
}
