import { connection } from "next/server";

// Lets the UI show whether live AI is on, without revealing anything about the key.
export async function GET() {
  await connection(); // evaluate at request time, not at build time
  return Response.json({ ai: Boolean(process.env.GROQ_API_KEY || process.env.LOADOUT_AI_ON) });
}
