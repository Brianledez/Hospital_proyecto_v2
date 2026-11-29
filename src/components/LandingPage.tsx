import { useNavigate } from 'react-router-dom';
import React from 'react';
import { Heart, Calendar, Clock, Users, CheckCircle, ArrowRight, LogIn, ClipboardList } from 'lucide-react';

const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-xl border-b border-slate-200/60 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5">
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 sm:gap-4">
            <div className="flex justify-start">
              <img
                src="/images/logo-hospital-vargas.png"
                alt="Hospital José María Vargas"
                className="h-12 w-12 object-contain sm:h-16 sm:w-16"
              />
            </div>
            <div className="text-center">
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">MediCitas</h1>
              <p className="text-[10px] text-slate-500 sm:text-xs">Sistema de Citas Médicas</p>
            </div>
            <div className="flex justify-end">
              <img
                src="/images/logo-asociacion-clinicas-venezolanas.png"
                alt="Asociación Venezolana de Clínicas y Hospitales"
                className="h-12 w-20 object-contain sm:h-16 sm:w-32"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-cyan-700">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg%20width%3D%2260%22%20height%3D%2260%22%20viewBox%3D%220%200%2060%2060%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20fill%3D%22none%22%20fill-rule%3D%22evenodd%22%3E%3Cg%20fill%3D%22%23ffffff%22%20fill-opacity%3D%220.05%22%3E%3Cpath%20d%3D%22M36%2034v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6%2034v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6%204V0H4v4H0v2h4v4h2V6h4V4H6z%22%2F%3E%3C%2Fg%3E%3C%2Fg%3E%3C%2Fsvg%3E')] opacity-30"></div>
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-400/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2"></div>
        
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/10 backdrop-blur-sm rounded-full text-white/90 text-xs font-medium mb-3">
              <Heart className="w-4 h-4" />
              Sistema de Citas Médicas
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2 tracking-tight">
              Sistema de Citas
            </h1>
            <h2 className="text-lg sm:text-xl font-semibold text-blue-100 mb-3">
              Hospital José María Vargas
            </h2>
            <p className="text-sm sm:text-base text-blue-100 max-w-xl mx-auto mb-5">
              Solicite su cita médica de forma rápida y sencilla.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => navigate('/solicitar-cita')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white text-blue-700 font-bold rounded-xl shadow-xl hover:bg-blue-50 hover:scale-[1.02] transition-all"
              >
                <Calendar className="w-5 h-5" />
                Agendar Cita
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                onClick={() => navigate('/ingresar')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white/10 text-white font-semibold border border-white/40 rounded-xl hover:bg-white/20 transition-all"
              >
                <LogIn className="w-5 h-5" />
                Ingresar
              </button>
              <button
                onClick={() => navigate('/mis-citas')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white/10 text-white font-semibold border border-white/40 rounded-xl hover:bg-white/20 transition-all"
              >
                <ClipboardList className="w-5 h-5" />
                Mis solicitudes
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-8 sm:py-10 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">
              ¿Por qué usar MediCitas?
            </h2>
            <p className="text-sm text-slate-600 max-w-xl mx-auto">
              Un sistema moderno y eficiente para gestionar sus citas médicas
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="text-center p-3 rounded-xl border border-slate-100">
              <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-2">
                <Calendar className="w-5 h-5 text-blue-600" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 mb-1">Reserva Fácil</h3>
              <p className="text-slate-600 text-xs">
                Agende su cita en minutos, seleccionando especialidad y turno.
              </p>
            </div>

            <div className="text-center p-3 rounded-xl border border-slate-100">
              <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center mx-auto mb-2">
                <Clock className="w-5 h-5 text-emerald-600" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 mb-1">Disponibilidad Real</h3>
              <p className="text-slate-600 text-xs">
                Consulte horarios disponibles en tiempo real.
              </p>
            </div>

            <div className="text-center p-3 rounded-xl border border-slate-100">
              <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center mx-auto mb-2">
                <Users className="w-5 h-5 text-purple-600" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 mb-1">Gestión Integral</h3>
              <p className="text-slate-600 text-xs">
                Administre pacientes, médicos y citas desde un solo lugar.
              </p>
            </div>

            <div className="text-center p-3 rounded-xl border border-slate-100">
              <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center mx-auto mb-2">
                <CheckCircle className="w-5 h-5 text-amber-600" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 mb-1">Confirmación Pendiente</h3>
              <p className="text-slate-600 text-xs">
                Su solicitud quedará pendiente hasta la revisión del administrador.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-3">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-blue-600 to-cyan-600 rounded-xl">
                <Heart className="w-4 h-4 text-white" />
              </div>
              <div>
                <span className="font-semibold">MediCitas</span>
                <p className="text-xs text-slate-400">Hospital José María Vargas</p>
              </div>
            </div>
            <p className="text-center text-sm text-slate-400 sm:text-right">
              © {new Date().getFullYear()} Todos los derechos reservados.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
