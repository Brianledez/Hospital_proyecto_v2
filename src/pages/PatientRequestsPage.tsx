import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle, Clock, RefreshCw, XCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { APPOINTMENT_REQUEST_TRACKING_PREFIX } from '../lib/appointmentRequestTracking';

interface AppointmentRequestStatus {
  request_id: number;
  status: 'pending' | 'approved' | 'rejected';
  requested_date: string;
  requested_time: string;
  shift: 'day' | 'night';
  has_medical_history: boolean;
  specialty_name: string | null;
  doctor_name: string | null;
  rejection_reason: string | null;
  approved_at: string | null;
}

interface TrackedRequest extends AppointmentRequestStatus {
  trackingToken: string;
}

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

const PatientRequestsPage = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<TrackedRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async (manualRefresh = false) => {
    if (manualRefresh) setRefreshing(true);
    setError(null);

    try {
      const trackingTokens = Object.keys(window.localStorage)
        .filter((key) => key.startsWith(APPOINTMENT_REQUEST_TRACKING_PREFIX))
        .map((key) => key.slice(APPOINTMENT_REQUEST_TRACKING_PREFIX.length))
        .filter(isUuid);

      const results = await Promise.all(
        trackingTokens.map(async (trackingToken) => {
          const { data, error: requestError } = await supabase.rpc(
            'get_appointment_request_status',
            { p_tracking_token: trackingToken },
          );

          if (requestError) {
            return { trackingToken, error: requestError.message, request: null };
          }

          const request = (data?.[0] || null) as AppointmentRequestStatus | null;
          return { trackingToken, error: null, request };
        }),
      );

      const loadedRequests = results.flatMap((result) =>
        result.request ? [{ ...result.request, trackingToken: result.trackingToken }] : [],
      );
      const failedRequests = results.filter((result) => result.error);
      setRequests(loadedRequests);
      if (failedRequests.length > 0) {
        setError('No se pudo actualizar el estado de una o más solicitudes. Inténtalo de nuevo.');
        console.error('Error al consultar solicitudes del paciente:', failedRequests);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudieron cargar las solicitudes.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
    const intervalId = window.setInterval(() => void loadRequests(), 30000);
    return () => window.clearInterval(intervalId);
  }, [loadRequests]);

  const getStatusDisplay = (status: AppointmentRequestStatus['status']) => {
    if (status === 'approved') {
      return {
        label: 'Aprobada',
        message: 'El administrador confirmó tu cita.',
        classes: 'bg-emerald-50 text-emerald-700',
        Icon: CheckCircle,
      };
    }

    if (status === 'rejected') {
      return {
        label: 'Denegada',
        message: 'El administrador no pudo aprobar esta solicitud.',
        classes: 'bg-red-50 text-red-700',
        Icon: XCircle,
      };
    }

    return {
      label: 'En espera',
      message: 'El administrador todavía está revisando tu solicitud.',
      classes: 'bg-amber-50 text-amber-700',
      Icon: Clock,
    };
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-4 sm:p-6">
      <div className="mx-auto w-full max-w-2xl">
        <button
          onClick={() => navigate('/')}
          className="mb-4 inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Inicio
        </button>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-lg sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Mis solicitudes</h1>
              <p className="mt-1 text-sm text-slate-500">Consulta el estado de tus citas.</p>
            </div>
            <button
              onClick={() => void loadRequests(true)}
              disabled={refreshing || loading}
              aria-label="Actualizar estado"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Cargando tus solicitudes...</p>
          ) : requests.length > 0 ? (
            <div className="space-y-3">
              {requests.map((request) => {
                const status = getStatusDisplay(request.status);
                const StatusIcon = status.Icon;

                return (
                  <article key={request.trackingToken} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {request.specialty_name || 'Consulta médica'}
                        </p>
                        <p className="text-sm text-slate-500">
                          {request.doctor_name || (
                            request.status === 'pending'
                              ? 'El hospital asignará un médico.'
                              : 'Médico pendiente de asignación.'
                          )}
                        </p>
                      </div>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${status.classes}`}>
                        <StatusIcon className="h-3.5 w-3.5" />
                        {status.label}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-sm text-slate-600">
                      <p>
                        <span className="text-slate-400">Fecha:</span>{' '}
                        {new Date(`${request.requested_date}T12:00:00`).toLocaleDateString('es-VE')}
                      </p>
                      <p>
                        <span className="text-slate-400">Hora:</span>{' '}
                        {request.requested_time.slice(0, 5)}
                      </p>
                      <p>
                        <span className="text-slate-400">Turno:</span>{' '}
                        {request.shift === 'night' ? 'Noche' : 'Día'}
                      </p>
                      <p>
                        <span className="text-slate-400">Estado:</span>{' '}
                        {status.message}
                      </p>
                    </div>
                    {request.status === 'rejected' && request.rejection_reason && (
                      <div className="mt-3 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-800">
                        <span className="font-medium">Motivo:</span> {request.rejection_reason}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            !error && (
              <div className="py-8 text-center">
                <Calendar className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="font-medium text-slate-700">No hay solicitudes guardadas en este navegador</p>
                <p className="mt-1 text-sm text-slate-500">
                  Las solicitudes se consultan desde el mismo dispositivo y navegador donde fueron enviadas.
                </p>
                <button
                  onClick={() => navigate('/solicitar-cita')}
                  className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Solicitar una cita
                </button>
              </div>
            )
          )}
        </section>
      </div>
    </main>
  );
};

export default PatientRequestsPage;
