import { useState } from 'react';
import { useApp } from '../lib/store';
import { api } from '../lib/api';
import { Screen, Header } from '../components/Screen';
import { Button, Field } from '../components/ui';

export function Register() {
  const { nav, back, toast } = useApp();
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const valid =
    fullName.trim().length >= 2 && mobile.trim().length >= 6 && /\S+@\S+\.\S+/.test(email) && password.length >= 6;

  const submit = async () => {
    setBusy(true);
    try {
      const res = await api.register(fullName.trim(), mobile.trim(), email.trim(), password);
      nav('otp', { userId: res.userId, devOtp: res.devOtp, mobile: res.mobile });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not create account');
      setBusy(false);
    }
  };

  return (
    <Screen
      statusTone="dark"
      header={<Header title="Create your account" onBack={back} />}
      footer={
        <Button disabled={busy || !valid} onClick={submit}>
          {busy ? 'Creating…' : 'Create Account'}
        </Button>
      }
    >
      <div className="space-y-4 px-5 pb-6">
        <Field label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ahmed Al Mansoori" />
        <Field
          label="Mobile Number"
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          placeholder="+962 79 000 0000"
          inputMode="tel"
        />
        <Field
          label="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.jo"
          inputMode="email"
          autoCapitalize="none"
        />
        <Field
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 6 characters"
        />
        <button onClick={() => nav('login')} className="w-full py-1 text-center text-sm font-semibold text-brand-orange">
          Already registered? Log in
        </button>
      </div>
    </Screen>
  );
}
