import { NextResponse } from "next/server";
import { crearOAuthClient, guardarToken } from "@/lib/google/oauth";

// GET /api/auth/google/callback?code=...  -> intercambia el code por tokens.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  if (error) {
    return NextResponse.redirect(`${origin}/?gmail=error`);
  }
  if (!code) {
    return NextResponse.redirect(`${origin}/?gmail=sin_code`);
  }

  try {
    const client = crearOAuthClient();
    const { tokens } = await client.getToken(code);
    await guardarToken(tokens);
    return NextResponse.redirect(`${origin}/?gmail=conectado`);
  } catch {
    return NextResponse.redirect(`${origin}/?gmail=error`);
  }
}
