import React, { useState } from 'react';
import {
  Calendar, Clock, User, CheckCircle, XCircle,
  AlertCircle, Stethoscope, LogOut, FileText, Activity
} from 'lucide-react';
import { useDoctorData } from '../hooks/useDoctorData';
import LoadingSpinner from './LoadingSpinner';
import Toast from './Toast';

interface DoctorDashboardProps {
  doctorId: number;
  doctorName: string;
  onLogout: () => void;
}

function getPatientDisplayName(patient: {
  first_name: string;
  second_name: string | null;
  last_name: string;
  second_last_name: string | null;
}): string {
  return [
    patient.first_name,
    patient.second_name,
    patient.last_name,
    patient.second_last_name,
  ].filter(Boolean).join(' ');
}

function getConsultationOutcomeLabel(outcome: string | null): string {
  if (outcome === 'prescription') return 'Con prescripción';
  if (outcome === 'follow_up') return 'En seguimiento';
  return 'En revisión';
}

const DoctorDashboard: React.FC<DoctorDashboardProps> = ({ doctorId, doctorName, onLogout }) => {
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<number | null>(null);
  const [savingConsultation, setSavingConsultation] = useState(false);
  const [consultationForm, setConsultationForm] = useState({
    notes: '',
    bloodPressure: '',
    heartRate: '',
    temperature: '',
    weight: '',
    oxygenSaturation: '',
    outcome: 'in_review' as 'in_review' | 'prescription' | 'follow_up',
    prescriptionDetails: '',
    followUpPlan: '',
  });

  const {
    appointments,
    loading,
    error,
    completeAppointment,
  } = useDoctorData(doctorId);

  const openConsultation = (appointmentId: number) => {
    setSelectedAppointmentId(appointmentId);
    setConsultationForm({
      notes: '',
      bloodPressure: '',
      heartRate: '',
      temperature: '',
      weight: '',
      oxygenSaturation: '',
      outcome: 'in_review',
      prescriptionDetails: '',
      followUpPlan: '',
    });
  };

  const handleCompleteAppointment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (selectedAppointmentId === null || !consultationForm.notes.trim()) return;
    if (consultationForm.outcome === 'prescription' && !consultationForm.prescriptionDetails.trim()) return;
    if (consultationForm.outcome === 'follow_up' && !consultationForm.followUpPlan.trim()) return;

    setSavingConsultation(true);
    const result = await completeAppointment({
      appointmentId: selectedAppointmentId,
      consultationNotes: consultationForm.notes,
      bloodPressure: consultationForm.bloodPressure || null,
      heartRate: consultationForm.heartRate ? Number(consultationForm.heartRate) : null,
      temperature: consultationForm.temperature ? Number(consultationForm.temperature) : null,
      weight: consultationForm.weight ? Number(consultationForm.weight) : null,
      oxygenSaturation: consultationForm.oxygenSaturation
        ? Number(consultationForm.oxygenSaturation)
        : null,
      consultationOutcome: consultationForm.outcome,
      prescriptionDetails: consultationForm.prescriptionDetails.trim() || null,
      followUpPlan: consultationForm.followUpPlan.trim() || null,
    });

    if (result.success) {
      setToast({ message: 'Consulta guardada y cita completada', type: 'success' });
      setSelectedAppointmentId(null);
    } else {
      setToast({ message: result.error || 'No se pudo completar la cita', type: 'error' });
    }
    setSavingConsultation(false);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { bg: string; text: string; icon: React.ReactNode; gradient: string }> = {
      scheduled: {
        bg: 'bg-blue-50',
        text: 'text-blue-700',
        icon: <Clock className="w-4 h-4" />,
        gradient: 'from-blue-500 to-cyan-500',
      },
      completed: {
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        icon: <CheckCircle className="w-4 h-4" />,
        gradient: 'from-emerald-500 to-green-500',
      },
      cancelled: {
        bg: 'bg-red-50',
        text: 'text-red-700',
        icon: <XCircle className="w-4 h-4" />,
        gradient: 'from-red-500 to-rose-500',
      },
      'no-show': {
        bg: 'bg-slate-50',
        text: 'text-slate-700',
        icon: <AlertCircle className="w-4 h-4" />,
        gradient: 'from-slate-500 to-gray-500',
      },
    };
    return configs[status] || configs.scheduled;
  };

  const today = new Date();
  const todayAppointments = appointments.filter(apt => {
    const aptDate = new Date(apt.scheduled_at);
    return aptDate.toDateString() === today.toDateString() && apt.status === 'scheduled';
  });
  const upcomingAppointments = appointments.filter(apt => {
    const aptDate = new Date(apt.scheduled_at);
    return aptDate > today && apt.status === 'scheduled';
  });
  const completedAppointments = appointments.filter(apt => apt.status === 'completed');
  const selectedAppointment = appointments.find((apt) => apt.id === selectedAppointmentId) || null;

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 bg-teal-50 rounded-xl flex items-center justify-center mx-auto mb-3">
            <LoadingSpinner size="md" className="text-teal-600" />
          </div>
          <p className="text-slate-500 font-medium">Cargando panel de médico...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 flex items-center justify-center p-4">
        <div className="bg-red-50 border border-red-200 rounded-xl p-5 text-center max-w-md">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-red-800 mb-1">Error de Acceso</h3>
          <p className="text-sm text-red-600 mb-4">{error}</p>
          <button onClick={onLogout} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium">
            Cerrar Sesión
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30">
      {/* Header */}
      <div className="bg-gradient-to-r from-teal-600 via-teal-700 to-cyan-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/10 rounded-lg">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-semibold">Panel de Médico</h1>
                <p className="text-xs text-teal-100">Dr. {doctorName}</p>
              </div>
            </div>
            <button 
              onClick={onLogout} 
              className="flex items-center gap-2 px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-colors font-medium text-xs"
            >
              <LogOut className="w-4 h-4" />
              Cerrar Sesión
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
        <div className="space-y-5">
            {/* Stats */}
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="bg-white rounded-xl border border-slate-100 p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-teal-600 rounded-lg">
                    <Calendar className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Citas Hoy</p>
                    <p className="text-xl font-semibold text-slate-900">{todayAppointments.length}</p>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl border border-slate-100 p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-600 rounded-lg">
                    <Clock className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Próximas Citas</p>
                    <p className="text-xl font-semibold text-slate-900">{upcomingAppointments.length}</p>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl border border-slate-100 p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-600 rounded-lg">
                    <CheckCircle className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Total Citas</p>
                    <p className="text-xl font-semibold text-slate-900">{appointments.length}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Today's Appointments */}
            {todayAppointments.length > 0 && (
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-1.5 bg-teal-50 rounded-lg">
                    <Calendar className="w-4 h-4 text-teal-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">Citas de Hoy</h3>
                    <p className="text-sm text-slate-500">{todayAppointments.length} cita(s) programada(s)</p>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {todayAppointments.map((appointment) => {
                    const statusConfig = getStatusConfig(appointment.status);
                    return (
                      <div
                        key={appointment.id}
                        className="bg-white rounded-xl border border-slate-100 overflow-hidden"
                      >
                        <div className={`bg-gradient-to-r ${statusConfig.gradient} px-4 py-2`}>
                          <span className="text-white font-semibold text-sm">
                            {formatTime(appointment.scheduled_at)}
                          </span>
                        </div>
                        <div className="p-4 space-y-2">
                          <div className="flex items-center gap-3">
                            <div className="p-2 bg-slate-100 rounded-lg">
                              <User className="w-4 h-4 text-slate-500" />
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900">
                                {appointment.patient && getPatientDisplayName(appointment.patient)}
                              </p>
                              <p className="text-xs text-slate-500">
                                Expediente: {appointment.medical_history?.history_code || 'Pendiente'}
                                {' · Historia previa: '}{appointment.has_medical_history ? 'Sí' : 'No'}
                              </p>
                            </div>
                          </div>
                          <div className="pt-3 border-t border-slate-100">
                            <p className="text-xs text-slate-500">{appointment.specialty?.name}</p>
                          </div>
                          <button
                            onClick={() => openConsultation(appointment.id)}
                            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-3 py-2 text-sm font-medium text-white hover:bg-teal-700"
                          >
                            <FileText className="h-4 w-4" />
                            Registrar consulta
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Upcoming Appointments */}
            {upcomingAppointments.length > 0 && (
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-1.5 bg-blue-50 rounded-lg">
                    <Clock className="w-4 h-4 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">Próximas Citas</h3>
                    <p className="text-sm text-slate-500">{upcomingAppointments.length} cita(s) futura(s)</p>
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-slate-50 border-b border-slate-100">
                        <tr>
                          <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase">Paciente</th>
                          <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase">Fecha</th>
                          <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase">Hora</th>
                          <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase">Especialidad</th>
                          <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase">Acción</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {upcomingAppointments.slice(0, 10).map((appointment) => (
                          <tr key={appointment.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-3">
                              <div>
                                <p className="font-medium text-slate-900">
                                  {appointment.patient && getPatientDisplayName(appointment.patient)}
                                </p>
                                <p className="text-xs text-slate-500">
                                  Expediente: {appointment.medical_history?.history_code || 'Pendiente'}
                                  {' · Historia previa: '}{appointment.has_medical_history ? 'Sí' : 'No'}
                                </p>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-slate-700 capitalize">{formatDate(appointment.scheduled_at)}</p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-900">{formatTime(appointment.scheduled_at)}</p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-slate-700">{appointment.specialty?.name}</p>
                            </td>
                            <td className="px-4 py-3">
                              <button
                                onClick={() => openConsultation(appointment.id)}
                                className="whitespace-nowrap rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700"
                              >
                                Registrar consulta
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {completedAppointments.length > 0 && (
              <section>
                <div className="mb-3 flex items-center gap-3">
                  <div className="rounded-lg bg-emerald-50 p-1.5">
                    <CheckCircle className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">Consultas completadas</h3>
                    <p className="text-sm text-slate-500">
                      {completedAppointments.length} consulta(s) registrada(s)
                    </p>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {completedAppointments.map((appointment) => {
                    const vitalSigns = [
                      appointment.blood_pressure && `Presión: ${appointment.blood_pressure}`,
                      appointment.heart_rate !== null && `Pulso: ${appointment.heart_rate} lpm`,
                      appointment.temperature !== null && `Temperatura: ${appointment.temperature} °C`,
                      appointment.weight !== null && `Peso: ${appointment.weight} kg`,
                      appointment.oxygen_saturation !== null && `Saturación: ${appointment.oxygen_saturation}%`,
                    ].filter(Boolean);

                    return (
                      <article key={appointment.id} className="rounded-xl border border-emerald-100 bg-white p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h4 className="font-semibold text-slate-900">
                              {appointment.patient && getPatientDisplayName(appointment.patient)}
                            </h4>
                            <p className="text-xs text-slate-500">
                              {formatDate(appointment.scheduled_at)} · {formatTime(appointment.scheduled_at)}
                            </p>
                          </div>
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                            Completada
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs">
                          <span className="rounded-full bg-teal-50 px-2.5 py-1 font-medium text-teal-700">
                            {getConsultationOutcomeLabel(appointment.consultation_outcome)}
                          </span>
                          <span className="rounded-full bg-slate-50 px-2.5 py-1 text-slate-600">
                            Expediente {appointment.medical_history?.history_code || 'pendiente'}
                          </span>
                        </div>
                        <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">
                          {appointment.consultation_notes}
                        </p>
                        {appointment.prescription_details && (
                          <div className="mt-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
                            <p className="font-medium">Medicamentos o tratamiento indicado</p>
                            <p className="mt-1 whitespace-pre-wrap">{appointment.prescription_details}</p>
                          </div>
                        )}
                        {appointment.follow_up_plan && (
                          <div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                            <p className="font-medium">Plan de seguimiento</p>
                            <p className="mt-1 whitespace-pre-wrap">{appointment.follow_up_plan}</p>
                          </div>
                        )}
                        {vitalSigns.length > 0 && (
                          <div className="mt-3 flex items-start gap-2 border-t border-slate-100 pt-3">
                            <Activity className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                            <p className="text-xs text-slate-600">{vitalSigns.join(' · ')}</p>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* No appointments message */}
            {appointments.length === 0 && (
              <div className="bg-white rounded-xl border border-slate-100 p-4 text-center">
                <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center mx-auto mb-3">
                  <Calendar className="w-6 h-6 text-slate-400" />
                </div>
                <h3 className="text-base font-semibold text-slate-900 mb-1">No Tiene Citas Asignadas</h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Actualmente no tiene citas médicas programadas. Las citas aparecerán aquí cuando sean asignadas.
                </p>
              </div>
            )}
        </div>
      </main>

      {selectedAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="consultation-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between border-b border-slate-100 p-4">
              <div>
                <h2 id="consultation-title" className="text-lg font-semibold text-slate-900">
                  Registrar consulta
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedAppointment.patient && getPatientDisplayName(selectedAppointment.patient)}
                  {' · '}{formatDate(selectedAppointment.scheduled_at)}
                </p>
                <p className="mt-1 text-xs font-medium text-teal-700">
                  Expediente {selectedAppointment.medical_history?.history_code || 'pendiente'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAppointmentId(null)}
                disabled={savingConsultation}
                aria-label="Cerrar formulario"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </header>

            <form onSubmit={handleCompleteAppointment} className="space-y-4 p-4">
              <label className="block text-sm font-medium text-slate-700">
                Resultado de la consulta
                <select
                  required
                  value={consultationForm.outcome}
                  onChange={(event) => setConsultationForm((form) => ({
                    ...form,
                    outcome: event.target.value as typeof form.outcome,
                  }))}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
                >
                  <option value="in_review">Paciente en revisión</option>
                  <option value="prescription">Con prescripción</option>
                  <option value="follow_up">En seguimiento</option>
                </select>
              </label>

              <div>
                <label htmlFor="consultation-notes" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Evaluación / observación *
                </label>
                <textarea
                  id="consultation-notes"
                  value={consultationForm.notes}
                  onChange={(event) => setConsultationForm((form) => ({ ...form, notes: event.target.value }))}
                  required
                  maxLength={5000}
                  rows={3}
                  placeholder="Escriba una nota de prueba de la consulta..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>

              {consultationForm.outcome === 'prescription' && (
                <div>
                  <label htmlFor="prescription-details" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Medicamentos o tratamientos indicados *
                  </label>
                  <textarea
                    id="prescription-details"
                    value={consultationForm.prescriptionDetails}
                    onChange={(event) => setConsultationForm((form) => ({
                      ...form,
                      prescriptionDetails: event.target.value,
                    }))}
                    required
                    maxLength={5000}
                    rows={3}
                    placeholder="Registre el medicamento o tratamiento indicado por el médico."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
              )}

              {consultationForm.outcome === 'follow_up' && (
                <div>
                  <label htmlFor="follow-up-plan" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Tratamiento y plan de seguimiento *
                  </label>
                  <textarea
                    id="follow-up-plan"
                    value={consultationForm.followUpPlan}
                    onChange={(event) => setConsultationForm((form) => ({
                      ...form,
                      followUpPlan: event.target.value,
                    }))}
                    required
                    maxLength={5000}
                    rows={3}
                    placeholder="Indique qué tratamiento se observará y qué respuesta se debe evaluar."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
              )}

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-slate-700">Signos vitales (opcionales)</legend>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <label className="text-xs text-slate-600">
                    Presión arterial
                    <input
                      type="text"
                      value={consultationForm.bloodPressure}
                      onChange={(event) => setConsultationForm((form) => ({ ...form, bloodPressure: event.target.value }))}
                      placeholder="120/80"
                      maxLength={20}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                    />
                  </label>
                  <label className="text-xs text-slate-600">
                    Pulso (lpm)
                    <input
                      type="number"
                      min="1"
                      max="300"
                      step="1"
                      value={consultationForm.heartRate}
                      onChange={(event) => setConsultationForm((form) => ({ ...form, heartRate: event.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                    />
                  </label>
                  <label className="text-xs text-slate-600">
                    Temperatura (°C)
                    <input
                      type="number"
                      min="25"
                      max="45"
                      step="0.1"
                      value={consultationForm.temperature}
                      onChange={(event) => setConsultationForm((form) => ({ ...form, temperature: event.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                    />
                  </label>
                  <label className="text-xs text-slate-600">
                    Peso (kg)
                    <input
                      type="number"
                      min="0.1"
                      max="500"
                      step="0.1"
                      value={consultationForm.weight}
                      onChange={(event) => setConsultationForm((form) => ({ ...form, weight: event.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                    />
                  </label>
                  <label className="text-xs text-slate-600">
                    Saturación (%)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={consultationForm.oxygenSaturation}
                      onChange={(event) => setConsultationForm((form) => ({ ...form, oxygenSaturation: event.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                    />
                  </label>
                </div>
              </fieldset>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setSelectedAppointmentId(null)}
                  disabled={savingConsultation}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    savingConsultation ||
                    !consultationForm.notes.trim() ||
                    (consultationForm.outcome === 'prescription' && !consultationForm.prescriptionDetails.trim()) ||
                    (consultationForm.outcome === 'follow_up' && !consultationForm.followUpPlan.trim())
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  {savingConsultation ? (
                    <LoadingSpinner size="sm" className="text-white" />
                  ) : (
                    <CheckCircle className="h-4 w-4" />
                  )}
                  Guardar y completar cita
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

export default DoctorDashboard;
