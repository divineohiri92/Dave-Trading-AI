import { NextRequest,NextResponse } from 'next/server';
import { verifySession } from '@/lib/auth';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){const user=verifySession(req.cookies.get('dave_session')?.value);return NextResponse.json({user:user?{name:user.name,email:user.email,picture:user.picture}:null});}
