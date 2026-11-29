import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Shield, Stethoscope } from 'lucide-react';

const StaffEntryPage = () => {
  const navigate = useNavigate();

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 flex items-center justify-center p-4">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
        <button
          onClick={() => navigate('/')}
          className="mb-5 inline-flex items-center gap-2 text-sm text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al inicio
        </button>

        <div className="mb-5 text-center">
          <h1 className="text-xl font-bold text-slate-900">Ingreso del personal</h1>
          <p className="mt-1 text-sm text-slate-500">Seleccione su tipo de acceso</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            onClick={() => navigate('/ingresar/doctor')}
            className="flex flex-col items-center rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-center transition hover:border-teal-400 hover:bg-teal-50"
          >
            <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-cyan-500 text-white">
              <Stethoscope className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold text-slate-900">Ingreso Médico</span>
            <span className="mt-1 text-xs text-slate-500">Acceso al panel médico</span>
          </button>

          <button
            onClick={() => navigate('/ingresar/admin')}
            className="flex flex-col items-center rounded-xl border border-purple-200 bg-purple-50/70 p-4 text-center transition hover:border-purple-400 hover:bg-purple-50"
          >
            <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-indigo-500 text-white">
              <Shield className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold text-slate-900">Ingreso Administrador</span>
            <span className="mt-1 text-xs text-slate-500">Acceso al panel administrativo</span>
          </button>
        </div>
      </section>
    </main>
  );
};

export default StaffEntryPage;
