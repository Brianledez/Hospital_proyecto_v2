import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { APPOINTMENT_REQUEST_TRACKING_PREFIX } from '../lib/appointmentRequestTracking';
import { User, CreditCard, Phone, Mail, FileText, CheckCircle, ArrowLeft } from 'lucide-react';

interface ScheduleData {
  day_of_week: number;
  shift: 'day' | 'night';
  start_time: string;
  end_time: string;
}

interface LocationState {
  schedule: ScheduleData;
  specialtyId: string;
  specialtyName: string;
  requestedDate: string;
}

const PatientRegistrationPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as LocationState;

  const [formData, setFormData] = useState({
    firstName: '',
    secondName: '',
    firstLastName: '',
    secondLastName: '',
    documentType: 'V',
    cedula: '',
    phone: '',
    phoneType: '0412',
    emergencyPhone: '',
    emergencyPhoneType: '0412',
    email: '',
    hasMedicalHistory: false,
  });
  const [patientMode, setPatientMode] = useState<'new' | 'existing'>('new');
  const [existingPatientCredentials, setExistingPatientCredentials] = useState({
    cedula: '',
    email: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Si no hay datos de horario, redirigir a la página de solicitud
  if (!state?.schedule) {
    return (
      <div className="min-h-screen bg-[#f1f7ef]">
        <header className="bg-[#287a3e] text-white shadow-sm">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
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
        </header>
        <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <section className="rounded-2xl border border-[#d7e3d5] bg-white p-6 text-center shadow-sm">
            <p className="mb-4 text-slate-600">No se encontró la solicitud de cita.</p>
            <button
              onClick={() => navigate('/solicitar-cita')}
              className="rounded-xl bg-[#328247] px-6 py-3 font-semibold text-white transition hover:bg-[#286b39]"
            >
              Volver a solicitar cita
            </button>
          </section>
        </main>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const { schedule, specialtyId } = state;
      const trackingToken = crypto.randomUUID();
      const trackingKey = `${APPOINTMENT_REQUEST_TRACKING_PREFIX}${trackingToken}`;

      try {
        window.localStorage.setItem(trackingKey, '1');
      } catch {
        throw new Error('No se pudo guardar el acceso para consultar el estado. Habilita el almacenamiento del navegador e inténtalo de nuevo.');
      }

      const requestResult = patientMode === 'existing'
        ? await supabase.rpc('create_registered_patient_appointment_request', {
            p_patient_cedula: existingPatientCredentials.cedula.trim(),
            p_patient_email: existingPatientCredentials.email.trim(),
            p_specialty_id: Number(specialtyId),
            p_shift: schedule.shift,
            p_requested_date: state.requestedDate,
            p_requested_time: schedule.start_time,
            p_tracking_token: trackingToken,
          })
        : await supabase
            .from('appointment_requests')
            .insert({
              patient_name: formData.firstName.trim(),
              patient_second_name: formData.secondName.trim(),
              patient_last_name: formData.firstLastName.trim(),
              patient_second_last_name: formData.secondLastName.trim(),
              patient_document_type: formData.documentType,
              patient_cedula: formData.cedula.trim(),
              patient_phone: formData.phone.trim(),
              patient_phone_type: formData.phoneType,
              emergency_contact_phone: formData.emergencyPhone.trim(),
              emergency_contact_phone_type: formData.emergencyPhoneType,
              patient_email: formData.email.trim(),
              specialty_id: Number(specialtyId),
              shift: schedule.shift,
              requested_date: state.requestedDate,
              requested_time: schedule.start_time,
              has_medical_history: formData.hasMedicalHistory,
              status: 'pending',
              tracking_token: trackingToken,
            });

      if (requestResult.error) {
        window.localStorage.removeItem(trackingKey);
        throw requestResult.error;
      }

      navigate('/mis-citas');
    } catch (err) {
      console.error('Error al enviar solicitud:', err);
      const errorMessage =
        err instanceof Error
          ? err.message
          : typeof err === 'object' &&
              err !== null &&
              'message' in err &&
              typeof err.message === 'string'
            ? err.message
            : 'Error al enviar la solicitud';
      setError(errorMessage);
    } finally {
      setSubmitting(false);
    }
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
            onClick={() => navigate('/solicitar-cita')}
            className="inline-flex items-center gap-2 rounded-lg border border-white/50 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Cambiar cita</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-6 sm:py-10">
        <div className="mb-6">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#328247]">
            Último paso
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#183d28] sm:text-4xl">
            Registra tus datos
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Solicita tu cita con un registro nuevo o utiliza los datos de paciente que ya están guardados.
          </p>
        </div>

        <section className="overflow-hidden rounded-2xl border border-[#d7e3d5] bg-white shadow-sm">
          <div className="px-5 pt-5 sm:px-7 sm:pt-7">
            <div className="rounded-xl border border-[#c6dec7] bg-[#e6f3e5] p-4">
              <p className="text-sm font-semibold text-[#245b31]">Cita seleccionada</p>
              <p className="mt-1 text-sm font-medium text-[#286238]">
                {state.specialtyName} — {state.schedule.shift === 'day' ? 'Turno Día' : 'Turno Noche'}
              </p>
              <p className="mt-1 text-sm text-[#405c48]">
                {new Date(`${state.requestedDate}T12:00:00`).toLocaleDateString('es-VE', {
                  weekday: 'long',
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })} — {state.schedule.start_time.slice(0, 5)} - {state.schedule.end_time.slice(0, 5)}
              </p>
            </div>
          </div>

          <div className="px-5 pt-5 sm:px-7">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#edf4eb] p-1">
            <button
              type="button"
              onClick={() => {
                setPatientMode('new');
                setError(null);
              }}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                patientMode === 'new'
                  ? 'bg-white text-[#286238] shadow-sm'
                  : 'text-slate-600 hover:text-[#286238]'
              }`}
            >
              Paciente nuevo
            </button>
            <button
              type="button"
              onClick={() => {
                setPatientMode('existing');
                setError(null);
              }}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                patientMode === 'existing'
                  ? 'bg-white text-[#286238] shadow-sm'
                  : 'text-slate-600 hover:text-[#286238]'
              }`}
            >
              Ya estoy registrado
            </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 px-5 pb-5 pt-4 sm:px-7 sm:pb-7">
            {patientMode === 'existing' ? (
              <>
                <p className="rounded-lg border border-[#c6dec7] bg-[#f3f8f1] p-3 text-sm text-[#245b31]">
                  Ingresa la cédula y el correo que registraste anteriormente. Usaremos tus datos guardados para crear la solicitud, sin repetir el registro.
                </p>
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">Cédula</label>
                  <div className="relative">
                    <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={existingPatientCredentials.cedula}
                      onChange={(event) => setExistingPatientCredentials({
                        ...existingPatientCredentials,
                        cedula: event.target.value,
                      })}
                      placeholder="Número de cédula registrado"
                      autoComplete="off"
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 focus:border-[#328247] focus:outline-none focus:ring-2 focus:ring-[#328247]/15"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">Correo registrado</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      value={existingPatientCredentials.email}
                      onChange={(event) => setExistingPatientCredentials({
                        ...existingPatientCredentials,
                        email: event.target.value,
                      })}
                      placeholder="correo@ejemplo.com"
                      autoComplete="email"
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 focus:border-[#328247] focus:outline-none focus:ring-2 focus:ring-[#328247]/15"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Primer nombre</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder="Juan"
                    required
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#328247]/15 focus:border-[#328247]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Segundo nombre</label>
                <input
                  type="text"
                  value={formData.secondName}
                  onChange={(e) => setFormData({ ...formData, secondName: e.target.value })}
                  placeholder="Andrés"
                  required
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#328247]/15 focus:border-[#328247]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Primer apellido</label>
                <input
                  type="text"
                  value={formData.firstLastName}
                  onChange={(e) => setFormData({ ...formData, firstLastName: e.target.value })}
                  placeholder="Pérez"
                  required
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#328247]/15 focus:border-[#328247]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Segundo apellido</label>
                <input
                  type="text"
                  value={formData.secondLastName}
                  onChange={(e) => setFormData({ ...formData, secondLastName: e.target.value })}
                  placeholder="González"
                  required
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#328247]/15 focus:border-[#328247]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Documento de identidad</label>
                <div className="flex gap-2">
                  <select
                    value={formData.documentType}
                    onChange={(e) => setFormData({ ...formData, documentType: e.target.value })}
                    aria-label="Tipo de documento"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 focus:outline-none focus:ring-2 focus:ring-[#328247]/15 focus:border-[#328247]"
                  >
                    <option value="V">V</option>
                    <option value="E">E</option>
                  </select>
                  <div className="relative flex-1">
                    <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.cedula}
                      onChange={(e) => setFormData({ ...formData, cedula: e.target.value })}
                      placeholder="1234567890"
                      required
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#328247]/15 focus:border-[#328247]"
                    />
                  </div>
                </div>
                <p className="mt-1 text-xs text-slate-500">V: venezolano · E: extranjero</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Teléfono de contacto</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="0412-1234567"
                    required
                    maxLength={20}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#328247]/15 focus:border-[#328247]"
                  />
                </div>
              </div>
              <label className="block text-sm font-medium text-slate-700">
                Tipo de línea
                <select
                  value={formData.phoneType}
                  onChange={(e) => setFormData({ ...formData, phoneType: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 focus:outline-none focus:ring-2 focus:ring-[#328247]/15 focus:border-[#328247]"
                >
                  <option value="0412">0412</option>
                  <option value="0424">0424</option>
                  <option value="local">Local</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Teléfono de emergencia</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="tel"
                    value={formData.emergencyPhone}
                    onChange={(e) => setFormData({ ...formData, emergencyPhone: e.target.value })}
                    placeholder="0412-1234567"
                    required
                    maxLength={20}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#328247]/15 focus:border-[#328247]"
                  />
                </div>
              </div>
              <label className="block text-sm font-medium text-slate-700">
                Tipo de línea
                <select
                  value={formData.emergencyPhoneType}
                  onChange={(e) => setFormData({ ...formData, emergencyPhoneType: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 focus:outline-none focus:ring-2 focus:ring-[#328247]/15 focus:border-[#328247]"
                >
                  <option value="0412">0412</option>
                  <option value="0424">0424</option>
                  <option value="local">Local</option>
                </select>
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="correo@ejemplo.com"
                  required
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#328247]/15 focus:border-[#328247]"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="medicalHistory"
                checked={formData.hasMedicalHistory}
                onChange={(e) => setFormData({ ...formData, hasMedicalHistory: e.target.checked })}
                className="h-4 w-4 rounded text-[#328247] focus:ring-[#328247]"
              />
              <label htmlFor="medicalHistory" className="text-sm text-slate-700 flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-400" />
                ¿Tiene historia clínica en el hospital?
              </label>
            </div>
              </>
            )}

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#328247] py-4 font-semibold text-white shadow-sm transition-all hover:bg-[#286b39] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <span>Enviando...</span>
              ) : (
                <>
                  <CheckCircle className="w-5 h-5" />
                  <span>{patientMode === 'existing' ? 'Solicitar nueva cita' : 'Enviar Solicitud'}</span>
                </>
              )}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
};

export default PatientRegistrationPage;