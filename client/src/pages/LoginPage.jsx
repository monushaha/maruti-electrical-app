import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Zap, ShieldCheck, Smartphone, Mail, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../utils/api';

export default function LoginPage() {
  const { login, register, loginWithOtp, shopSettings } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('password'); // 'password' | 'otp' | 'register'
  const [busy, setBusy] = useState(false);

  // Password login
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // OTP login
  const [otpPhone, setOtpPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');

  // Register
  const [regForm, setRegForm] = useState({ name: '', phone: '', email: '', password: '', address: '', state: 'Maharashtra', gstin: '' });

  const redirectAfterLogin = (user) => {
    if (user.role === 'ADMIN' || user.role === 'STAFF') navigate('/admin');
    else navigate('/customer');
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const user = await login(identifier, password);
      toast.success(`Welcome back, ${user.name}!`);
      redirectAfterLogin(user);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRequestOtp = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/auth/request-otp', { phone: otpPhone });
      setOtpSent(true);
      if (data.demoOtp) {
        setDemoOtpHint(data.demoOtp);
        toast.success(`Demo OTP: ${data.demoOtp}`, { duration: 8000 });
      } else {
        toast.success('OTP sent to your phone');
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const user = await loginWithOtp(otpPhone, otpCode);
      toast.success(`Logged in as ${user.name}`);
      redirectAfterLogin(user);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const user = await register(regForm);
      toast.success('Account created successfully!');
      redirectAfterLogin(user);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = (id, pw) => {
    setMode('password');
    setIdentifier(id);
    setPassword(pw);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950 p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center text-white">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500 shadow-lg shadow-brand-500/30">
            <Zap className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">{shopSettings?.shopName || 'Maruti Electrical'}</h1>
          <p className="mt-1 text-xs text-slate-300">Admin Billing Portal &amp; Customer Store Portal</p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-2xl">
          {/* Mode Tabs */}
          <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode('password')}
              className={`rounded-lg py-2 transition ${mode === 'password' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => setMode('otp')}
              className={`rounded-lg py-2 transition ${mode === 'otp' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
            >
              Phone OTP
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`rounded-lg py-2 transition ${mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
            >
              Sign Up
            </button>
          </div>

          {mode === 'password' && (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Email or 10-digit Phone</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    className="input-field pl-9"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="admin@marutielectrical.in or 8638622914"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
                <input
                  type="password"
                  className="input-field"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                />
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
                {busy ? 'Signing in...' : 'Sign In'} <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {mode === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Customer Mobile Number</label>
                <div className="relative">
                  <Smartphone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    className="input-field pl-9"
                    value={otpPhone}
                    onChange={(e) => setOtpPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    required
                  />
                </div>
              </div>
              {!otpSent ? (
                <button type="button" onClick={handleRequestOtp} disabled={busy || otpPhone.replace(/\D/g, '').length < 10} className="btn-primary w-full py-2.5">
                  {busy ? 'Sending...' : 'Send OTP'}
                </button>
              ) : (
                <>
                  {demoOtpHint && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      Demo OTP code: <strong className="font-mono text-sm">{demoOtpHint}</strong>
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Enter 6-Digit OTP</label>
                    <input
                      className="input-field text-center font-mono text-lg tracking-widest"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                      maxLength={6}
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={handleRequestOtp} className="btn-secondary text-xs">Resend</button>
                    <button type="submit" disabled={busy} className="btn-primary flex-1 py-2.5">
                      {busy ? 'Verifying...' : 'Verify & Login'}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name *</label>
                  <input className="input-field" value={regForm.name} onChange={(e) => setRegForm({ ...regForm, name: e.target.value })} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Phone (10 digits) *</label>
                  <input className="input-field" value={regForm.phone} onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })} required />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Email (optional)</label>
                <input type="email" className="input-field" value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Password *</label>
                <input type="password" className="input-field" value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} minLength={6} required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Delivery Address</label>
                <input className="input-field" value={regForm.address} onChange={(e) => setRegForm({ ...regForm, address: e.target.value })} />
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
                {busy ? 'Creating...' : 'Create Customer Account'}
              </button>
            </form>
          )}

          {/* Quick Demo Accounts */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-2 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5" /> Quick Demo Logins
            </p>
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <button type="button" onClick={() => fillDemo('admin@marutielectrical.in', 'Admin@123')} className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 font-semibold text-amber-800 hover:bg-amber-100">
                Admin
              </button>
              <button type="button" onClick={() => fillDemo('staff@marutielectrical.in', 'Staff@123')} className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 font-semibold text-blue-800 hover:bg-blue-100">
                Staff
              </button>
              <button type="button" onClick={() => fillDemo('9820123456', 'Customer@123')} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100">
                Customer
              </button>
            </div>
          </div>
        </div>

        <div className="text-center">
          <Link to="/customer" className="text-xs font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-4">
            Browse Customer Store Catalog without signing in →
          </Link>
        </div>
      </div>
    </div>
  );
}
