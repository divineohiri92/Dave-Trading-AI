import { NextResponse } from 'next/server';
import { appUrl,googleCallback } from '@/lib/auth';
export const dynamic='force-dynamic';
export async function GET(){return NextResponse.json({origin:appUrl(),redirectUri:googleCallback()});}
