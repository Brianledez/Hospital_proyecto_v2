import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Calendar, Clock, Stethoscope } from 'lucide-react';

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

  // Cargar especialidades al montar
  useEffect(() => {
    const fetchSpecialties = async () => {
      const { data, error } = await supabase
        .from('specialties')
        .select('id, name')
        .eq('status', 'active')
        .order('name');
      if (!error && data) setSpecialties(data);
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl border border-slate-200 p-4 sm:p-6">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mb-4">Solicitar Cita</h1>

        {/* Selector de especialidad */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-slate-700 mb-2">
            <Stethoscope className="inline w-4 h-4 mr-1" /> Especialidad
          </label>
          <select
            value={selectedSpecialty}
            onChange={(e) => {
              setSelectedSpecialty(e.target.value);
              setSelectedShift('');
            }}
            className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl"
          >
            <option value="">Seleccione una especialidad</option>
            {specialties.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        {/* Selector de turno (solo si hay especialidad) */}
        {selectedSpecialty && (
          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              <Clock className="inline w-4 h-4 mr-1" /> Turno
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setSelectedShift('day')}
                className={`py-2.5 rounded-lg border-2 transition-all text-sm ${
                  selectedShift === 'day'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                Día (8:00 - 14:00)
              </button>
              <button
                onClick={() => setSelectedShift('night')}
                className={`py-2.5 rounded-lg border-2 transition-all text-sm ${
                  selectedShift === 'night'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                Noche (14:00 - 20:00)
              </button>
            </div>
          </div>
        )}

        {/* Horarios disponibles */}
        {loading && <p className="text-slate-500">Cargando horarios...</p>}
        {!loading && selectedShift && schedules.length === 0 && (
          <p className="text-sm text-slate-500 py-2">
            {scheduleError || 'No hay horarios disponibles para esta especialidad y turno.'}
          </p>
        )}
        {!loading && Object.keys(schedulesByDay).length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Elija un día disponible</h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {Object.entries(schedulesByDay)
              .sort(([a], [b]) => Number(a) - Number(b))
              .map(([day]) => (
                <button
                  key={day}
                  onClick={() => {
                    setSelectedDay(Number(day));
                    setSelectedSlot(null);
                  }}
                  className={`px-2 py-2.5 rounded-lg border-2 text-sm transition-colors ${
                    selectedDay === Number(day)
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50'
                  }`}
                >
                  {dayNames[Number(day) - 1]}
                </button>
              ))}
            </div>

            {selectedDay !== '' && (
              <div className="border-t border-slate-200 pt-3">
                <h3 className="text-sm font-semibold text-slate-800 mb-2">
                  Fechas y horarios
                </h3>
                <div className="space-y-2">
                  {schedulesByDay[selectedDay]?.map((schedule) => {
                    const scheduleKey = `${schedule.day_of_week}-${schedule.shift}-${schedule.start_time}-${schedule.end_time}`;
                    return (
                      <div key={scheduleKey} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {getNextDates(schedule.day_of_week).map((requestedDate) => {
                          const date = new Date(`${requestedDate}T12:00:00`);
                          const selected =
                            selectedSlot?.scheduleKey === scheduleKey &&
                            selectedSlot.requestedDate === requestedDate;
                          return (
                            <button
                              key={`${scheduleKey}-${requestedDate}`}
                              onClick={() => setSelectedSlot({ schedule, requestedDate, scheduleKey })}
                              className={`px-2 py-2 rounded-lg border-2 text-xs transition-colors ${
                                selected
                                  ? 'bg-blue-600 text-white border-blue-600'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50'
                              }`}
                            >
                              <span className="block font-medium">
                                {date.toLocaleDateString('es-VE', { day: '2-digit', month: 'short' })}
                              </span>
                              <span className="block mt-0.5">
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

        {/* Botón Agendar Cita (solo si hay horario seleccionado) */}
        {selectedSlot && (
          <div className="mt-4">
            <button
              onClick={handleAgendarCita}
              className="w-full py-4 bg-gradient-to-r from-blue-600 to-cyan-600 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2"
            >
              <Calendar className="w-5 h-5" />
              Agendar Cita
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default AppointmentRequestPage;