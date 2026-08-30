import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/**
 * Liveness/readiness probe for Docker and any reverse proxy in front of it.
 * It touches the database, because a container that cannot read its catalogue
 * is not actually healthy even though the HTTP server is answering.
 */
export async function GET() {
  try {
    const species = await prisma.fishSpecies.count();
    return NextResponse.json({ status: "ok", species });
  } catch {
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}
