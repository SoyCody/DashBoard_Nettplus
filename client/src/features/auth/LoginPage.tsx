import { AlertCircle, ArrowRight, AtSign, Eye, EyeOff, LockKeyhole, ShieldCheck, Zap } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../lib/api';
import { useAuth } from './AuthContext';

function Notice({ tone, title, children }: { tone: 'error' | 'warning'; title?: string; children: React.ReactNode }) {
  const styles = tone === 'error'
    ? 'bg-nettplus-red-container text-nettplus-on-red-container'
    : 'bg-amber-50 text-amber-800';
  return (
    <div role="alert" className={`flex gap-3 rounded-lg p-3.5 ${styles}`}>
      <AlertCircle className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${tone === 'error' ? 'text-nettplus-red' : 'text-amber-600'}`} />
      <div className="space-y-0.5">
        {title ? <p className={`text-title font-semibold leading-5 ${tone === 'error' ? 'text-nettplus-red' : ''}`}>{title}</p> : null}
        <p className="text-caption">{children}</p>
      </div>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { error: authError, login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      await login(usuario, password);
      navigate('/dashboard');
    } catch (caughtError) {
      setError(caughtError instanceof ApiError && caughtError.status === 401
        ? caughtError.message
        : caughtError instanceof Error ? caughtError.message : 'Error inesperado');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-nettplus-surface-low">
      {/* Panel izquierdo: identidad de marca */}
      <div className="relative flex w-[48%] flex-col justify-between overflow-hidden bg-gradient-to-br from-nettplus-blue via-nettplus-navy to-nettplus-deep p-16 text-white">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-nettplus-primary opacity-60 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -right-40 h-[500px] w-[500px] rounded-full bg-nettplus-lime opacity-20 blur-3xl" />
        <div className="pointer-events-none absolute left-1/3 top-1/2 h-80 w-80 rounded-full bg-nettplus-border opacity-10 blur-3xl" />
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-30" viewBox="0 0 614 1024" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-20 170 C 120 160, 260 260, 640 230" fill="none" stroke="#B9F612" strokeWidth="1.5" strokeDasharray="6 8" />
          <path d="M-20 310 C 180 300, 380 420, 640 440" fill="none" stroke="#DAE2FD" strokeWidth="1" />
          <path d="M150 0 C 260 140, 420 260, 640 280" fill="none" stroke="#DAE2FD" strokeWidth="1" />
          <path d="M-20 545 C 200 520, 420 560, 640 540" fill="none" stroke="#DAE2FD" strokeWidth="1" />
        </svg>

        <div className="relative z-10 flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-2xl font-bold text-nettplus-lime shadow-lg backdrop-blur">N</div>
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-h2 font-bold tracking-[1.2px]">NETTPLUS</p>
              <span className="h-2 w-2 rounded-full bg-nettplus-lime" />
            </div>
            <p className="eyebrow tracking-[1.1px] text-nettplus-lime">Fibra óptica</p>
          </div>
        </div>

        <div className="relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-nettplus-lime px-3.5 py-1.5 text-nettplus-deep shadow-lime">
            <Zap className="h-3.5 w-3.5 fill-current" />
            <span className="text-label font-bold uppercase tracking-[0.275px]">The Power of Fiber</span>
          </div>
          <div className="space-y-3">
            <h1 className="text-display font-bold">Dashboard de Nómina</h1>
            <p className="max-w-md text-title font-normal leading-[26px] text-nettplus-surface-high">
              Control de asistencia y reportes para Recursos Humanos
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-1.5 text-label font-semibold tracking-[0.44px] text-nettplus-surface-high">
          <ShieldCheck className="h-3.5 w-3.5 text-nettplus-lime" />
          <span>NETTPLUS · Recursos Humanos</span>
        </div>
      </div>

      {/* Panel derecho: formulario */}
      <div className="flex flex-1 items-center justify-center p-16">
        <div className="w-full max-w-[490px] space-y-6 rounded-xl bg-white p-10 shadow-card">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 rounded bg-nettplus-surface-container px-2.5 py-1 text-caption font-semibold text-nettplus-deep">
              <ShieldCheck className="h-3 w-3 text-nettplus-primary" />
              Acceso
            </span>
            <h2 className="pt-2 text-h2 font-bold text-nettplus-deep">Iniciar sesión</h2>
          </div>

          {location.state?.expired ? (
            <Notice tone="warning">La sesión se cerró por inactividad. Ingresa nuevamente.</Notice>
          ) : null}
          {location.state?.logoutError ? (
            <Notice tone="warning">{location.state.logoutError}</Notice>
          ) : null}
          {authError ? <Notice tone="error">{authError}</Notice> : null}

          <form className="space-y-5" onSubmit={handleSubmit}>
            <label className="block space-y-1.5">
              <span className="field-label block">Usuario</span>
              <div className="flex h-11 items-center gap-3 rounded-lg border border-transparent bg-nettplus-surface px-4 transition focus-within:border-nettplus-blue focus-within:bg-white focus-within:ring-2 focus-within:ring-nettplus-blue/20">
                <AtSign className="h-4 w-4 shrink-0 text-nettplus-outline" />
                <input
                  value={usuario}
                  onChange={(event) => setUsuario(event.target.value)}
                  className="w-full border-0 bg-transparent text-body text-nettplus-ink placeholder:text-nettplus-outline focus:outline-none"
                  placeholder="Ingrese su usuario"
                  autoComplete="username"
                  required
                />
              </div>
            </label>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="field-label">Contraseña</label>
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="inline-flex items-center gap-1 text-label font-semibold tracking-[0.44px] text-nettplus-primary hover:text-nettplus-navy"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showPassword ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
              <div className="flex h-11 items-center gap-3 rounded-lg border border-transparent bg-nettplus-surface px-4 transition focus-within:border-nettplus-blue focus-within:bg-white focus-within:ring-2 focus-within:ring-nettplus-blue/20">
                <LockKeyhole className="h-4 w-4 shrink-0 text-nettplus-outline" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full border-0 bg-transparent text-body text-nettplus-ink placeholder:text-nettplus-outline focus:outline-none"
                  placeholder="Ingrese su contraseña"
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            {error ? <Notice tone="error">{error}</Notice> : null}

            <button
              type="submit"
              disabled={isLoading}
              className="primary-button h-12 w-full text-title font-semibold"
            >
              {isLoading ? 'Ingresando...' : 'Ingresar'}
              {!isLoading ? <ArrowRight className="h-4 w-4" /> : null}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
