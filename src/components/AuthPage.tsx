import React, { useState, useEffect } from 'react';
import { Heart, Mail, Lock, User, Phone, CreditCard, ArrowRight, Loader2, ArrowLeft, AlertCircle } from 'lucide-react';
import Input from './Input';

type UserRole = 'patient' | 'doctor' | 'admin';

interface AuthPageProps {
  selectedRole: UserRole;
  onLogin: (email: string, password: string) => Promise<{ success: boolean; error: string | null }>;
  loading: boolean;
  onBack: () => void;
}

const AuthPage: React.FC<AuthPageProps> = ({ selectedRole, onLogin, loading, onBack }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [cedula, setCedula] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Both admin and doctor can only login, not register publicly
  useEffect(() => {
    if (selectedRole === 'admin' || selectedRole === 'doctor') {
      setMode('login');
    }
  }, [selectedRole]);

  const getRoleConfig = () => {
    const configs = {
      patient: {
        title: 'Portal de Pacientes',
        subtitle: 'Gestione sus citas médicas',
        icon: User,
        gradient: 'from-emerald-500 to-green-500',
        bgGradient: 'from-emerald-50 to-green-50',
        borderColor: 'border-emerald-200',
        textColor: 'text-emerald-700',
      },
      doctor: {
        title: 'Portal de Médicos',
        subtitle: 'Gestione sus citas y disponibilidad',
        icon: User,
        gradient: 'from-teal-500 to-cyan-500',
        bgGradient: 'from-teal-50 to-cyan-50',
        borderColor: 'border-teal-200',
        textColor: 'text-teal-700',
      },
      admin: {
        title: 'Portal de Administración',
        subtitle: 'Administre el sistema de citas',
        icon: User,
        gradient: 'from-purple-500 to-indigo-500',
        bgGradient: 'from-purple-50 to-indigo-50',
        borderColor: 'border-purple-200',
        textColor: 'text-purple-700',
      },
    };
    return configs[selectedRole];
  };

  const roleConfig = getRoleConfig();
  const RoleIcon = roleConfig.icon;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setError('Las contraseñas no coinciden');
        setSubmitting(false);
        return;
      }
      if (password.length < 6) {
        setError('La contraseña debe tener al menos 6 caracteres');
        setSubmitting(false);
        return;
      }

      // Only patient registration is allowed
      if (selectedRole !== 'patient') {
        setError('El registro público no está disponible para este rol');
        setSubmitting(false);
        return;
      }

      try {
        const { supabase } = await import('../lib/supabase');
        
        const { data: authData, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              first_name: firstName,
              last_name: lastName,
              cedula,
              phone,
            },
          },
        });

        if (authError) throw authError;

        if (!authData.user) {
          throw new Error('Error al crear usuario');
        }

        setToast({ message: 'Cuenta creada exitosamente', type: 'success' });
      } catch (err) {
        console.error('Registration error:', err);
        setError(err instanceof Error ? err.message : 'Error al registrarse');
      }
    } else {
      const result = await onLogin(email, password);
      if (!result.success) {
        setError(result.error);
      }
    }

    setSubmitting(false);
  };

  const getRestrictedMessage = () => {
    if (selectedRole === 'admin') {
      return {
        title: 'Acceso Restringido',
        message: 'El acceso de administrador está restringido al personal autorizado del hospital. Los administradores son creados por el sistema.',
      };
    }
    if (selectedRole === 'doctor') {
      return {
        title: 'Acceso Solo para Médicos Registrados',
        message: 'Los médicos deben ser registrados por un administrador del hospital. Si es médico y necesita acceso, contacte al departamento de administración.',
      };
    }
    return null;
  };

  const restrictedInfo = getRestrictedMessage();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 flex items-center justify-center p-3">
      <div className="w-full max-w-sm">
        <button
          onClick={onBack}
          className="mb-3 flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm font-medium">Volver al inicio</span>
        </button>

        <div className="text-center mb-4">
          <div className={`inline-flex p-3 bg-gradient-to-br ${roleConfig.gradient} rounded-xl mb-2 shadow-lg`}>
            <RoleIcon className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-1">{roleConfig.title}</h1>
          <p className="text-sm text-slate-500">{roleConfig.subtitle}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden">
          {restrictedInfo && (
            <div className={`bg-gradient-to-r ${roleConfig.bgGradient} border-b ${roleConfig.borderColor} p-3`}>
              <div className="flex items-start gap-3">
                <AlertCircle className={`w-5 h-5 ${roleConfig.textColor} flex-shrink-0 mt-0.5`} />
                <div>
                  <p className={`text-sm font-medium ${roleConfig.textColor}`}>{restrictedInfo.title}</p>
                  <p className={`text-xs ${roleConfig.textColor} opacity-80 mt-1`}>
                    {restrictedInfo.message}
                  </p>
                </div>
              </div>
            </div>
          )}

          {selectedRole === 'patient' && (
            <div className="flex border-b border-slate-100">
              <button
                onClick={() => { setMode('login'); setError(null); }}
                className={`flex-1 py-4 px-6 text-sm font-semibold transition-all ${
                  mode === 'login'
                    ? `bg-gradient-to-r ${roleConfig.bgGradient} border-b-2 ${roleConfig.textColor}`
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                }`}
              >
                Iniciar Sesión
              </button>
              <button
                onClick={() => { setMode('register'); setError(null); }}
                className={`flex-1 py-4 px-6 text-sm font-semibold transition-all ${
                  mode === 'register'
                    ? `bg-gradient-to-r ${roleConfig.bgGradient} border-b-2 ${roleConfig.textColor}`
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                }`}
              >
                Registrarse
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="p-4 space-y-3">
            {mode === 'register' && selectedRole === 'patient' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative">
                    <div className="absolute left-3 top-9 text-slate-400 pointer-events-none z-10">
                      <User className="w-4 h-4" />
                    </div>
                    <Input
                      label="Nombre"
                      value={firstName}
                      onChange={setFirstName}
                      placeholder="Juan"
                      required
                    />
                  </div>
                  <Input
                    label="Apellido"
                    value={lastName}
                    onChange={setLastName}
                    placeholder="Pérez"
                    required
                  />
                </div>
                <div className="relative">
                  <div className="absolute left-3 top-9 text-slate-400 pointer-events-none z-10">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <Input
                    label="Cédula"
                    value={cedula}
                    onChange={setCedula}
                    placeholder="1234567890"
                    required
                  />
                </div>
                <div className="relative">
                  <div className="absolute left-3 top-9 text-slate-400 pointer-events-none z-10">
                    <Phone className="w-4 h-4" />
                  </div>
                  <Input
                    type="tel"
                    label="Teléfono"
                    value={phone}
                    onChange={setPhone}
                    placeholder="0991234567"
                    required
                  />
                </div>
              </>
            )}

            <div className="relative">
              <div className="absolute left-3 top-9 text-slate-400 pointer-events-none z-10">
                <Mail className="w-4 h-4" />
              </div>
              <Input
                type="email"
                label="Correo Electrónico"
                value={email}
                onChange={setEmail}
                placeholder="correo@ejemplo.com"
                required
              />
            </div>

            <div className="relative">
              <div className="absolute left-3 top-9 text-slate-400 pointer-events-none z-10">
                <Lock className="w-4 h-4" />
              </div>
              <Input
                type="password"
                label="Contraseña"
                value={password}
                onChange={setPassword}
                placeholder="••••••••"
                required
              />
            </div>

            {mode === 'register' && selectedRole === 'patient' && (
              <Input
                type="password"
                label="Confirmar Contraseña"
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="••••••••"
                required
              />
            )}

            {error && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
                <p className="text-sm text-red-600 font-medium">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || loading}
              className={`w-full py-3 bg-gradient-to-r ${roleConfig.gradient} text-white font-semibold rounded-xl shadow-lg hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2`}
            >
              {submitting || loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>{mode === 'login' ? 'Iniciando...' : 'Registrando...'}</span>
                </>
              ) : (
                <>
                  <span>{mode === 'login' ? 'Iniciar Sesión' : 'Crear Cuenta'}</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>

            {selectedRole === 'patient' && (
              <p className="text-center text-sm text-slate-500">
                {mode === 'login' ? '¿No tienes una cuenta? ' : '¿Ya tienes una cuenta? '}
                <button
                  type="button"
                  onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
                  className={`font-medium ${roleConfig.textColor} hover:underline`}
                >
                  {mode === 'login' ? 'Regístrate aquí' : 'Inicia sesión'}
                </button>
              </p>
            )}
          </form>
        </div>

        <p className="text-center text-xs text-slate-400 mt-3">
          © {new Date().getFullYear()} Hospital José María Vargas. Todos los derechos reservados.
        </p>
      </div>

      {toast && (
        <div className="fixed top-6 right-6 z-50 max-w-md bg-emerald-50 border border-emerald-200 rounded-2xl shadow-2xl p-4 flex items-center gap-4">
          <div className="p-2 bg-gradient-to-br from-emerald-500 to-green-500 rounded-xl">
            <Heart className="w-5 h-5 text-white" />
          </div>
          <p className="text-sm font-medium text-emerald-800">{toast.message}</p>
          <button onClick={() => setToast(null)} className="ml-auto text-emerald-500 hover:text-emerald-700">
            ×
          </button>
        </div>
      )}
    </div>
  );
};

export default AuthPage;
