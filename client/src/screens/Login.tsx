import { useState } from 'react';
import { useApp } from '../lib/store';
import { api, setToken } from '../lib/api';
import { Screen, Header } from '../components/Screen';
import { Button, Field } from '../components/ui';

export function Login() {
  const { nav, back, reset, refresh, toast } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const res = await api.login(identifier.trim(), password);
      setToken(res.token);
      const me = await api.me();
      await refresh();
      if (me.facility) reset('home');
      else if (me.user.kycUpToDate) reset('eligibility');
      else reset('kyc');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Login failed');
      setBusy(false);
    }
  };

  return (
    <Screen
      statusTone="dark"
      header={<Header title="Log in" onBack={back} />}
      footer={
        <Button disabled={busy || !identifier || !password} onClick={submit}>
          {busy ? 'Logging in…' : 'Login'}
        </Button>
      }
    >
      <div className="space-y-4 px-5 pb-6">
        <p className="text-sm text-brand-ink/60">Welcome back. Log in to your Yaser account.</p>
        <Field
          label="Email or mobile"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="ahmed@example.jo"
          autoCapitalize="none"
        />
        <Field
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
        <p className="rounded-2xl bg-brand-cream p-3 text-xs text-brand-ink/55">
          Demo account: <b>ahmed@example.jo</b> / <b>password123</b>
        </p>
        <button
          onClick={() => nav('register')}
          className="w-full py-1 text-center text-sm font-semibold text-brand-orange"
        >
          New to Yaser? Create an account
        </button>
      </div>
    </Screen>
  );
}
