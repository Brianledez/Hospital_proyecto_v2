import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, User, XCircle, AlertCircle, RefreshCw, CheckCircle, CalendarClock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import LoadingSpinner from './LoadingSpinner';

interface AppointmentWithDoctor {
  id: number;
  scheduled_at: string;
  status: string;
  specialty_id: number;
  doctor: {
    first_name: string;
    last_name: string;
  };
  specialty: {
    name: string;
  };
}

interface AppointmentCardProps {
  patientId: number | null;
  onCancelSuccess: () => void;
  onCancelError: (error: string) => void;
  onRescheduleSuccess?: () => void;
  onRescheduleError?: (error: string) => void;
}

const AppointmentCard: React.FC<AppointmentCardProps> = ({
  patientId,
  onCancelSuccess,
  onCancelError,
  onRescheduleSuccess,
  onRescheduleError,
}) => {
  const [appointments, setAppointments] = useState<AppointmentWithDoctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<number | null>(null);
  
  const [rescheduleId, setRescheduleId] = useState<number | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>('');
  const [rescheduleTime, setRescheduleTime] = useState<string>('');
  const [rescheduling, setRescheduling] = useState(false);

  const fetchAppointments = useCallback(async () => {
    if (!patientId) {
      setLoading(false);
      setAppointments([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data: appointmentsData, error: appointmentsError } = await supabase
        .from('appointments')
        .select(`
          id,
          scheduled_at,
          status,
          specialty_id,
          doctor:doctors (first_name, last_name),
          specialty:specialties (name)
        `)
        .eq('patient_id', patientId)
        .order('scheduled_at', { ascending: true });

      if (appointmentsError) throw appointmentsError;

      const typedAppointments = (appointmentsData || []).map((apt: Record<string, unknown>) => ({
        id: apt.id as number,
        scheduled_at: apt.scheduled_at as string,
        status: apt.status as string,
        specialty_id: apt.specialty_id as number,
        doctor: apt.doctor as { first_name: string; last_name: string },
        specialty: apt.specialty as { name: string },
      }));

      setAppointments(typedAppointments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar las citas');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const handleCancelAppointment = async (appointmentId: number) => {
    setCancellingId(appointmentId);
    setConfirmCancel(null);

    try {
      const { error: updateError } = await supabase
        .from('appointments')
        .update({ status: 'cancelled' })
        .eq('id', appointmentId);

      if (updateError) throw updateError;

      setAppointments((prev) =>
        prev.map((apt) =>
          apt.id === appointmentId ? { ...apt, status: 'cancelled' } : apt
        )
      );
      onCancelSuccess();
    } catch (err) {
      onCancelError(err instanceof Error ? err.message : 'Error al cancelar la cita');
    } finally {
      setCancellingId(null);
    }
  };

  const handleRescheduleAppointment = async (appointmentId: number) => {
    if (!rescheduleDate || !rescheduleTime) {
      onRescheduleError?.('Por favor seleccione fecha y hora');
      return;
    }

    setRescheduling(true);

    try {
      const scheduledAt = new Date(`${rescheduleDate}T${rescheduleTime}`).toISOString();

      const { error: updateError } = await supabase
        .from('appointments')
        .update({ scheduled_at: scheduledAt })
        .eq('id', appointmentId);

      if (updateError) throw updateError;

      setAppointments((prev) =>
        prev.map((apt) =>
          apt.id === appointmentId ? { ...apt, scheduled_at: scheduledAt } : apt
        )
      );
      
      setRescheduleId(null);
      setRescheduleDate('');
      setRescheduleTime('');
      onRescheduleSuccess?.();
    } catch (err) {
      onRescheduleError?.(err instanceof Error ? err.message : 'Error al reprogramar la cita');
    } finally {
      setRescheduling(false);
    }
  };

  const openRescheduleModal = (appointmentId: number) => {
    setRescheduleId(appointmentId);
    setRescheduleDate('');
    setRescheduleTime('');
    setConfirmCancel(null);
  };

  const closeRescheduleModal = () => {
    setRescheduleId(null);
    setRescheduleDate('');
    setRescheduleTime('');
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { bg: string; text: string; border: string; icon: React.ReactNode; gradient: string }> = {
      scheduled: {
        bg: 'bg-blue-50',
        text: 'text-blue-700',
        border: 'border-blue-200',
        icon: <Clock className="w-4 h-4" />,
        gradient: 'from-blue-500 to-cyan-500',
      },
      completed: {
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        icon: <CheckCircle className="w-4 h-4" />,
        gradient: 'from-emerald-500 to-green-500',
      },
      cancelled: {
        bg: 'bg-red-50',
        text: 'text-red-700',
        border: 'border-red-200',
        icon: <XCircle className="w-4 h-4" />,
        gradient: 'from-red-500 to-rose-500',
      },
      'no-show': {
        bg: 'bg-slate-50',
        text: 'text-slate-700',
        border: 'border-slate-200',
        icon: <AlertCircle className="w-4 h-4" />,
        gradient: 'from-slate-500 to-gray-500',
      },
    };
    return configs[status] || configs.scheduled;
  };

  const translateStatus = (status: string) => {
    const translations: Record<string, string> = {
      scheduled: 'Programada',
      completed: 'Completada',
      cancelled: 'Cancelada',
      'no-show': 'No asistió',
    };
    return translations[status] || status;
  };

  const today = new Date().toISOString().split('T')[0];

  const timeSlots = [];
  for (let hour = 8; hour <= 18; hour++) {
    timeSlots.push({
      value: `${hour.toString().padStart(2, '0')}:00`,
      label: `${hour > 12 ? hour - 12 : hour}:00 ${hour >= 12 ? 'PM' : 'AM'}`,
    });
    if (hour < 18) {
      timeSlots.push({
        value: `${hour.toString().padStart(2, '0')}:30`,
        label: `${hour > 12 ? hour - 12 : hour}:30 ${hour >= 12 ? 'PM' : 'AM'}`,
      });
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 p-12 text-center">
        <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <LoadingSpinner size="lg" className="text-blue-600" />
        </div>
        <p className="text-slate-500 font-medium">Cargando sus citas...</p>
      </div>
    );
  }

  if (!patientId) {
    return (
      <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 p-12 text-center">
        <div className="w-20 h-20 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <User className="w-10 h-10 text-slate-400" />
        </div>
        <h3 className="text-xl font-semibold text-slate-900 mb-2">Perfil de Paciente No Encontrado</h3>
        <p className="text-slate-500 max-w-md mx-auto">
          No se encontró un perfil de paciente asociado a su cuenta. Por favor, complete sus datos al agendar una cita.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center">
        <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-8 h-8 text-red-500" />
        </div>
        <h3 className="text-lg font-semibold text-red-800 mb-2">Error al Cargar las Citas</h3>
        <p className="text-red-600 mb-6">{error}</p>
        <button
          onClick={fetchAppointments}
          className="inline-flex items-center gap-2 px-6 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors font-medium"
        >
          <RefreshCw className="w-4 h-4" />
          Intentar Nuevamente
        </button>
      </div>
    );
  }

  if (appointments.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 p-12 text-center">
        <div className="w-20 h-20 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <Calendar className="w-10 h-10 text-slate-400" />
        </div>
        <h3 className="text-xl font-semibold text-slate-900 mb-2">No Tiene Citas Registradas</h3>
        <p className="text-slate-500 max-w-md mx-auto mb-6">
          Aún no tiene citas médicas programadas. Agende su primera cita haciendo clic en el botón de abajo.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl hover:from-blue-700 hover:to-cyan-700 transition-all font-medium shadow-lg shadow-blue-500/25"
        >
          <Calendar className="w-4 h-4" />
          Agendar Nueva Cita
        </button>
      </div>
    );
  }

  const upcomingAppointments = appointments.filter(
    (apt) => apt.status === 'scheduled' && new Date(apt.scheduled_at) >= new Date()
  );
  const pastAppointments = appointments.filter(
    (apt) => apt.status !== 'scheduled' || new Date(apt.scheduled_at) < new Date()
  );

  return (
    <div className="space-y-8">
      {upcomingAppointments.length > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-50 rounded-xl">
              <Calendar className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Próximas Citas</h3>
              <p className="text-sm text-slate-500">{upcomingAppointments.length} cita(s) programada(s)</p>
            </div>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {upcomingAppointments.map((appointment) => {
              const statusConfig = getStatusConfig(appointment.status);
              return (
                <div
                  key={appointment.id}
                  className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden hover:shadow-2xl hover:shadow-slate-200/60 transition-all duration-300"
                >
                  <div className={`bg-gradient-to-r ${statusConfig.gradient} px-6 py-4`}>
                    <div className="flex items-center justify-between">
                      <span className="text-white font-semibold">
                        {appointment.specialty?.name || 'Consulta Médica'}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-xs font-medium text-white">
                        {statusConfig.icon}
                        <span>{translateStatus(appointment.status)}</span>
                      </span>
                    </div>
                  </div>
                  <div className="p-6 space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="p-2.5 bg-slate-100 rounded-xl">
                        <User className="w-5 h-5 text-slate-500" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase tracking-wide">Médico</p>
                        <p className="font-semibold text-slate-900">
                          Dr. {appointment.doctor?.first_name} {appointment.doctor?.last_name}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="p-2.5 bg-slate-100 rounded-xl">
                        <Calendar className="w-5 h-5 text-slate-500" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase tracking-wide">Fecha</p>
                        <p className="font-semibold text-slate-900 capitalize">{formatDate(appointment.scheduled_at)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="p-2.5 bg-slate-100 rounded-xl">
                        <Clock className="w-5 h-5 text-slate-500" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase tracking-wide">Hora</p>
                        <p className="font-semibold text-slate-900">{formatTime(appointment.scheduled_at)}</p>
                      </div>
                    </div>
                  </div>
                  
                  {rescheduleId === appointment.id ? (
                    <div className="px-6 pb-6">
                      <div className="bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200 rounded-xl p-5">
                        <div className="flex items-center gap-2 mb-4">
                          <CalendarClock className="w-5 h-5 text-purple-600" />
                          <h4 className="font-semibold text-purple-900">Reprogramar Cita</h4>
                        </div>
                        
                        <div className="grid gap-4 mb-4">
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                              Nueva Fecha
                            </label>
                            <input
                              type="date"
                              value={rescheduleDate}
                              onChange={(e) => setRescheduleDate(e.target.value)}
                              min={today}
                              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                              Nueva Hora
                            </label>
                            <select
                              value={rescheduleTime}
                              onChange={(e) => setRescheduleTime(e.target.value)}
                              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all appearance-none cursor-pointer"
                            >
                              <option value="">Seleccione un horario</option>
                              {timeSlots.map((slot) => (
                                <option key={slot.value} value={slot.value}>
                                  {slot.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        
                        <div className="flex gap-3">
                          <button
                            onClick={() => handleRescheduleAppointment(appointment.id)}
                            disabled={rescheduling || !rescheduleDate || !rescheduleTime}
                            className="flex-1 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl hover:from-purple-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium transition-all shadow-lg shadow-purple-500/25"
                          >
                            {rescheduling ? (
                              <>
                                <LoadingSpinner size="sm" className="text-white" />
                                <span>Guardando...</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle className="w-4 h-4" />
                                <span>Confirmar</span>
                              </>
                            )}
                          </button>
                          <button
                            onClick={closeRescheduleModal}
                            disabled={rescheduling}
                            className="flex-1 px-4 py-2.5 bg-slate-200 text-slate-700 rounded-xl hover:bg-slate-300 font-medium transition-colors disabled:opacity-50"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : confirmCancel === appointment.id ? (
                    <div className="px-6 pb-6">
                      <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                        <p className="text-sm text-red-700 mb-4 font-medium">¿Está seguro que desea cancelar esta cita?</p>
                        <div className="flex gap-3">
                          <button
                            onClick={() => handleCancelAppointment(appointment.id)}
                            disabled={cancellingId === appointment.id}
                            className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-xl hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2 font-medium transition-colors"
                          >
                            {cancellingId === appointment.id ? (
                              <>
                                <LoadingSpinner size="sm" className="text-white" />
                                <span>Cancelando...</span>
                              </>
                            ) : (
                              'Sí, Cancelar'
                            )}
                          </button>
                          <button
                            onClick={() => setConfirmCancel(null)}
                            className="flex-1 px-4 py-2.5 bg-slate-200 text-slate-700 rounded-xl hover:bg-slate-300 font-medium transition-colors"
                          >
                            No, Mantener
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="px-6 pb-6 flex gap-3">
                      <button
                        onClick={() => openRescheduleModal(appointment.id)}
                        className="flex-1 px-4 py-3 bg-gradient-to-r from-purple-50 to-indigo-50 text-purple-700 rounded-xl hover:from-purple-100 hover:to-indigo-100 transition-all flex items-center justify-center gap-2 font-medium border border-purple-200"
                      >
                        <CalendarClock className="w-4 h-4" />
                        Reprogramar
                      </button>
                      <button
                        onClick={() => setConfirmCancel(appointment.id)}
                        className="flex-1 px-4 py-3 bg-slate-100 text-red-600 rounded-xl hover:bg-red-50 hover:text-red-700 transition-colors flex items-center justify-center gap-2 font-medium"
                      >
                        <XCircle className="w-4 h-4" />
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {pastAppointments.length > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-slate-100 rounded-xl">
              <Clock className="w-5 h-5 text-slate-500" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Historial de Citas</h3>
              <p className="text-sm text-slate-500">{pastAppointments.length} cita(s) anterior(es)</p>
            </div>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {pastAppointments.map((appointment) => {
              const statusConfig = getStatusConfig(appointment.status);
              return (
                <div
                  key={appointment.id}
                  className="bg-white rounded-2xl shadow-lg shadow-slate-100 border border-slate-100 overflow-hidden opacity-75 hover:opacity-100 transition-opacity"
                >
                  <div className="bg-slate-100 px-6 py-4">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-700 font-semibold">
                        {appointment.specialty?.name || 'Consulta Médica'}
                      </span>
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${statusConfig.bg} ${statusConfig.text} ${statusConfig.border} border`}>
                        {statusConfig.icon}
                        <span>{translateStatus(appointment.status)}</span>
                      </span>
                    </div>
                  </div>
                  <div className="p-6 space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="p-2.5 bg-slate-100 rounded-xl">
                        <User className="w-5 h-5 text-slate-400" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase tracking-wide">Médico</p>
                        <p className="font-semibold text-slate-900">
                          Dr. {appointment.doctor?.first_name} {appointment.doctor?.last_name}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="p-2.5 bg-slate-100 rounded-xl">
                        <Calendar className="w-5 h-5 text-slate-400" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase tracking-wide">Fecha</p>
                        <p className="font-semibold text-slate-900 capitalize">{formatDate(appointment.scheduled_at)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="p-2.5 bg-slate-100 rounded-xl">
                        <Clock className="w-5 h-5 text-slate-400" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase tracking-wide">Hora</p>
                        <p className="font-semibold text-slate-900">{formatTime(appointment.scheduled_at)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default AppointmentCard;
