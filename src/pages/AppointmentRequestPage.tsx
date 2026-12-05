import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ArrowLeft, Calendar, Check, Clock, Stethoscope } from 'lucide-react';

interface Specialty {
  id: number;
  name: string;
}

interface Schedule {
  day_of_week: number;
  shift: 'day' | 'night';
  start_time: string;
  end_time: string;
}

interface DoctorScheduleRow {
  day_of_week: number;
  shift: 'day' | 'night';
  start_time: string;
  end_time: string;
}

interface SpecialtyDoctor {
  id: number;
}

interface SelectedSlot {
  schedule: Schedule;
  requestedDate: string;
  scheduleKey: string;
}

const AppointmentRequestPage: React.FC = () => {
  const navigate = useNavigate();
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('');
  const [selectedShift, setSelectedShift] = useState<'day' | 'night' | ''>('');
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<SelectedSlot | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | ''>('');
  const [loading, setLoading] = useState(false);
  const [scheduleError, setScheduleError] = useState('');
  const [loadingSpecialties, setLoadingSpecialties] = useState(true);
  const [specialtiesError, setSpecialtiesError] = useState('');

  useEffect(() => {
    const fetchSpecialties = async () => {
      try {
        const { data, error } = await supabase
          .from('specialties')
          .select('id, name')
          .eq('status', 'active')
          .order('name');

        if (error) {
          setSpecialtiesError(`No se pudieron cargar las especialidades: ${error.message}`);
          return;
        }

        setSpecialties(data || []);
      } catch (error) {
        setSpecialtiesError(
          `No se pudieron cargar las especialidades: ${
            error instanceof Error ? error.message : 'Error inesperado'
          }`,
        );
      } finally {
        setLoadingSpecialties(false);
      }
    };
    fetchSpecialties();
  }, []);

  // Cargar horarios cuando cambia especialidad o turno
  useEffect(() => {
    const fetchSchedules = async () => {
      if (!selectedSpecialty || !selectedShift) {
        setSchedules([]);
        setSelectedSlot(null);
        setSelectedDay('');
        return;
      }
      setLoading(true);
      setScheduleError('');

      const { data: doctorsData, error: doctorsError } = await supabase
        .from('doctors')
        .select('id')
        .eq('specialty_id', Number(selectedSpecialty))
        .eq('status', 'active');

      if (doctorsError) {
        setSchedules([]);
        setScheduleError(`Error al consultar médicos: ${doctorsError.message}`);
        setLoading(false);
        return;
      }

      if (!doctorsData || doctorsData.length === 0) {
        setSchedules([]);
        setScheduleError('No hay médicos para esta especialidad.');
        setLoading(false);
        return;
      }

      const doctors = doctorsData as SpecialtyDoctor[];
      const doctorIds = doctors.map((doctor) => doctor.id);

      const { data: schedulesData, error: schedulesError } = await supabase
        .from('doctor_schedules')
        .select('day_of_week, shift, start_time, end_time')
        .eq('shift', selectedShift)
        .in('doctor_id', doctorIds);

      if (schedulesError) {
        setSchedules([]);
        setScheduleError(`Error al consultar horarios: ${schedulesError.message}`);
        setLoading(false);
        return;
      }

      const uniqueSchedules = new Map<string, Schedule>();
      ((schedulesData || []) as DoctorScheduleRow[]).forEach((item) => {
        const key = `${item.day_of_week}-${item.shift}-${item.start_time}-${item.end_time}`;
        uniqueSchedules.set(key, {
          day_of_week: item.day_of_week,
          shift: item.shift,
          start_time: item.start_time,
          end_time: item.end_time,
        });
      });

      setSchedules(Array.from(uniqueSchedules.values()));
      setSelectedSlot(null);
      setSelectedDay('');
      setLoading(false);
    };
    fetchSchedules();
  }, [selectedSpecialty, selectedShift]);

  // Agrupar horarios por día
  const schedulesByDay = schedules.reduce((acc, schedule) => {
    const day = schedule.day_of_week;
    if (!acc[day]) acc[day] = [];
    acc[day].push(schedule);
    return acc;
  }, {} as Record<number, Schedule[]>);

  const dayNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const progressSteps = [
    { label: 'Especialidad', complete: Boolean(selectedSpecialty) },
    { label: 'Turno', complete: Boolean(selectedShift) },
    { label: 'Día y hora', complete: Boolean(selectedSlot) },
  ];

  const getNextDates = (dayOfWeek: number, count = 4) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const currentIsoDay = today.getDay() === 0 ? 7 : today.getDay();
    let daysUntilTarget = dayOfWeek - currentIsoDay;
    if (daysUntilTarget < 0) daysUntilTarget += 7;

    return Array.from({ length: count }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() + daysUntilTarget + index * 7);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    });
  };

  const handleAgendarCita = () => {
    if (!selectedSlot) return;
    const specialty = specialties.find((item) => item.id === Number(selectedSpecialty));
    // Navegar a la página de registro, pasando los datos
    navigate('/registro-paciente', {
      state: {
        schedule: selectedSlot.schedule,
        specialtyId: selectedSpecialty,
        specialtyName: specialty?.name || '',
        requestedDate: selectedSlot.requestedDate,
      },
    });
  };

  return (
    <div className="min-h-screen bg-[#f1f7ef]">
      <header className="bg-[#287a3e] text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/images/logo-asociacion-clinicas-venezolanas.png"
              alt=""
              className="h-11 w-11 rounded-full bg-white p-1 object-contain"
            />
            <div>
              <p className="text-sm font-bold sm:text-base">Hospital Vargas de Caracas</p>
              <p className="text-xs text-green-100">MediCitas · Solicitud de cita</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 rounded-lg border border-white/50 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Inicio</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-6 sm:py-10">
        <div className="mb-6">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#328247]">
            Nueva solicitud
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#183d28] sm:text-4xl">
            Solicita tu cita
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Selecciona una especialidad, un turno y un horario disponible. Después podrás
            completar tus datos para enviar la solicitud.
          </p>
        </div>

        <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-4">
          {progressSteps.map((step, index) => (
            <div
              key={step.label}
              className={`flex items-center gap-2 rounded-xl border px-3 py-3 sm:gap-3 sm:px-4 ${
                step.complete
                  ? 'border-[#8fbd94] bg-[#e2f1e2] text-[#245b31]'
                  : 'border-[#d7e3d5] bg-white text-slate-500'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  step.complete ? 'bg-[#328247] text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {step.complete ? <Check className="h-4 w-4" /> : index + 1}
              </span>
              <span className="text-xs font-semibold sm:text-sm">{step.label}</span>
            </div>
          ))}
        </div>

        <section className="overflow-hidden rounded-2xl border border-[#d7e3d5] bg-white shadow-sm">
          <div className="border-b border-[#e4ece2] px-5 py-4 sm:px-7">
            <h2 className="text-lg font-bold text-[#183d28] sm:text-xl">
              Elige cuándo quieres venir
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Los días y horarios se muestran según la disponibilidad del hospital.
            </p>
          </div>

          <div className="grid gap-7 p-5 sm:p-7 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="space-y-5">
              <div>
                <label htmlFor="specialty" className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Stethoscope className="h-4 w-4 text-[#328247]" />
                  1. Especialidad
                </label>
                <select
                  id="specialty"
                  value={selectedSpecialty}
                  disabled={loadingSpecialties || Boolean(specialtiesError)}
                  onChange={(e) => {
                    setSelectedSpecialty(e.target.value);
                    setSelectedShift('');
                  }}
                  className="w-full rounded-xl border border-[#cbdac9] bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#328247] focus:ring-4 focus:ring-[#328247]/15 disabled:bg-slate-50"
                >
                  <option value="">
                    {loadingSpecialties ? 'Cargando especialidades...' : 'Selecciona una especialidad'}
                  </option>
                  {specialties.map((specialty) => (
                    <option key={specialty.id} value={specialty.id}>
                      {specialty.name}
                    </option>
                  ))}
                </select>
                {specialtiesError && (
                  <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                    {specialtiesError}
                  </p>
                )}
              </div>

              {selectedSpecialty ? (
                <div>
                  <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <Clock className="h-4 w-4 text-[#328247]" />
                    2. Turno
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      aria-pressed={selectedShift === 'day'}
                      onClick={() => setSelectedShift('day')}
                      className={`rounded-xl border-2 px-3 py-3 text-sm font-semibold transition ${
                        selectedShift === 'day'
                          ? 'border-[#328247] bg-[#e6f3e5] text-[#245b31]'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-[#8fbd94] hover:bg-[#f5faf3]'
                      }`}
                    >
                      Día
                      <span className="mt-1 block text-xs font-normal">8:00 - 14:00</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={selectedShift === 'night'}
                      onClick={() => setSelectedShift('night')}
                      className={`rounded-xl border-2 px-3 py-3 text-sm font-semibold transition ${
                        selectedShift === 'night'
                          ? 'border-[#328247] bg-[#e6f3e5] text-[#245b31]'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-[#8fbd94] hover:bg-[#f5faf3]'
                      }`}
                    >
                      Noche
                      <span className="mt-1 block text-xs font-normal">14:00 - 20:00</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="rounded-xl bg-[#f3f8f1] p-4 text-sm leading-6 text-slate-600">
                  Primero selecciona una especialidad para consultar los turnos disponibles.
                </p>
              )}
            </div>

            <div className="border-t border-[#e4ece2] pt-6 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Calendar className="h-4 w-4 text-[#328247]" />
                3. Día y horario
              </h3>

              {loading && (
                <p role="status" className="rounded-xl bg-[#f3f8f1] p-4 text-sm text-[#286238]">
                  Buscando horarios disponibles...
                </p>
              )}

              {!loading && scheduleError && (
                <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                  {scheduleError}
                </p>
              )}

              {!loading && selectedShift && !scheduleError && schedules.length === 0 && (
                <p className="rounded-xl bg-[#f3f8f1] p-4 text-sm leading-6 text-slate-600">
                  No hay horarios disponibles para esta especialidad y turno. Prueba con otro turno.
                </p>
              )}

              {!selectedShift && (
                <p className="rounded-xl bg-[#f3f8f1] p-4 text-sm leading-6 text-slate-600">
                  Selecciona un turno para ver los días con disponibilidad.
                </p>
              )}

              {!loading && Object.keys(schedulesByDay).length > 0 && (
                <div className="space-y-4">
                  <div>
                    <p className="mb-2 text-sm text-slate-600">Elige un día de atención:</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {Object.entries(schedulesByDay)
                        .sort(([firstDay], [secondDay]) => Number(firstDay) - Number(secondDay))
                        .map(([day]) => (
                          <button
                            key={day}
                            type="button"
                            aria-pressed={selectedDay === Number(day)}
                            onClick={() => {
                              setSelectedDay(Number(day));
                              setSelectedSlot(null);
                            }}
                            className={`rounded-xl border-2 px-3 py-3 text-sm font-semibold transition ${
                              selectedDay === Number(day)
                                ? 'border-[#328247] bg-[#328247] text-white'
                                : 'border-[#d7e3d5] bg-white text-slate-700 hover:border-[#8fbd94] hover:bg-[#f5faf3]'
                            }`}
                          >
                            {dayNames[Number(day) - 1]}
                          </button>
                        ))}
                    </div>
                  </div>

                  {selectedDay !== '' && (
                    <div className="border-t border-[#e4ece2] pt-4">
                      <p className="mb-2 text-sm font-semibold text-slate-700">
                        Próximas fechas y horarios:
                      </p>
                      <div className="space-y-3">
                        {schedulesByDay[selectedDay]?.map((schedule) => {
                          const scheduleKey = `${schedule.day_of_week}-${schedule.shift}-${schedule.start_time}-${schedule.end_time}`;
                          return (
                            <div key={scheduleKey} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                              {getNextDates(schedule.day_of_week).map((requestedDate) => {
                                const date = new Date(`${requestedDate}T12:00:00`);
                                const selected =
                                  selectedSlot?.scheduleKey === scheduleKey &&
                                  selectedSlot.requestedDate === requestedDate;
                                return (
                                  <button
                                    key={`${scheduleKey}-${requestedDate}`}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() => setSelectedSlot({ schedule, requestedDate, scheduleKey })}
                                    className={`rounded-xl border-2 px-2 py-2.5 text-xs transition ${
                                      selected
                                        ? 'border-[#328247] bg-[#328247] text-white'
                                        : 'border-[#d7e3d5] bg-white text-slate-700 hover:border-[#8fbd94] hover:bg-[#f5faf3]'
                                    }`}
                                  >
                                    <span className="block font-semibold">
                                      {date.toLocaleDateString('es-VE', {
                                        day: '2-digit',
                                        month: 'short',
                                      })}
                                    </span>
                                    <span className="mt-1 block">
                                      {schedule.start_time.slice(0, 5)} - {schedule.end_time.slice(0, 5)}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {selectedSlot && (
            <div className="border-t border-[#e4ece2] px-5 py-4 sm:px-7">
              <button
                type="button"
                onClick={handleAgendarCita}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#328247] px-5 py-3.5 font-bold text-white shadow-sm transition hover:bg-[#286b39] sm:w-auto"
              >
                <Calendar className="h-5 w-5" />
                Continuar con esta cita
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default AppointmentRequestPage;