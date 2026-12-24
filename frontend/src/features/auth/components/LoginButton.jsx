import { useState } from 'react'
import { LogIn } from 'lucide-react'
import AuthPopover from './AuthPopover'
import GoogleIcon from './GoogleIcon'
import { signInWithGoogle } from '../lib/googleAuth'
import { signInWithEmail, signUpWithEmail } from '../lib/emailAuth'

const TRIGGER_VARIANTS = {
  dark: 'border-white/20 bg-white/10 text-white hover:bg-white/20',
  light: 'border-gray-200 bg-white text-gray-700 shadow-sm hover:bg-gray-50',
}

const INPUT_CLASS =
  'w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs text-gray-800 outline-none focus:border-[#564C8E]'

export default function LoginButton({ variant = 'dark' }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const handleEmailAuth = async (mode, close) => {
    setBusy(true)
    setError(null)
    try {
      const auth = mode === 'signup' ? signUpWithEmail : signInWithEmail
      const { data, error: authError } = await auth(email.trim(), password)
      if (authError) throw authError
      if (!data.session) {
        setError('Revisá tu correo para confirmar la cuenta antes de ingresar.')
        return
      }
      close()
    } catch (err) {
      setError(err?.message ?? 'No se pudo iniciar sesión. Intentá de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthPopover
      align={variant === 'light' ? 'left' : 'right'}
      trigger={({ toggle, open }) => (
        <button
          type="button"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${TRIGGER_VARIANTS[variant]}`}
        >
          <LogIn className="h-3.5 w-3.5" />
          Login
        </button>
      )}
    >
      {({ close }) => (
        <div className="w-64 rounded-xl border border-gray-200 bg-white p-3 shadow-2xl">
          <p className="mb-2 px-1 text-xs font-medium text-gray-500">
            Ingresá para guardar tu sesión
          </p>
          <button
            type="button"
            onClick={() => {
              close()
              signInWithGoogle()
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition-colors hover:bg-gray-50"
          >
            <GoogleIcon className="h-4 w-4" />
            Continuar con Google
          </button>

          <div className="my-3 flex items-center gap-2 text-[10px] uppercase tracking-wide text-gray-400">
            <span className="h-px flex-1 bg-gray-200" />
            o con email
            <span className="h-px flex-1 bg-gray-200" />
          </div>

          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault()
              handleEmailAuth('signin', close)
            }}
          >
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="correo@ejemplo.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={INPUT_CLASS}
            />
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Contraseña"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={INPUT_CLASS}
            />
            {error ? <p className="px-1 text-[11px] text-red-600">{error}</p> : null}
            <div className="flex gap-1.5 pt-0.5">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-lg bg-[#564C8E] px-2 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {busy ? 'Ingresando...' : 'Ingresar'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleEmailAuth('signup', close)}
                className="rounded-lg border border-gray-200 px-2 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Crear cuenta
              </button>
            </div>
          </form>
        </div>
      )}
    </AuthPopover>
  )
}
