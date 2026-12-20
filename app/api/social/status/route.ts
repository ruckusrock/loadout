import { connection } from "next/server";
import { socialStatus } from "@/lib/social/server";

export async function GET() {
  await connection();
  return Response.json(socialStatus());
}
