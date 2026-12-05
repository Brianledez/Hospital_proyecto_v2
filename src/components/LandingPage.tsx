import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle,
  ClipboardList,
  Clock,
  Heart,
  Landmark,
  LogIn,
  Users,
} from 'lucide-react';

const LandingPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-slate-900">
      <header className="sticky top-0 z-50 bg-[#287a3e] text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/images/logo-asociacion-clinicas-venezolanas.png"
              alt="Hospital Vargas de Caracas"
              className="h-12 w-12 rounded-full bg-white p-1 object-contain sm:h-14 sm:w-14"
            />
            <div>
              <p className="text-sm font-bold tracking-tight text-white sm:text-base">
                Hospital Vargas de Caracas
              </p>
              <p className="text-xs text-[#e1f0e2]">MediCitas · Sistema de citas médicas</p>
            </div>
          </div>
          <nav className="flex items-center gap-2 sm:gap-3">
            <a
              href="#historia"
              className="hidden px-3 py-2 text-sm font-medium text-white/90 transition hover:text-white sm:inline-flex"
            >
              Nuestra historia
            </a>
            <button
              onClick={() => navigate('/ingresar')}
              className="inline-flex items-center gap-2 rounded-lg border border-white/50 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/10 sm:px-4"
            >
              <LogIn className="h-4 w-4" />
              Ingresar
            </button>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#d6ecd5] via-[#e6f3e2] to-[#d1e9d3]">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_78%_20%,rgba(88,163,91,0.18),transparent_46%)]" />
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:py-24">
            <div className="max-w-2xl">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#b8d4b8] bg-white/75 px-3 py-1.5 text-xs font-semibold tracking-wide text-[#286238]">
                <Heart className="h-4 w-4 text-[#388249]" />
                Hospital Vargas de Caracas
              </div>
              <h1 className="text-4xl font-semibold leading-tight tracking-tight text-[#183d28] sm:text-5xl lg:text-5xl">
                <span className="block">Un legado de cuidado.</span>
                <span className="block text-[#328247]">Más cerca de ti.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-[#405c48] sm:text-lg">
                Conoce el legado del Hospital Vargas y gestiona tus solicitudes de cita médica
                de forma sencilla desde MediCitas.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  onClick={() => navigate('/solicitar-cita')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#328247] px-5 py-3.5 font-bold text-white shadow-lg shadow-[#286238]/20 transition hover:bg-[#286b39]"
                >
                  <Calendar className="h-5 w-5" />
                  Solicitar una cita
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => navigate('/mis-citas')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#78a67d] bg-white/75 px-5 py-3.5 font-semibold text-[#245333] transition hover:bg-white"
                >
                  <ClipboardList className="h-5 w-5" />
                  Consultar mi solicitud
                </button>
              </div>
              <a
                href="#historia"
                className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#286238] transition hover:text-[#173f25]"
              >
                Descubre nuestra historia
                <ArrowDown className="h-4 w-4" />
              </a>
            </div>

            <div className="relative mx-auto w-full max-w-md">
              <div className="absolute -inset-4 rounded-[2rem] border border-white/10" />
              <div className="relative overflow-hidden rounded-3xl border border-[#c6dec7] bg-white p-6 shadow-2xl shadow-[#326a3c]/15 sm:p-8">
                <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-[#d6ead6] blur-3xl" />
                <div className="relative flex min-h-72 flex-col items-center justify-center rounded-2xl border border-[#c6dec7] bg-[#f7fbf6] px-5 py-8 text-center">
                  <img
                    src="/images/logo-asociacion-clinicas-venezolanas.png"
                    alt="Sello del Hospital Vargas de Caracas"
                    className="h-40 w-40 object-contain sm:h-48 sm:w-48"
                  />
                  <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-[#328247]">
                    Caracas · Venezuela
                  </p>
                  <p className="mt-1 text-sm text-slate-600">Tradición médica desde 1891</p>
                </div>
                <div className="relative mt-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      MediCitas
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      Tu próximo paso hacia la atención médica
                    </p>
                  </div>
                  <Calendar className="h-9 w-9 shrink-0 rounded-xl bg-[#e0f0df] p-2 text-[#286238]" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="historia" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#38746d]">
                Nuestra historia
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                Un legado que sigue cuidando
              </h2>
              <p className="mt-4 leading-7 text-slate-600">
                El Hospital Vargas forma parte de la memoria médica de Caracas. Su historia
                combina atención a la comunidad y formación de generaciones de profesionales
                de la salud.
              </p>
              <a
                href="https://saber.ucv.ve/ojs/index.php/rev_gmc/article/view/17471"
                target="_blank"
                rel="noreferrer"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#28675f] underline decoration-[#9bbdb3] underline-offset-4 transition hover:text-[#173f3a]"
              >
                <BookOpen className="h-4 w-4" />
                Leer reseña histórica de la UCV
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e6f0e9] text-[#28675f]">
                  <Landmark className="h-5 w-5" />
                </div>
                <p className="mt-5 text-2xl font-semibold text-slate-900">1891</p>
                <h3 className="mt-1 font-semibold text-slate-800">Un hito en Caracas</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  La Gaceta Médica de Caracas recoge el inicio de la historia del Hospital
                  Vargas en la ciudad.
                </p>
              </article>
              <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f5efe0] text-[#94753c]">
                  <BookOpen className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-semibold text-slate-800">Salud y enseñanza</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Desde el siglo XIX, el hospital ha estado vinculado con la enseñanza clínica
                  de la Universidad Central de Venezuela.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white px-4 py-14 sm:px-6">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#38746d]">
                MediCitas
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                Un acceso más sencillo a tus citas
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 p-5">
                <Calendar className="h-5 w-5 text-[#38746d]" />
                <h3 className="mt-4 font-semibold">Solicitud fácil</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Elige especialidad, fecha y horario disponible.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-5">
                <Clock className="h-5 w-5 text-[#38746d]" />
                <h3 className="mt-4 font-semibold">Horarios disponibles</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Consulta los turnos habilitados antes de solicitar.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-5">
                <Users className="h-5 w-5 text-[#38746d]" />
                <h3 className="mt-4 font-semibold">Atención organizada</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  El equipo administrativo revisa cada solicitud.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-5">
                <CheckCircle className="h-5 w-5 text-[#38746d]" />
                <h3 className="mt-4 font-semibold">Seguimiento</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Revisa el estado de tu solicitud cuando quieras.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#236b38] px-4 py-8 text-white sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 sm:flex-row">
          <div className="flex items-center gap-3">
            <img
              src="/images/logo-asociacion-clinicas-venezolanas.png"
              alt=""
              className="h-10 w-10 object-contain"
            />
            <div>
              <p className="font-semibold">Hospital Vargas de Caracas</p>
              <p className="text-xs text-slate-300">MediCitas · Sistema de citas médicas</p>
            </div>
          </div>
          <p className="text-center text-xs text-slate-300 sm:text-right">
            © {new Date().getFullYear()} · Información histórica: Gaceta Médica de Caracas, UCV
          </p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
