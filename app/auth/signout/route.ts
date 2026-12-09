import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const url = new URL("/login", request.url);
  if (request.nextUrl.searchParams.has("inactif")) url.searchParams.set("inactif", "1");
  return NextResponse.redirect(url, 303);
}

export const POST = GET;
