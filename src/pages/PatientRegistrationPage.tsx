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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Si no hay datos de horario, redirigir a la página de solicitud
  if (!state?.schedule) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-slate-600 mb-4">No se encontró la solicitud de cita.</p>
          <button
            onClick={() => navigate('/solicitar-cita')}
            className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700"
          >
            Volver a solicitar cita
          </button>
        </div>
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

      // Insertar la solicitud en appointment_requests
      const { error: insertError } = await supabase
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

      if (insertError) {
        window.localStorage.removeItem(trackingKey);
        throw insertError;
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-4">
      <div className="max-w-md mx-auto">
        {/* Botón volver */}
        <button
          onClick={() => navigate('/solicitar-cita')}
          className="mb-4 flex items-center gap-2 text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm">Volver</span>
        </button>

        <div className="bg-white rounded-2xl shadow-xl p-6">
          <h1 className="text-xl font-bold text-slate-900 mb-1">Registra tus datos</h1>
          <p className="text-sm text-slate-500 mb-6">
            Para agendar la cita, necesitamos que completes tus datos.
          </p>

          {/* Resumen de la cita seleccionada */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
            <p className="text-sm font-medium text-blue-900 mb-1">Cita seleccionada:</p>
            <p className="text-sm text-blue-700">
              {state.specialtyName} — {state.schedule.shift === 'day' ? 'Turno Día' : 'Turno Noche'}
            </p>
            <p className="text-sm text-blue-700">
              {new Date(`${state.requestedDate}T12:00:00`).toLocaleDateString('es-VE', {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })} — {state.schedule.start_time.slice(0, 5)} - {state.schedule.end_time.slice(0, 5)}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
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
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>
              <label className="block text-sm font-medium text-slate-700">
                Tipo de línea
                <select
                  value={formData.phoneType}
                  onChange={(e) => setFormData({ ...formData, phoneType: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>
              <label className="block text-sm font-medium text-slate-700">
                Tipo de línea
                <select
                  value={formData.emergencyPhoneType}
                  onChange={(e) => setFormData({ ...formData, emergencyPhoneType: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="medicalHistory"
                checked={formData.hasMedicalHistory}
                onChange={(e) => setFormData({ ...formData, hasMedicalHistory: e.target.checked })}
                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
              />
              <label htmlFor="medicalHistory" className="text-sm text-slate-700 flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-400" />
                ¿Tiene historia clínica en el hospital?
              </label>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 bg-gradient-to-r from-blue-600 to-cyan-600 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <span>Enviando...</span>
              ) : (
                <>
                  <CheckCircle className="w-5 h-5" />
                  <span>Enviar Solicitud</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default PatientRegistrationPage;