'use client';
import { useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

type AuthNotice = { title: string; body: string };
const explanations: Record<string, AuthNotice> = {
  not_configured: { title: 'Google sign-in is not configured', body: 'The deployment is missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET. Add both to Vercel and redeploy.' },
  token_exchange: { title: 'Google could not verify this app', body: 'The OAuth token exchange failed. Check that GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET belong to the same Google Web OAuth client. If the reason is invalid_grant, make sure the authorized redirect URI below exactly matches the URI configured in Google Cloud Console, then start a fresh sign-in.' },
  state_mismatch: { title: 'Sign-in expired or did not match', body: 'The sign-in request expired or the browser did not return the expected security cookie. Start again in the same browser tab and allow cookies for this site.' },
  profile_verification: { title: 'Google profile could not be verified', body: 'Google did not return a verified email profile for this account. Try another Google account.' },
  cancelled: { title: 'Sign-in was cancelled', body: 'You can try again whenever you are ready.' },
  oauth_failed: { title: 'Sign-in could not be completed', body: 'A server error interrupted Google sign-in. Try again; if it persists, verify the deployment configuration.' },
};
export default function AuthPage() {
  const [mode, setMode] = useState<'signin'|'signup'>('signin');
  const [callback, setCallback] = useState('');
  const [notice, setNotice] = useState<AuthNotice|null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('auth_error');
    if (code) {
      const base = explanations[code] || { title: 'Google sign-in failed', body: 'Try again. If the issue continues, verify the Google OAuth settings for this deployment.' };
      const reason = params.get('reason');
      const detail = reason === 'invalid_client'
        ? ' Google returned invalid_client: the OAuth client ID or client secret is incorrect, disabled, or from a different client.'
        : reason === 'unauthorized_client'
          ? ' Google returned unauthorized_client: the OAuth client type or consent-screen configuration does not allow this request.'
        : reason === 'invalid_grant'
          ? ' Google returned invalid_grant: the authorization code expired, was reused, or was exchanged with a different redirect URI.'
          : reason === 'redirect_uri_mismatch'
            ? ' Google reports that the redirect URI does not match the one registered in Google Cloud Console.'
            : '';
      setNotice({ ...base, body: base.body + detail });
    }
    fetch('/api/auth/config').then(r=>r.json()).then(d=>setCallback(String(d.redirectUri||''))).catch(()=>{});
  }, []);
  return <main className="auth-page">
    <div className="auth-top"><a href="/" className="auth-back"><ArrowLeft size={15}/> Back to Dave Trading AI</a><div className="auth-brand"><span>D.</span> DAVE <small>TRADING AI</small></div></div>
    <section className="auth-card">
      <div className="auth-icon"><ShieldCheck size={20}/></div>
      <p className="eyebrow">YOUR TRADING WORKSPACE</p>
      <h1>{mode==='signin'?'Welcome back':'Create your account'}</h1>
      <p className="auth-sub">{mode==='signin'?'Sign in securely to continue to your dashboard.':'Create a workspace profile using your Google account.'}</p>
      <div className="auth-tabs" role="tablist" aria-label="Account access">
        <button role="tab" aria-selected={mode==='signin'} className={mode==='signin'?'active':''} onClick={()=>setMode('signin')}>Sign in</button>
        <button role="tab" aria-selected={mode==='signup'} className={mode==='signup'?'active':''} onClick={()=>setMode('signup')}>Sign up</button>
      </div>
      {notice&&<div className="auth-notice" role="alert"><b>{notice.title}</b><span>{notice.body}</span></div>}
      <a className="google-signin" href="/api/auth/google"><span className="google-mark" aria-hidden="true">G</span>{mode==='signin'?'Continue with Google':'Create account with Google'}</a>
      <div className="auth-security"><ShieldCheck size={14}/><span>Secure Google sign-in. Your password is handled by Google and never shared with this app.</span></div>
      <p className="auth-disclaimer">First-time Google sign-in creates your workspace session. Dave Trading AI currently supports Google sign-in only; there are no separate email/password accounts.</p>
      {callback&&<details className="auth-redirect"><summary>OAuth setup details</summary><span>Register this exact URI as an Authorized redirect URI in Google Cloud Console:</span><code>{callback}</code></details>}
    </section>
    <footer className="auth-footer">By continuing, you agree to use market information for analysis only—not as investment advice.</footer>
  </main>;
}
