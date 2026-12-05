import React, { useState, useEffect, useCallback } from 'react';
import {
  Users, Calendar, Clock, BarChart3, Filter, Plus,
  CheckCircle, XCircle, AlertCircle, ChevronDown, User, Phone,
  LogOut, Shield, UserPlus, Stethoscope, Mail, Lock, Building2
} from 'lucide-react';
import { useAdminData } from '../hooks/useAdminData';
import { useSpecialties, useDoctors } from '../hooks/useSupabaseData';
import LoadingSpinner from './LoadingSpinner';
import Toast from './Toast';
import { supabase } from '../lib/supabase';

interface AdminDashboardProps {
  onLogout: () => void;
}

type AdminView = 'dashboard' | 'appointments' | 'requests' | 'availability' | 'create' | 'users';

interface Department {
  id: number;
  name: string;
}

interface AppointmentRequest {
  id: number;
  patient_name: string;
  patient_second_name: string | null;
  patient_last_name: string;
  patient_second_last_name: string | null;
  patient_document_type: 'V' | 'E' | null;
  patient_cedula: string;
  patient_phone: string | null;
  patient_phone_type: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_phone_type: string | null;
  patient_email: string | null;
  specialty_id: number;
  doctor_id: number | null;
  shift: 'day' | 'night';
  requested_date: string;
  requested_time: string;
  has_medical_history: boolean;
  status: string;
  rejection_reason: string | null;
  created_at: string;
  specialty: { name: string } | null;
  doctor: { first_name: string; last_name: string } | null;
}

interface RequestDoctor {
  id: number;
  first_name: string;
  last_name: string;
}

interface RequestDoctorSchedule {
  day_of_week: number;
  shift: 'day' | 'night';
  start_time: string;
  end_time: string;
}

interface ManualAppointmentSchedule {
  day_of_week: number;
  shift: 'day' | 'night';
  start_time: string;
  end_time: string;
}

interface ManualAppointmentRecord {
  scheduled_at: string;
  duration_min: number | null;
}

interface DoctorAvailabilitySchedule {
  doctor_id: number;
  shift: 'day' | 'night';
  start_time: string;
  end_time: string;
}

interface DoctorAvailabilityAppointment {
  doctor_id: number;
  scheduled_at: string;
}

interface DoctorAvailabilityRow {
  id: number;
  first_name: string;
  last_name: string;
  status: 'active' | 'inactive';
  specialty_id: number;
  specialty_name: string;
  day_limit: number;
  night_limit: number;
  day_count: number;
  night_count: number;
  schedules: DoctorAvailabilitySchedule[];
}

interface AdminPatientFormData {
  firstName: string;
  secondName: string;
  firstLastName: string;
  secondLastName: string;
  documentType: 'V' | 'E';
  cedula: string;
  phone: string;
  phoneType: '0412' | '0424' | 'local';
  emergencyPhone: string;
  emergencyPhoneType: '0412' | '0424' | 'local';
  email: string;
  hasMedicalHistory: boolean;
}

const CARACAS_TIME_ZONE = 'America/Caracas';
const MANUAL_APPOINTMENT_DURATION_MINUTES = 30;
const APPOINTMENT_STATUS_CHART_CONFIG = [
  { status: 'completed', label: 'Completadas', color: 'bg-emerald-500' },
  { status: 'scheduled', label: 'Programadas', color: 'bg-blue-500' },
  { status: 'cancelled', label: 'Canceladas', color: 'bg-rose-500' },
  { status: 'no-show', label: 'No asistió', color: 'bg-amber-500' },
];

function getCaracasDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CARACAS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function getNextDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1));
  return `${nextDate.getUTCFullYear()}-${String(nextDate.getUTCMonth() + 1).padStart(2, '0')}-${String(nextDate.getUTCDate()).padStart(2, '0')}`;
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function getCaracasWeekday(date: string): number {
  const weekday = new Date(`${date}T12:00:00-04:00`).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

function getCaracasMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: CARACAS_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value || 0);
  return part('hour') * 60 + part('minute');
}

function getAppointmentRequestPatientName(request: AppointmentRequest): string {
  return [
    request.patient_name,
    request.patient_second_name,
    request.patient_last_name,
    request.patient_second_last_name,
  ].filter(Boolean).join(' ');
}

function getPatientDisplayName(patient: {
  first_name: string;
  second_name?: string | null;
  last_name: string;
  second_last_name?: string | null;
}): string {
  return [
    patient.first_name,
    patient.second_name,
    patient.last_name,
    patient.second_last_name,
  ].filter(Boolean).join(' ');
}

// Helper function to extract error messages from Supabase errors
async function extractErrorMessage(err: unknown, defaultMessage: string): Promise<string> {
  if (typeof err === 'object' && err !== null && 'context' in err) {
    const context = (err as { context?: unknown }).context;
    if (context instanceof Response) {
      const body = await context.clone().text().catch(() => '');
      const details = body.trim() || context.statusText || 'Sin detalles devueltos';
      return `Edge Function respondió ${context.status}: ${details.slice(0, 500)}`;
    }
  }

  if (err instanceof Error) {
    return err.message;
  }
  
  if (typeof err === 'object' && err !== null) {
    const supabaseErr = err as Record<string, unknown>;
    
    if (supabaseErr.error && typeof supabaseErr.error === 'object') {
      const nestedError = supabaseErr.error as Record<string, unknown>;
      if (nestedError.message && typeof nestedError.message === 'string') {
        return nestedError.message;
      }
    }
    
    if (supabaseErr.message && typeof supabaseErr.message === 'string') {
      return supabaseErr.message;
    }
    
    if (supabaseErr.error_description && typeof supabaseErr.error_description === 'string') {
      return supabaseErr.error_description;
    }
    
    if (supabaseErr.details && typeof supabaseErr.details === 'string') {
      return supabaseErr.details;
    }
    
    if (supabaseErr.hint && typeof supabaseErr.hint === 'string') {
      return supabaseErr.hint;
    }
    
    if (supabaseErr.msg && typeof supabaseErr.msg === 'string') {
      return supabaseErr.msg;
    }
  }
  
  return defaultMessage;
}

function mapToUserFriendlyMessage(errorMessage: string): string {
  const lowerMessage = errorMessage.toLowerCase();

  if (
    lowerMessage.includes('failed to send a request') ||
    lowerMessage.includes('failed to fetch')
  ) {
    return 'No se pudo conectar con create-user-admin. Verifica la conexión y los registros de Supabase > Edge Functions. Antes de reintentar, comprueba Authentication > Users: la cuenta pudo haberse creado aunque no llegara la respuesta.';
  }
  
  if (
    lowerMessage.includes('duplicate') ||
    (lowerMessage.includes('already') &&
      (lowerMessage.includes('registered') || lowerMessage.includes('exists')))
  ) {
    return 'Este correo ya está registrado. Intenta con otro.';
  }
  
  if (lowerMessage.includes('invalid email') || lowerMessage.includes('invalid format')) {
    return 'El correo electrónico no es válido.';
  }
  
  if (lowerMessage.includes('password') || lowerMessage.includes('contraseña')) {
    return 'La contraseña no cumple con los requisitos de seguridad (mínimo 6 caracteres).';
  }
  
  if (lowerMessage.includes('specialty') || lowerMessage.includes('specialties')) {
    return 'Error: especialidad no válida. Verifica que exista.';
  }
  
  if (lowerMessage.includes('department')) {
    return 'Error: departamento no válido. Verifica que exista.';
  }
  
  if (lowerMessage.includes('permission') || lowerMessage.includes('denied') || lowerMessage.includes('not authorized')) {
    return 'No tienes permisos para realizar esta acción.';
  }
  
  if (lowerMessage.includes('network') || lowerMessage.includes('connection')) {
    return 'Error de conexión. Verifica tu conexión a internet.';
  }
  
  return errorMessage;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ onLogout }) => {
  const [view, setView] = useState<AdminView>('dashboard');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [createMode, setCreateMode] = useState<'doctor' | 'admin'>('doctor');
  
  const [doctorForm, setDoctorForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
    licenseNumber: '',
    specialtyId: '',
    departmentId: '',
  });
  
  const [adminForm, setAdminForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  
  const [departments, setDepartments] = useState<Department[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [appointmentRequests, setAppointmentRequests] = useState<AppointmentRequest[]>([]);
  const [requestStatusFilter, setRequestStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestActionId, setRequestActionId] = useState<number | null>(null);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [scheduleDialogRequest, setScheduleDialogRequest] = useState<AppointmentRequest | null>(null);
  const [requestDoctors, setRequestDoctors] = useState<RequestDoctor[]>([]);
  const [requestDoctorSchedules, setRequestDoctorSchedules] = useState<RequestDoctorSchedule[]>([]);
  const [selectedRequestDoctorId, setSelectedRequestDoctorId] = useState('');
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [requestDoctorsLoading, setRequestDoctorsLoading] = useState(false);
  const [requestSchedulesLoading, setRequestSchedulesLoading] = useState(false);
  const [rejectionDialogRequest, setRejectionDialogRequest] = useState<AppointmentRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectingRequest, setRejectingRequest] = useState(false);

  const {
    stats,
    appointments,
    loading,
    error,
    fetchAppointments,
    createManualAppointment,
    updateAppointmentStatus,
  } = useAdminData();

  const { specialties, loading: specialtiesLoading, error: specialtiesError } = useSpecialties();
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('');
  const {
    doctors,
    loading: doctorsLoading,
    error: doctorsError,
  } = useDoctors(selectedSpecialty ? Number(selectedSpecialty) : null);

  const [patientForm, setPatientForm] = useState<AdminPatientFormData>({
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
  const [selectedDoctor, setSelectedDoctor] = useState<string>('');
  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('');
  const [manualAppointmentTimes, setManualAppointmentTimes] = useState<string[]>([]);
  const [manualAppointmentTimesLoading, setManualAppointmentTimesLoading] = useState(false);
  const [manualAppointmentTimesError, setManualAppointmentTimesError] = useState<string | null>(null);
  const [availabilityDate, setAvailabilityDate] = useState(getCaracasDate());
  const [availabilityDoctors, setAvailabilityDoctors] = useState<DoctorAvailabilityRow[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [availabilitySavingDoctorId, setAvailabilitySavingDoctorId] = useState<number | null>(null);
  const [availabilityRefresh, setAvailabilityRefresh] = useState(0);
  const [availabilityScheduleDoctorId, setAvailabilityScheduleDoctorId] = useState<number | null>(null);
  const [availabilityScheduleForm, setAvailabilityScheduleForm] = useState({
    dayOfWeek: '1',
    shift: 'day' as 'day' | 'night',
    startTime: '08:00',
    endTime: '14:00',
  });
  const [availabilityExistingSchedules, setAvailabilityExistingSchedules] = useState<DoctorAvailabilitySchedule[]>([]);
  const [availabilityExistingSchedulesLoading, setAvailabilityExistingSchedulesLoading] = useState(false);
  const [availabilityExistingSchedulesError, setAvailabilityExistingSchedulesError] = useState<string | null>(null);
  const [availabilityScheduleSaving, setAvailabilityScheduleSaving] = useState(false);
  const [availabilityStatusSavingDoctorId, setAvailabilityStatusSavingDoctorId] = useState<number | null>(null);

  const fetchAppointmentRequests = useCallback(async () => {
    setRequestsLoading(true);
    setRequestsError(null);
    const { data, error: requestsFetchError } = await supabase
      .from('appointment_requests')
      .select(`
        id,
        patient_name,
        patient_second_name,
        patient_last_name,
        patient_second_last_name,
        patient_document_type,
        patient_cedula,
        patient_phone,
        patient_phone_type,
        emergency_contact_phone,
        emergency_contact_phone_type,
        patient_email,
        specialty_id,
        doctor_id,
        shift,
        requested_date,
        requested_time,
        has_medical_history,
        status,
        rejection_reason,
        created_at,
        specialty:specialties(name),
        doctor:doctors(first_name, last_name)
      `)
      .order('created_at', { ascending: false });

    if (requestsFetchError) {
      setRequestsError(requestsFetchError.message);
    } else {
      const requests = (data || []).map((request) => ({
        ...request,
        specialty: request.specialty?.[0] ?? null,
        doctor: request.doctor?.[0] ?? null,
      }));
      setAppointmentRequests(requests as AppointmentRequest[]);
    }
    setRequestsLoading(false);
  }, []);

  const visibleAppointmentRequests = appointmentRequests.filter((request) =>
    requestStatusFilter === 'all' || request.status === requestStatusFilter
  );

  useEffect(() => {
    if (view === 'requests') {
      fetchAppointmentRequests();
    }
  }, [view, fetchAppointmentRequests]);

  useEffect(() => {
    if (!scheduleDialogRequest || !selectedRequestDoctorId) {
      setRequestDoctorSchedules([]);
      return;
    }

    let active = true;
    const fetchDoctorSchedules = async () => {
      setRequestSchedulesLoading(true);
      const { data, error: schedulesError } = await supabase
        .from('doctor_schedules')
        .select('day_of_week, shift, start_time, end_time')
        .eq('doctor_id', Number(selectedRequestDoctorId))
        .eq('shift', scheduleDialogRequest.shift);

      if (!active) return;
      if (schedulesError) {
        setRequestDoctorSchedules([]);
        setToast({ message: schedulesError.message, type: 'error' });
      } else {
        setRequestDoctorSchedules((data || []) as RequestDoctorSchedule[]);
      }
      setRequestSchedulesLoading(false);
    };

    void fetchDoctorSchedules();
    return () => {
      active = false;
    };
  }, [scheduleDialogRequest, selectedRequestDoctorId]);

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const { data, error: deptError } = await supabase
          .from('departments')
          .select('id, name')
          .eq('status', 'active')
          .order('name');

        if (deptError) throw deptError;
        setDepartments(data || []);
      } catch (err) {
        console.error('Error fetching departments:', err);
      }
    };
    
    if (view === 'users') {
      fetchDepartments();
    }
  }, [view]);

  useEffect(() => {
    if (view !== 'availability' || !availabilityDate) return;

    let active = true;
    const fetchAvailability = async () => {
      setAvailabilityLoading(true);
      setAvailabilityError(null);
      const nextDate = getNextDate(availabilityDate);
      const startOfDay = new Date(`${availabilityDate}T00:00:00-04:00`).toISOString();
      const startOfNextDay = new Date(`${nextDate}T00:00:00-04:00`).toISOString();
      const weekday = getCaracasWeekday(availabilityDate);

      const [doctorsResult, schedulesResult, appointmentsResult] = await Promise.all([
        supabase
          .from('doctors')
          .select('id, first_name, last_name, status, specialty_id, max_appointments_day, max_appointments_night, specialty:specialties(name)')
          .in('status', ['active', 'inactive'])
          .order('first_name'),
        supabase
          .from('doctor_schedules')
          .select('doctor_id, shift, start_time, end_time')
          .eq('day_of_week', weekday),
        supabase
          .from('appointments')
          .select('doctor_id, scheduled_at')
          .eq('status', 'scheduled')
          .gte('scheduled_at', startOfDay)
          .lt('scheduled_at', startOfNextDay),
      ]);

      if (!active) return;
      const queryError = doctorsResult.error || schedulesResult.error || appointmentsResult.error;
      if (queryError) {
        setAvailabilityDoctors([]);
        setAvailabilityError(queryError.message);
        setAvailabilityLoading(false);
        return;
      }

      const schedules = (schedulesResult.data || []) as DoctorAvailabilitySchedule[];
      const bookedAppointments = (appointmentsResult.data || []) as DoctorAvailabilityAppointment[];
      const rows = (doctorsResult.data || []).map((doctor) => {
        const doctorSchedules = schedules.filter((schedule) => schedule.doctor_id === doctor.id);
        const doctorAppointments = bookedAppointments.filter(
          (appointment) =>
            appointment.doctor_id === doctor.id &&
            getCaracasDate(new Date(appointment.scheduled_at)) === availabilityDate,
        );
        const countShift = (shift: 'day' | 'night') =>
          doctorAppointments.filter((appointment) => {
            const appointmentMinutes = getCaracasMinutes(new Date(appointment.scheduled_at));
            return doctorSchedules.some(
              (schedule) =>
                schedule.shift === shift &&
                timeToMinutes(schedule.start_time) <= appointmentMinutes &&
                timeToMinutes(schedule.end_time) > appointmentMinutes,
            );
          }).length;
        const specialty = doctor.specialty as { name: string } | { name: string }[] | null;
        const specialtyName = Array.isArray(specialty)
          ? specialty[0]?.name
          : specialty?.name;

        return {
          id: doctor.id as number,
          first_name: doctor.first_name as string,
          last_name: doctor.last_name as string,
          status: doctor.status as 'active' | 'inactive',
          specialty_id: doctor.specialty_id as number,
          specialty_name: specialtyName || 'Sin especialidad',
          day_limit: (doctor.max_appointments_day as number | null) ?? 12,
          night_limit: (doctor.max_appointments_night as number | null) ?? 12,
          day_count: countShift('day'),
          night_count: countShift('night'),
          schedules: doctorSchedules,
        };
      });

      setAvailabilityDoctors(rows);
      setAvailabilityLoading(false);
    };

    void fetchAvailability();
    return () => {
      active = false;
    };
  }, [availabilityDate, availabilityRefresh, view]);

  useEffect(() => {
    if (availabilityScheduleDoctorId === null) {
      setAvailabilityExistingSchedules([]);
      setAvailabilityExistingSchedulesError(null);
      setAvailabilityExistingSchedulesLoading(false);
      return;
    }

    let active = true;
    const fetchExistingSchedules = async () => {
      setAvailabilityExistingSchedulesLoading(true);
      setAvailabilityExistingSchedulesError(null);
      const { data, error: schedulesError } = await supabase
        .from('doctor_schedules')
        .select('doctor_id, shift, start_time, end_time')
        .eq('doctor_id', availabilityScheduleDoctorId)
        .eq('day_of_week', Number(availabilityScheduleForm.dayOfWeek));

      if (!active) return;
      if (schedulesError) {
        setAvailabilityExistingSchedules([]);
        setAvailabilityExistingSchedulesError(schedulesError.message);
      } else {
        setAvailabilityExistingSchedules((data || []) as DoctorAvailabilitySchedule[]);
      }
      setAvailabilityExistingSchedulesLoading(false);
    };

    void fetchExistingSchedules();
    return () => {
      active = false;
    };
  }, [availabilityScheduleDoctorId, availabilityScheduleForm.dayOfWeek]);

  const saveDoctorAppointmentLimits = async (doctor: DoctorAvailabilityRow) => {
    if (
      !Number.isInteger(doctor.day_limit) ||
      !Number.isInteger(doctor.night_limit) ||
      doctor.day_limit < 0 ||
      doctor.day_limit > 1000 ||
      doctor.night_limit < 0 ||
      doctor.night_limit > 1000
    ) {
      setToast({ message: 'Cada cupo debe ser un número entero entre 0 y 1000.', type: 'error' });
      return;
    }

    setAvailabilitySavingDoctorId(doctor.id);
    const { error: saveError } = await supabase.rpc('admin_set_doctor_appointment_limits', {
      p_doctor_id: doctor.id,
      p_day_limit: doctor.day_limit,
      p_night_limit: doctor.night_limit,
    });

    if (saveError) {
      setToast({ message: saveError.message, type: 'error' });
    } else {
      setToast({ message: `Cupos de Dr. ${doctor.first_name} ${doctor.last_name} actualizados.`, type: 'success' });
    }
    setAvailabilitySavingDoctorId(null);
  };

  const saveDoctorSchedule = async (doctor: DoctorAvailabilityRow) => {
    if (
      !availabilityScheduleForm.startTime ||
      !availabilityScheduleForm.endTime ||
      availabilityScheduleForm.startTime >= availabilityScheduleForm.endTime
    ) {
      setToast({ message: 'La hora de inicio debe ser anterior a la hora de fin.', type: 'error' });
      return;
    }

    const startMinutes = timeToMinutes(availabilityScheduleForm.startTime);
    const endMinutes = timeToMinutes(availabilityScheduleForm.endTime);
    const conflictingSchedule = availabilityExistingSchedules.find((schedule) =>
      startMinutes < timeToMinutes(schedule.end_time) &&
      endMinutes > timeToMinutes(schedule.start_time),
    );
    if (conflictingSchedule) {
      setToast({
        message: `Se cruza con el turno ${conflictingSchedule.shift === 'day' ? 'día' : 'noche'} (${conflictingSchedule.start_time.slice(0, 5)}–${conflictingSchedule.end_time.slice(0, 5)}). Puedes agregar otro horario ese día si no se superponen.`,
        type: 'error',
      });
      return;
    }

    setAvailabilityScheduleSaving(true);
    const { error: scheduleError } = await supabase.rpc('admin_add_doctor_schedule', {
      p_doctor_id: doctor.id,
      p_day_of_week: Number(availabilityScheduleForm.dayOfWeek),
      p_shift: availabilityScheduleForm.shift,
      p_start_time: availabilityScheduleForm.startTime,
      p_end_time: availabilityScheduleForm.endTime,
    });

    if (scheduleError) {
      setToast({ message: scheduleError.message, type: 'error' });
    } else {
      setToast({ message: `Horario agregado para Dr. ${doctor.first_name} ${doctor.last_name}.`, type: 'success' });
      setAvailabilityScheduleDoctorId(null);
      setAvailabilityRefresh((current) => current + 1);
    }
    setAvailabilityScheduleSaving(false);
  };

  const toggleDoctorStatus = async (doctor: DoctorAvailabilityRow) => {
    const nextStatus = doctor.status === 'active' ? 'inactive' : 'active';
    setAvailabilityStatusSavingDoctorId(doctor.id);
    const { error: statusError } = await supabase.rpc('admin_set_doctor_status', {
      p_doctor_id: doctor.id,
      p_status: nextStatus,
    });

    if (statusError) {
      setToast({ message: statusError.message, type: 'error' });
    } else {
      setToast({
        message: `Dr. ${doctor.first_name} ${doctor.last_name}: ${nextStatus === 'active' ? 'activo' : 'inactivo'}.`,
        type: 'success',
      });
      setAvailabilityDoctors((previous) => previous.map((item) =>
        item.id === doctor.id ? { ...item, status: nextStatus } : item,
      ));
    }
    setAvailabilityStatusSavingDoctorId(null);
  };

  useEffect(() => {
    setAppointmentTime('');
    setManualAppointmentTimes([]);
    setManualAppointmentTimesError(null);
    if (view !== 'create' || !selectedDoctor || !appointmentDate) {
      setManualAppointmentTimesLoading(false);
      return;
    }

    let active = true;
    const fetchManualAppointmentTimes = async () => {
      setManualAppointmentTimesLoading(true);
      setManualAppointmentTimesError(null);
      const nextDate = getNextDate(appointmentDate);
      const startOfDay = new Date(`${appointmentDate}T00:00:00-04:00`).toISOString();
      const startOfNextDay = new Date(`${nextDate}T00:00:00-04:00`).toISOString();

      const [schedulesResult, appointmentsResult, doctorResult] = await Promise.all([
        supabase
          .from('doctor_schedules')
          .select('day_of_week, shift, start_time, end_time')
          .eq('doctor_id', Number(selectedDoctor))
          .eq('day_of_week', getCaracasWeekday(appointmentDate)),
        supabase
          .from('appointments')
          .select('scheduled_at, duration_min')
          .eq('doctor_id', Number(selectedDoctor))
          .eq('status', 'scheduled')
          .gte('scheduled_at', startOfDay)
          .lt('scheduled_at', startOfNextDay),
        supabase
          .from('doctors')
          .select('max_appointments_day, max_appointments_night')
          .eq('id', Number(selectedDoctor))
          .maybeSingle(),
      ]);

      if (!active) return;
      if (schedulesResult.error || appointmentsResult.error || doctorResult.error || !doctorResult.data) {
        setManualAppointmentTimesError(
          schedulesResult.error?.message ||
          appointmentsResult.error?.message ||
          doctorResult.error?.message ||
          'No se pudo comprobar la disponibilidad del médico.',
        );
        setManualAppointmentTimesLoading(false);
        return;
      }

      const schedules = (schedulesResult.data || []) as ManualAppointmentSchedule[];
      const bookedAppointments = (appointmentsResult.data || []) as ManualAppointmentRecord[];
      const bookedByShift = bookedAppointments.reduce(
        (counts, appointment) => {
          const appointmentMinutes = getCaracasMinutes(new Date(appointment.scheduled_at));
          const matchingSchedule = schedules.find(
            (schedule) =>
              timeToMinutes(schedule.start_time) <= appointmentMinutes &&
              timeToMinutes(schedule.end_time) > appointmentMinutes,
          );
          if (matchingSchedule) counts[matchingSchedule.shift] += 1;
          return counts;
        },
        { day: 0, night: 0 },
      );
      const limits = {
        day: doctorResult.data.max_appointments_day ?? 12,
        night: doctorResult.data.max_appointments_night ?? 12,
      };
      const bookedIntervals = bookedAppointments.map((appointment) => {
        const startsAt = new Date(appointment.scheduled_at);
        const start = getCaracasMinutes(startsAt);
        return {
          start,
          end: start + (appointment.duration_min || MANUAL_APPOINTMENT_DURATION_MINUTES),
        };
      });
      const currentDate = getCaracasDate();
      const currentMinutes = getCaracasMinutes(new Date());
      const availableTimes = new Set<string>();

      schedules.forEach((schedule) => {
        if (bookedByShift[schedule.shift] >= limits[schedule.shift]) return;

        const scheduleStart = timeToMinutes(schedule.start_time);
        const scheduleEnd = timeToMinutes(schedule.end_time);
        for (
          let start = scheduleStart;
          start + MANUAL_APPOINTMENT_DURATION_MINUTES <= scheduleEnd;
          start += MANUAL_APPOINTMENT_DURATION_MINUTES
        ) {
          const end = start + MANUAL_APPOINTMENT_DURATION_MINUTES;
          const isPastSlot = appointmentDate === currentDate && start <= currentMinutes;
          const isBooked = bookedIntervals.some((booked) => start < booked.end && end > booked.start);
          if (!isPastSlot && !isBooked) {
            availableTimes.add(minutesToTime(start));
          }
        }
      });

      setManualAppointmentTimes(Array.from(availableTimes).sort());
      setManualAppointmentTimesLoading(false);
    };

    void fetchManualAppointmentTimes();
    return () => {
      active = false;
    };
  }, [appointmentDate, selectedDoctor, view]);

  const handleApplyFilters = () => {
    fetchAppointments({ status: statusFilter || undefined, date: dateFilter || undefined });
    setShowFilters(false);
  };

  const handleClearFilters = () => {
    setStatusFilter('');
    setDateFilter('');
    fetchAppointments({});
    setShowFilters(false);
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor || !selectedSpecialty || !appointmentDate || !appointmentTime) {
      setToast({ message: 'Complete los datos del paciente, la especialidad, el médico y el horario disponible.', type: 'error' });
      return;
    }
    if (!manualAppointmentTimes.includes(appointmentTime)) {
      setToast({ message: 'Ese horario ya no está disponible. Actualice la fecha o seleccione otro horario.', type: 'error' });
      return;
    }

    setSubmitting(true);
    const scheduledAt = new Date(`${appointmentDate}T${appointmentTime}:00-04:00`).toISOString();
    const result = await createManualAppointment({
      patient: {
        ...patientForm,
        firstName: patientForm.firstName.trim(),
        secondName: patientForm.secondName.trim(),
        firstLastName: patientForm.firstLastName.trim(),
        secondLastName: patientForm.secondLastName.trim(),
        cedula: patientForm.cedula.trim(),
        phone: patientForm.phone.trim(),
        emergencyPhone: patientForm.emergencyPhone.trim(),
        email: patientForm.email.trim(),
      },
      doctorId: Number(selectedDoctor),
      specialtyId: Number(selectedSpecialty),
      scheduledAt,
    });

    if (result.success) {
      setToast({ message: 'Cita creada exitosamente', type: 'success' });
      setPatientForm({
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
      setSelectedSpecialty('');
      setSelectedDoctor('');
      setAppointmentDate('');
      setAppointmentTime('');
      setManualAppointmentTimes([]);
      setView('appointments');
    } else {
      setToast({ message: result.error || 'Error al crear cita', type: 'error' });
    }
    setSubmitting(false);
  };

  const handleStatusUpdate = async (appointmentId: number, newStatus: string) => {
    const result = await updateAppointmentStatus(appointmentId, newStatus);
    if (result.success) {
      setToast({ message: 'Estado actualizado', type: 'success' });
    } else {
      setToast({ message: result.error || 'Error al actualizar', type: 'error' });
    }
  };

  const openScheduleDialog = async (request: AppointmentRequest) => {
    setScheduleDialogRequest(request);
    setRequestDoctors([]);
    setRequestDoctorSchedules([]);
    setSelectedRequestDoctorId('');
    setScheduleDate(request.requested_date);
    setScheduleTime(request.requested_time.slice(0, 5));
    setRequestDoctorsLoading(true);

    const { data, error: doctorsError } = await supabase
      .from('doctors')
      .select('id, first_name, last_name')
      .eq('specialty_id', request.specialty_id)
      .eq('status', 'active')
      .order('first_name');

    if (doctorsError) {
      setToast({ message: doctorsError.message, type: 'error' });
      setScheduleDialogRequest(null);
    } else {
      const availableDoctors = (data || []) as RequestDoctor[];
      setRequestDoctors(availableDoctors);
      if (availableDoctors.length > 0) {
        setSelectedRequestDoctorId(String(availableDoctors[0].id));
      } else {
        setToast({ message: 'No hay médicos activos para esta especialidad.', type: 'error' });
        setScheduleDialogRequest(null);
      }
    }
    setRequestDoctorsLoading(false);
  };

  const selectedRequestDateDay = scheduleDate
    ? new Date(`${scheduleDate}T12:00:00`).getDay() || 7
    : 0;
  const isRequestScheduleAvailable = requestDoctorSchedules.some((schedule) => (
    schedule.day_of_week === selectedRequestDateDay &&
    schedule.shift === scheduleDialogRequest?.shift &&
    schedule.start_time.slice(0, 5) <= scheduleTime &&
    schedule.end_time.slice(0, 5) > scheduleTime
  ));

  const handleScheduleAppointmentRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!scheduleDialogRequest || !selectedRequestDoctorId || !scheduleDate || !scheduleTime) return;
    if (!isRequestScheduleAvailable) {
      setToast({ message: 'El médico no tiene disponibilidad para ese día y hora.', type: 'error' });
      return;
    }

    setRequestActionId(scheduleDialogRequest.id);
    const { error: scheduleError } = await supabase.rpc('schedule_appointment_request', {
      p_request_id: scheduleDialogRequest.id,
      p_doctor_id: Number(selectedRequestDoctorId),
      p_scheduled_at: `${scheduleDate}T${scheduleTime}:00-04:00`,
    });

    if (scheduleError) {
      setToast({ message: scheduleError.message || 'No se pudo agendar la cita', type: 'error' });
    } else {
      setToast({ message: 'Cita agendada y médico asignado.', type: 'success' });
      setScheduleDialogRequest(null);
      await Promise.all([fetchAppointmentRequests(), fetchAppointments()]);
    }
    setRequestActionId(null);
  };

  const handleRejectAppointmentRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!rejectionDialogRequest || !rejectionReason.trim()) return;

    setRejectingRequest(true);
    const { error: rejectionError } = await supabase.rpc('reject_appointment_request', {
      p_request_id: rejectionDialogRequest.id,
      p_reason: rejectionReason.trim(),
    });

    if (rejectionError) {
      setToast({ message: rejectionError.message || 'No se pudo rechazar la solicitud', type: 'error' });
    } else {
      setToast({ message: 'Solicitud rechazada con motivo.', type: 'success' });
      setRejectionDialogRequest(null);
      setRejectionReason('');
      await fetchAppointmentRequests();
    }
    setRejectingRequest(false);
  };

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (doctorForm.password !== doctorForm.confirmPassword) {
      setToast({ message: 'Las contraseñas no coinciden', type: 'error' });
      return;
    }
    
    if (doctorForm.password.length < 6) {
      setToast({ message: 'La contraseña debe tener al menos 6 caracteres', type: 'error' });
      return;
    }

    if (!doctorForm.specialtyId) {
      setToast({ message: 'Seleccione una especialidad', type: 'error' });
      return;
    }

    setSubmitting(true);
    let authUserCreated = false;

    try {
      const { data: fnData, error: fnError } = await supabase.functions.invoke('create-user-admin', {
        body: {
          email: doctorForm.email,
          password: doctorForm.password,
          metadata: {
            role: 'doctor',
            first_name: doctorForm.firstName,
            last_name: doctorForm.lastName,
            phone: doctorForm.phone,
            specialty_id: Number(doctorForm.specialtyId),
            license_number: doctorForm.licenseNumber,
            department_id: doctorForm.departmentId ? Number(doctorForm.departmentId) : null,
          },
        },
      });

      if (fnError) throw fnError;

      const userId = fnData?.user_id;
      if (typeof userId !== 'string' || !userId) {
        throw new Error('La función de creación no devolvió el identificador de usuario.');
      }
      authUserCreated = true;

      const { error: profileError } = await supabase.rpc('admin_register_staff_profile', {
        p_user_id: userId,
        p_role: 'doctor',
        p_first_name: doctorForm.firstName,
        p_last_name: doctorForm.lastName,
        p_email: doctorForm.email,
        p_phone: doctorForm.phone,
        p_license_number: doctorForm.licenseNumber,
        p_specialty_id: Number(doctorForm.specialtyId),
        p_department_id: doctorForm.departmentId ? Number(doctorForm.departmentId) : null,
      });

      if (profileError) throw profileError;

      setToast({ message: 'Médico creado exitosamente', type: 'success' });
      
      setDoctorForm({
        firstName: '',
        lastName: '',
        phone: '',
        email: '',
        password: '',
        confirmPassword: '',
        licenseNumber: '',
        specialtyId: '',
        departmentId: '',
      });
      
    } catch (err) {
      const rawErrorMessage = await extractErrorMessage(err, 'Error al crear médico');
      const errorMessage = mapToUserFriendlyMessage(rawErrorMessage);
      setToast({ 
        message: authUserCreated
          ? `La cuenta de acceso se creó, pero el perfil quedó incompleto: ${errorMessage}`
          : errorMessage,
        type: 'error' 
      });
    }

    setSubmitting(false);
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (adminForm.password !== adminForm.confirmPassword) {
      setToast({ message: 'Las contraseñas no coinciden', type: 'error' });
      return;
    }
    
    if (adminForm.password.length < 6) {
      setToast({ message: 'La contraseña debe tener al menos 6 caracteres', type: 'error' });
      return;
    }

    setSubmitting(true);
    let authUserCreated = false;

    try {
      const { data: fnData, error: fnError } = await supabase.functions.invoke('create-user-admin', {
        body: {
          email: adminForm.email,
          password: adminForm.password,
          metadata: {
            role: 'admin',
            first_name: adminForm.firstName,
            last_name: adminForm.lastName,
          },
        },
      });

      if (fnError) throw fnError;

      const userId = fnData?.user_id;
      if (typeof userId !== 'string' || !userId) {
        throw new Error('La función de creación no devolvió el identificador de usuario.');
      }
      authUserCreated = true;

      const { error: profileError } = await supabase.rpc('admin_register_staff_profile', {
        p_user_id: userId,
        p_role: 'admin',
        p_first_name: adminForm.firstName,
        p_last_name: adminForm.lastName,
        p_email: adminForm.email,
        p_phone: null,
        p_license_number: null,
        p_specialty_id: null,
        p_department_id: null,
      });

      if (profileError) throw profileError;

      setToast({ message: 'Administrador creado exitosamente', type: 'success' });
      
      setAdminForm({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        confirmPassword: '',
      });
      
    } catch (err) {
      const rawErrorMessage = await extractErrorMessage(err, 'Error al crear administrador');
      const errorMessage = mapToUserFriendlyMessage(rawErrorMessage);
      setToast({ 
        message: authUserCreated
          ? `La cuenta de acceso se creó, pero el perfil quedó incompleto: ${errorMessage}`
          : errorMessage,
        type: 'error' 
      });
    }

    setSubmitting(false);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('es-ES', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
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
    const configs: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
      scheduled: { bg: 'bg-blue-100', text: 'text-blue-700', icon: <Clock className="w-3 h-3" /> },
      completed: { bg: 'bg-emerald-100', text: 'text-emerald-700', icon: <CheckCircle className="w-3 h-3" /> },
      cancelled: { bg: 'bg-red-100', text: 'text-red-700', icon: <XCircle className="w-3 h-3" /> },
      'no-show': { bg: 'bg-slate-100', text: 'text-slate-700', icon: <AlertCircle className="w-3 h-3" /> },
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

  const today = getCaracasDate();

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center mx-auto mb-3">
            <LoadingSpinner size="md" className="text-purple-600" />
          </div>
          <p className="text-slate-500 font-medium">Cargando panel de administración...</p>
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
      <div className="bg-gradient-to-r from-purple-700 via-purple-800 to-indigo-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/10 rounded-lg">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-semibold">Panel de Administración</h1>
                <p className="text-xs text-purple-200">Gestión de citas y usuarios</p>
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

      <div className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex gap-1 overflow-x-auto">
            <button 
              onClick={() => setView('dashboard')} 
              className={`px-3 py-2.5 font-medium text-xs whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
                view === 'dashboard' ? 'border-purple-600 text-purple-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Dashboard
            </button>
            <button 
              onClick={() => setView('appointments')} 
              className={`px-3 py-2.5 font-medium text-xs whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
                view === 'appointments' ? 'border-purple-600 text-purple-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Calendar className="w-4 h-4" />
              Citas
            </button>
            <button 
              onClick={() => setView('requests')} 
              className={`px-3 py-2.5 font-medium text-xs whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
                view === 'requests' ? 'border-purple-600 text-purple-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Clock className="w-4 h-4" />
              Solicitudes
            </button>
            <button 
              onClick={() => setView('availability')} 
              className={`px-3 py-2.5 font-medium text-xs whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
                view === 'availability' ? 'border-purple-600 text-purple-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Stethoscope className="w-4 h-4" />
              Disponibilidad
            </button>
            <button 
              onClick={() => setView('create')} 
              className={`px-3 py-2.5 font-medium text-xs whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
                view === 'create' ? 'border-purple-600 text-purple-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Plus className="w-4 h-4" />
              Nueva Cita
            </button>
            <button 
              onClick={() => setView('users')} 
              className={`px-3 py-2.5 font-medium text-xs whitespace-nowrap border-b-2 transition-all flex items-center gap-2 ${
                view === 'users' ? 'border-purple-600 text-purple-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Crear Usuarios
            </button>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
        {view === 'dashboard' && (
          <div className="space-y-5">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white rounded-xl border border-slate-100 p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-600 rounded-lg">
                    <Users className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Total Pacientes</p>
                    <p className="text-xl font-semibold text-slate-900">{stats.totalPatients}</p>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl border border-slate-100 p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-600 rounded-lg">
                    <Calendar className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Total Citas</p>
                    <p className="text-xl font-semibold text-slate-900">{stats.totalAppointments}</p>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl border border-slate-100 p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-600 rounded-lg">
                    <Clock className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Citas Hoy</p>
                    <p className="text-xl font-semibold text-slate-900">{stats.todayAppointments}</p>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl border border-slate-100 p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-purple-600 rounded-lg">
                    <BarChart3 className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Especialidades</p>
                    <p className="text-xl font-semibold text-slate-900">{stats.appointmentsBySpecialty.length}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                <div className="p-4 border-b border-slate-100">
                  <h3 className="text-base font-semibold text-slate-900">Citas por Especialidad</h3>
                  <p className="text-sm text-slate-500">Distribución de citas médicas</p>
                </div>
                <div className="p-4">
                  {stats.appointmentsBySpecialty.length > 0 ? (
                    <div className="space-y-4">
                      {stats.appointmentsBySpecialty.map((item, index) => {
                        const maxCount = stats.appointmentsBySpecialty[0]?.count || 1;
                        const percentage = (item.count / maxCount) * 100;
                        const colors = ['from-blue-500 to-blue-600', 'from-emerald-500 to-emerald-600', 'from-purple-500 to-purple-600', 'from-amber-500 to-orange-500', 'from-rose-500 to-rose-600'];
                        const colorClass = colors[index % colors.length];
                        return (
                          <div key={item.specialty} className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium text-slate-700">{item.specialty}</span>
                              <span className="text-slate-500">{item.count} citas</span>
                            </div>
                            <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                              <div className={`h-full bg-gradient-to-r ${colorClass} rounded-full transition-all duration-500`} style={{ width: `${percentage}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-slate-500">
                      <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>No hay datos de especialidades</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                <div className="p-4 border-b border-slate-100">
                  <h3 className="text-base font-semibold text-slate-900">Cumplimiento de citas</h3>
                  <p className="text-sm text-slate-500">Estado de todas las citas registradas</p>
                </div>
                <div className="p-4">
                  {stats.totalAppointments > 0 ? (
                    <div className="space-y-4">
                      {APPOINTMENT_STATUS_CHART_CONFIG.map((item) => {
                        const count = stats.appointmentsByStatus.find(
                          (appointment) => appointment.status === item.status,
                        )?.count || 0;
                        const percentage = (count / stats.totalAppointments) * 100;
                        return (
                          <div key={item.status} className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium text-slate-700">{item.label}</span>
                              <span className="text-slate-500">{count} ({Math.round(percentage)}%)</span>
                            </div>
                            <div
                              className="h-3 overflow-hidden rounded-full bg-slate-100"
                              role="img"
                              aria-label={`${item.label}: ${count} citas, ${Math.round(percentage)} por ciento`}
                            >
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${item.color}`}
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-8 text-center text-slate-500">
                      <BarChart3 className="mx-auto mb-3 h-12 w-12 opacity-50" />
                      <p>Aún no hay citas registradas.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'availability' && (
          <section className="space-y-4">
            <header className="flex flex-col gap-3 rounded-xl border border-slate-100 bg-white p-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Disponibilidad y cupos médicos</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Consulta médicos con horario para la fecha y configura su máximo recurrente por turno.
                </p>
              </div>
              <label className="text-sm font-medium text-slate-700">
                Fecha a consultar
                <input
                  type="date"
                  value={availabilityDate}
                  onChange={(event) => {
                    if (event.target.value) setAvailabilityDate(event.target.value);
                  }}
                  className="mt-1 block rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                />
              </label>
            </header>

            <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
              El cupo se configura por médico y turno, y se repite en los días que tenga ese horario. Si un turno llega al límite, la cita no se agenda y administración podrá ofrecer otra fecha u otro turno.
            </div>

            {availabilityLoading && (
              <div className="flex justify-center rounded-xl border border-slate-100 bg-white p-8">
                <LoadingSpinner className="text-purple-600" />
              </div>
            )}
            {availabilityError && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                No se pudo cargar la disponibilidad: {availabilityError}
              </p>
            )}
            {!availabilityLoading && !availabilityError && availabilityDoctors.length === 0 && (
              <div className="rounded-xl border border-slate-100 bg-white p-8 text-center text-slate-500">
                No hay médicos registrados.
              </div>
            )}

            {!availabilityLoading && !availabilityError && availabilityDoctors.length > 0 && (
              <div className="grid gap-4 lg:grid-cols-2">
                {availabilityDoctors.map((doctor) => {
                  const daySchedules = doctor.schedules.filter((schedule) => schedule.shift === 'day');
                  const nightSchedules = doctor.schedules.filter((schedule) => schedule.shift === 'night');
                  const hasSchedule = doctor.schedules.length > 0;
                  const hasRemainingCapacity =
                    doctor.status === 'active' &&
                    ((daySchedules.length > 0 && doctor.day_count < doctor.day_limit) ||
                    (nightSchedules.length > 0 && doctor.night_count < doctor.night_limit));
                  return (
                    <article key={doctor.id} className="overflow-hidden rounded-xl border border-slate-100 bg-white">
                      <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4">
                        <div>
                          <h3 className="font-semibold text-slate-900">Dr. {doctor.first_name} {doctor.last_name}</h3>
                          <p className="text-sm text-slate-500">{doctor.specialty_name}</p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            doctor.status === 'inactive'
                              ? 'bg-rose-50 text-rose-700'
                              : hasRemainingCapacity
                                ? 'bg-emerald-50 text-emerald-700'
                                : hasSchedule
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-slate-100 text-slate-500'
                          }`}>
                            {doctor.status === 'inactive'
                              ? 'Inactivo'
                              : hasRemainingCapacity
                                ? 'Con horario y cupo'
                                : hasSchedule
                                  ? 'Cupo agotado esa fecha'
                                  : 'Sin horario esa fecha'}
                          </span>
                          <button
                            type="button"
                            onClick={() => void toggleDoctorStatus(doctor)}
                            disabled={availabilityStatusSavingDoctorId === doctor.id}
                            className={`rounded-lg px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                              doctor.status === 'active'
                                ? 'border border-rose-200 text-rose-700 hover:bg-rose-50'
                                : 'border border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {availabilityStatusSavingDoctorId === doctor.id
                              ? 'Actualizando...'
                              : doctor.status === 'active'
                                ? 'Desactivar médico'
                                : 'Activar médico'}
                          </button>
                        </div>
                      </div>

                      <div className="grid gap-3 p-4 sm:grid-cols-2">
                        {([
                          { shift: 'day' as const, label: 'Turno día', schedules: daySchedules, count: doctor.day_count, limit: doctor.day_limit },
                          { shift: 'night' as const, label: 'Turno noche', schedules: nightSchedules, count: doctor.night_count, limit: doctor.night_limit },
                        ]).map((shift) => (
                          <div key={shift.shift} className="rounded-lg border border-slate-200 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-sm font-semibold text-slate-800">{shift.label}</h4>
                              <span className={`text-xs font-medium ${
                                shift.schedules.length ? 'text-emerald-700' : 'text-slate-400'
                              }`}>
                                {shift.schedules.length
                                  ? shift.schedules.map((schedule) => `${schedule.start_time.slice(0, 5)}–${schedule.end_time.slice(0, 5)}`).join(', ')
                                  : 'Sin horario'}
                              </span>
                            </div>
                            <p className="mt-2 text-sm text-slate-600">
                              {shift.count} de {shift.limit} citas ocupadas
                            </p>
                            <label className="mt-2 block text-xs font-medium text-slate-600">
                              Máximo de citas por turno
                              <input
                                type="number"
                                min="0"
                                max="1000"
                                step="1"
                                value={shift.limit}
                                onChange={(event) => {
                                  const value = event.target.value === '' ? 0 : Number(event.target.value);
                                  setAvailabilityDoctors((previous) => previous.map((item) => item.id !== doctor.id
                                    ? item
                                    : shift.shift === 'day'
                                      ? { ...item, day_limit: value }
                                      : { ...item, night_limit: value }));
                                }}
                                className="mt-1 block w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                              />
                            </label>
                          </div>
                        ))}
                      </div>

                      <div className="border-t border-slate-100 px-4 py-3">
                        {availabilityScheduleDoctorId === doctor.id ? (
                          <div className="space-y-3 rounded-lg bg-slate-50 p-3">
                            <h4 className="text-sm font-semibold text-slate-800">Agregar horario semanal</h4>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <label className="text-xs font-medium text-slate-600">
                                Día
                                <select
                                  value={availabilityScheduleForm.dayOfWeek}
                                  onChange={(event) => setAvailabilityScheduleForm((form) => ({ ...form, dayOfWeek: event.target.value }))}
                                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                                >
                                  <option value="1">Lunes</option>
                                  <option value="2">Martes</option>
                                  <option value="3">Miércoles</option>
                                  <option value="4">Jueves</option>
                                  <option value="5">Viernes</option>
                                  <option value="6">Sábado</option>
                                  <option value="7">Domingo</option>
                                </select>
                              </label>
                              <label className="text-xs font-medium text-slate-600">
                                Turno
                                <select
                                  value={availabilityScheduleForm.shift}
                                  onChange={(event) => setAvailabilityScheduleForm((form) => ({ ...form, shift: event.target.value as 'day' | 'night' }))}
                                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                                >
                                  <option value="day">Día</option>
                                  <option value="night">Noche</option>
                                </select>
                              </label>
                              <label className="text-xs font-medium text-slate-600">
                                Desde
                                <input
                                  type="time"
                                  value={availabilityScheduleForm.startTime}
                                  onChange={(event) => setAvailabilityScheduleForm((form) => ({ ...form, startTime: event.target.value }))}
                                  required
                                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                                />
                              </label>
                              <label className="text-xs font-medium text-slate-600">
                                Hasta
                                <input
                                  type="time"
                                  value={availabilityScheduleForm.endTime}
                                  onChange={(event) => setAvailabilityScheduleForm((form) => ({ ...form, endTime: event.target.value }))}
                                  required
                                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                                />
                              </label>
                            </div>
                            <div className="text-xs text-slate-600">
                              <p className="font-medium">Horarios ya registrados para ese día:</p>
                              {availabilityExistingSchedulesLoading ? (
                                <p className="mt-1">Consultando...</p>
                              ) : availabilityExistingSchedulesError ? (
                                <p role="alert" className="mt-1 text-red-600">
                                  No se pudieron consultar: {availabilityExistingSchedulesError}
                                </p>
                              ) : availabilityExistingSchedules.length > 0 ? (
                                <ul className="mt-1 flex flex-wrap gap-2">
                                  {availabilityExistingSchedules.map((schedule) => (
                                    <li
                                      key={`${schedule.shift}-${schedule.start_time}-${schedule.end_time}`}
                                      className="rounded bg-white px-2 py-1"
                                    >
                                      {schedule.shift === 'day' ? 'Día' : 'Noche'} {schedule.start_time.slice(0, 5)}–{schedule.end_time.slice(0, 5)}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="mt-1">No tiene horarios ese día.</p>
                              )}
                            </div>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setAvailabilityScheduleDoctorId(null)}
                                disabled={availabilityScheduleSaving}
                                className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-white disabled:opacity-60"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => void saveDoctorSchedule(doctor)}
                                disabled={
                                  availabilityScheduleSaving ||
                                  availabilityExistingSchedulesLoading ||
                                  Boolean(availabilityExistingSchedulesError) ||
                                  availabilityScheduleForm.startTime >= availabilityScheduleForm.endTime
                                }
                                className="rounded-lg bg-teal-600 px-3 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {availabilityScheduleSaving ? 'Guardando...' : 'Agregar horario'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAvailabilityScheduleDoctorId(doctor.id)}
                            className="flex items-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-900"
                          >
                            <Plus className="h-4 w-4" />
                            Agregar horario semanal
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-3">
                        <span className="text-xs text-slate-500">
                          Cupos restantes: día {Math.max(doctor.day_limit - doctor.day_count, 0)} · noche {Math.max(doctor.night_limit - doctor.night_count, 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void saveDoctorAppointmentLimits(doctor)}
                          disabled={availabilitySavingDoctorId === doctor.id}
                          className="rounded-lg bg-purple-600 px-3 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {availabilitySavingDoctorId === doctor.id ? 'Guardando...' : 'Guardar cupos'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {view === 'appointments' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-100 p-3">
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={() => setShowFilters(!showFilters)} className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors text-sm font-medium">
                  <Filter className="w-4 h-4" />Filtros
                  {(statusFilter || dateFilter) && <span className="w-2 h-2 bg-purple-600 rounded-full" />}
                </button>
                {(statusFilter || dateFilter) && (
                  <button onClick={handleClearFilters} className="text-sm text-slate-500 hover:text-slate-700">
                    Limpiar filtros
                  </button>
                )}
                <div className="ml-auto text-sm text-slate-500">
                  {appointments.length} cita(s) encontrada(s)
                </div>
              </div>
              {showFilters && (
                <div className="mt-4 pt-4 border-t border-slate-100 grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Estado</label>
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                      <option value="">Todos</option>
                      <option value="scheduled">Programada</option>
                      <option value="completed">Completada</option>
                      <option value="cancelled">Cancelada</option>
                      <option value="no-show">No asistió</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Fecha</label>
                    <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl" />
                  </div>
                  <div className="flex items-end">
                    <button onClick={handleApplyFilters} className="w-full px-4 py-2.5 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-colors font-medium text-sm">
                      Aplicar Filtros
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                          <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Paciente</th>
                          <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Médico</th>
                          <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Especialidad</th>
                          <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Fecha</th>
                          <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Estado</th>
                          <th className="px-4 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {appointments.map((appointment) => {
                      const statusConfig = getStatusConfig(appointment.status);
                      return (
                        <tr key={appointment.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-4 py-3">
                            <div>
                              <p className="font-medium text-slate-900">
                                {appointment.patient && getPatientDisplayName(appointment.patient)}
                              </p>
                              <p className="text-sm text-slate-500">Cédula: {appointment.patient?.cedula}</p>
                              <p className="text-xs font-medium text-teal-700">
                                Expediente {appointment.medical_history?.history_code || 'pendiente'}
                              </p>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-slate-700">Dr. {appointment.doctor?.first_name} {appointment.doctor?.last_name}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-slate-700">{appointment.specialty?.name}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{formatDate(appointment.scheduled_at)}</p>
                            <p className="text-sm text-slate-500">{formatTime(appointment.scheduled_at)}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${statusConfig.bg} ${statusConfig.text}`}>
                              {statusConfig.icon}
                              {translateStatus(appointment.status)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <select
                                value={appointment.status}
                                onChange={(e) => handleStatusUpdate(appointment.id, e.target.value)}
                                className="px-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                              >
                                <option value="scheduled">Programada</option>
                                <option value="completed">Completada</option>
                                <option value="cancelled">Cancelada</option>
                                <option value="no-show">No asistió</option>
                              </select>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {appointments.length === 0 && (
                <div className="text-center py-8">
                  <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500">No se encontraron citas</p>
                </div>
              )}
            </div>
          </div>
        )}

        {view === 'requests' && (
          <section className="space-y-4">
            <header className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Solicitudes de citas</h2>
                <p className="text-sm text-slate-500">
                  Historial de solicitudes: pendientes, agendadas y rechazadas.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Filtrar solicitudes por estado"
                  value={requestStatusFilter}
                  onChange={(event) => setRequestStatusFilter(event.target.value as typeof requestStatusFilter)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600"
                >
                  <option value="all">Todos los estados</option>
                  <option value="pending">Pendientes</option>
                  <option value="approved">Agendadas</option>
                  <option value="rejected">Rechazadas</option>
                </select>
                <button
                  onClick={fetchAppointmentRequests}
                  disabled={requestsLoading}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Actualizar
                </button>
              </div>
            </header>

            {requestsError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                Error al cargar solicitudes: {requestsError}
              </div>
            )}

            {requestsLoading ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-100 bg-white p-8 text-sm text-slate-500">
                <LoadingSpinner size="sm" className="text-purple-600" />
                Cargando solicitudes...
              </div>
            ) : visibleAppointmentRequests.length > 0 ? (
              <div className="grid gap-3 lg:grid-cols-2">
                {visibleAppointmentRequests.map((request) => (
                  <article
                    key={request.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="font-semibold text-slate-900">
                          {getAppointmentRequestPatientName(request)}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Solicitud #{request.id} · Documento: {request.patient_document_type ? `${request.patient_document_type}-` : ''}{request.patient_cedula}
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        request.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : request.status === 'rejected'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-700'
                      }`}>
                        {request.status === 'approved'
                          ? 'Agendada'
                          : request.status === 'rejected'
                            ? 'Rechazada'
                            : 'Pendiente'}
                      </span>
                    </div>

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 py-3 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Especialidad</dt>
                        <dd className="font-medium text-slate-800">
                          {request.specialty?.name || `ID ${request.specialty_id}`}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Médico</dt>
                        <dd className="font-medium text-slate-800">
                          {request.doctor
                            ? `Dr. ${request.doctor.first_name} ${request.doctor.last_name}`
                            : 'Pendiente de asignación'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">
                          {request.status === 'approved' ? 'Fecha y hora agendadas' : 'Fecha y hora solicitadas'}
                        </dt>
                        <dd className="font-medium text-slate-800">
                          {new Date(`${request.requested_date}T12:00:00`).toLocaleDateString('es-VE')} · {request.requested_time.slice(0, 5)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Turno / historia clínica</dt>
                        <dd className="font-medium text-slate-800">
                          {request.shift === 'night' ? 'Noche' : 'Día'} · {request.has_medical_history ? 'Sí tiene' : 'No tiene'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Teléfono de contacto</dt>
                        <dd className="font-medium text-slate-800">
                          {request.patient_phone || 'No indicado'}{request.patient_phone_type ? ` · ${request.patient_phone_type}` : ''}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Teléfono de emergencia</dt>
                        <dd className="font-medium text-slate-800">
                          {request.emergency_contact_phone || 'No indicado'}
                          {request.emergency_contact_phone_type ? ` · ${request.emergency_contact_phone_type}` : ''}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Correo</dt>
                        <dd className="break-all font-medium text-slate-800">{request.patient_email || 'No indicado'}</dd>
                      </div>
                    </dl>

                    {request.status === 'rejected' && request.rejection_reason && (
                      <div className="mb-3 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-800">
                        <span className="font-medium">Motivo del rechazo:</span> {request.rejection_reason}
                      </div>
                    )}

                    {request.status === 'pending' && (
                    <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                      <button
                        onClick={() => {
                          setRejectionDialogRequest(request);
                          setRejectionReason('');
                        }}
                        disabled={requestActionId !== null}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Rechazar
                      </button>
                      <button
                        onClick={() => void openScheduleDialog(request)}
                        disabled={requestActionId !== null}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {requestActionId === request.id ? (
                          <LoadingSpinner size="sm" className="text-white" />
                        ) : (
                          <Calendar className="h-4 w-4" />
                        )}
                        Agendar cita
                      </button>
                    </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-100 bg-white p-8 text-center">
                <CheckCircle className="mx-auto mb-2 h-8 w-8 text-emerald-500" />
                <p className="font-medium text-slate-800">
                  {requestStatusFilter === 'all'
                    ? 'No hay solicitudes registradas'
                    : `No hay solicitudes ${requestStatusFilter === 'approved' ? 'agendadas' : requestStatusFilter === 'rejected' ? 'rechazadas' : 'pendientes'}`}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Las nuevas solicitudes y su historial aparecerán aquí.
                </p>
              </div>
            )}
          </section>
        )}

        {view === 'create' && (
          <div className="max-w-2xl mx-auto">
            <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50">
                <h3 className="text-base font-semibold text-slate-900">Registrar paciente y agendar cita</h3>
                <p className="text-sm text-slate-500">
                  Ingrese los datos del paciente como en una solicitud y confirme directamente la cita, sin crear una solicitud pendiente.
                </p>
              </div>
              <form onSubmit={handleCreateAppointment} className="p-4 space-y-4">
                <div className="flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
                  <UserPlus className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>Si la cédula ya pertenece a un paciente, se actualizarán sus datos; si es nuevo, se registrará junto con la cita.</p>
                </div>

                <div className="space-y-3 rounded-lg border border-slate-200 p-3">
                  <h4 className="text-sm font-semibold text-slate-800">Datos del paciente</h4>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-sm font-medium text-slate-700">
                      Primer nombre
                      <input
                        type="text"
                        value={patientForm.firstName}
                        onChange={(e) => setPatientForm({ ...patientForm, firstName: e.target.value })}
                        autoComplete="given-name"
                        required
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal"
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Segundo nombre
                      <input
                        type="text"
                        value={patientForm.secondName}
                        onChange={(e) => setPatientForm({ ...patientForm, secondName: e.target.value })}
                        required
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal"
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Primer apellido
                      <input
                        type="text"
                        value={patientForm.firstLastName}
                        onChange={(e) => setPatientForm({ ...patientForm, firstLastName: e.target.value })}
                        autoComplete="family-name"
                        required
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal"
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Segundo apellido
                      <input
                        type="text"
                        value={patientForm.secondLastName}
                        onChange={(e) => setPatientForm({ ...patientForm, secondLastName: e.target.value })}
                        required
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal"
                      />
                    </label>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-sm font-medium text-slate-700">
                      Documento de identidad
                      <span className="mt-1 flex">
                        <select
                          value={patientForm.documentType}
                          onChange={(e) => setPatientForm({ ...patientForm, documentType: e.target.value as 'V' | 'E' })}
                          aria-label="Tipo de documento"
                          className="rounded-l-lg border border-r-0 border-slate-200 bg-slate-100 px-3 py-2.5"
                        >
                          <option value="V">V</option>
                          <option value="E">E</option>
                        </select>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={patientForm.cedula}
                          onChange={(e) => setPatientForm({ ...patientForm, cedula: e.target.value })}
                          autoComplete="off"
                          placeholder="1234567890"
                          required
                          className="min-w-0 flex-1 rounded-r-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal"
                        />
                      </span>
                      <span className="mt-1 block text-xs font-normal text-slate-500">V: venezolano · E: extranjero</span>
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Correo electrónico
                      <input
                        type="email"
                        value={patientForm.email}
                        onChange={(e) => setPatientForm({ ...patientForm, email: e.target.value })}
                        autoComplete="email"
                        required
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal"
                      />
                    </label>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-sm font-medium text-slate-700">
                      Teléfono de contacto
                      <span className="mt-1 flex">
                        <input
                          type="tel"
                          value={patientForm.phone}
                          onChange={(e) => setPatientForm({ ...patientForm, phone: e.target.value })}
                          autoComplete="tel"
                          placeholder="0412-1234567"
                          maxLength={20}
                          required
                          className="min-w-0 flex-1 rounded-l-lg border border-r-0 border-slate-200 bg-slate-50 px-3 py-2.5 font-normal"
                        />
                        <select
                          value={patientForm.phoneType}
                          onChange={(e) => setPatientForm({ ...patientForm, phoneType: e.target.value as AdminPatientFormData['phoneType'] })}
                          aria-label="Tipo de línea del teléfono"
                          className="rounded-r-lg border border-slate-200 bg-slate-100 px-2 py-2.5"
                        >
                          <option value="0412">0412</option>
                          <option value="0424">0424</option>
                          <option value="local">Local</option>
                        </select>
                      </span>
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Teléfono de emergencia
                      <span className="mt-1 flex">
                        <input
                          type="tel"
                          value={patientForm.emergencyPhone}
                          onChange={(e) => setPatientForm({ ...patientForm, emergencyPhone: e.target.value })}
                          placeholder="0412-1234567"
                          maxLength={20}
                          required
                          className="min-w-0 flex-1 rounded-l-lg border border-r-0 border-slate-200 bg-slate-50 px-3 py-2.5 font-normal"
                        />
                        <select
                          value={patientForm.emergencyPhoneType}
                          onChange={(e) => setPatientForm({ ...patientForm, emergencyPhoneType: e.target.value as AdminPatientFormData['emergencyPhoneType'] })}
                          aria-label="Tipo de línea del teléfono de emergencia"
                          className="rounded-r-lg border border-slate-200 bg-slate-100 px-2 py-2.5"
                        >
                          <option value="0412">0412</option>
                          <option value="0424">0424</option>
                          <option value="local">Local</option>
                        </select>
                      </span>
                    </label>
                  </div>

                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={patientForm.hasMedicalHistory}
                      onChange={(e) => setPatientForm({ ...patientForm, hasMedicalHistory: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                    />
                    ¿Tiene historia clínica en el hospital?
                  </label>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Especialidad</label>
                  <select
                    value={selectedSpecialty}
                    onChange={(e) => {
                      setSelectedSpecialty(e.target.value);
                      setSelectedDoctor('');
                    }}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                  >
                    <option value="">Seleccione especialidad</option>
                    {specialties.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  {specialtiesLoading && <p className="mt-1 text-xs text-slate-500">Cargando especialidades...</p>}
                  {specialtiesError && <p role="alert" className="mt-1 text-xs text-red-600">{specialtiesError}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Médico</label>
                  <select
                    value={selectedDoctor}
                    onChange={(e) => setSelectedDoctor(e.target.value)}
                    disabled={!selectedSpecialty || doctorsLoading}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="">
                      {!selectedSpecialty
                        ? 'Primero seleccione especialidad'
                        : doctorsLoading
                          ? 'Cargando médicos...'
                          : 'Seleccione médico'}
                    </option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>Dr. {d.first_name} {d.last_name}</option>
                    ))}
                  </select>
                  {doctorsError && <p role="alert" className="mt-1 text-xs text-red-600">{doctorsError}</p>}
                  {selectedSpecialty && !doctorsLoading && !doctorsError && doctors.length === 0 && (
                    <p className="mt-1 text-xs text-amber-700">No hay médicos activos en esta especialidad.</p>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Fecha</label>
                    <input
                      type="date"
                      value={appointmentDate}
                      onChange={(e) => {
                        setAppointmentDate(e.target.value);
                        setAppointmentTime('');
                      }}
                      min={today}
                      required
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Hora</label>
                    <select
                      value={appointmentTime}
                      onChange={(e) => setAppointmentTime(e.target.value)}
                      required
                      disabled={!selectedDoctor || !appointmentDate || manualAppointmentTimesLoading || manualAppointmentTimes.length === 0}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <option value="">
                        {manualAppointmentTimesLoading
                          ? 'Consultando horarios...'
                          : !selectedDoctor || !appointmentDate
                            ? 'Seleccione médico y fecha'
                            : 'Seleccione horario disponible'}
                      </option>
                      {manualAppointmentTimes.map((time) => (
                        <option key={time} value={time}>
                          {new Date(`2000-01-01T${time}:00`).toLocaleTimeString('es-VE', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                            timeZone: 'UTC',
                          })}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {manualAppointmentTimesError && (
                  <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    No se pudo cargar la disponibilidad: {manualAppointmentTimesError}
                  </p>
                )}
                {!manualAppointmentTimesLoading &&
                  !manualAppointmentTimesError &&
                  selectedDoctor &&
                  appointmentDate &&
                  manualAppointmentTimes.length === 0 && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                      El turno puede no tener horario, estar completo o haber alcanzado su cupo. Ofrezca al paciente otra fecha o el otro turno.
                    </p>
                  )}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !selectedDoctor ||
                    !selectedSpecialty ||
                    !appointmentDate ||
                    !appointmentTime ||
                    !manualAppointmentTimes.includes(appointmentTime) ||
                    manualAppointmentTimesLoading ||
                    Boolean(manualAppointmentTimesError)
                  }
                  className="w-full py-3 bg-purple-600 text-white font-semibold rounded-lg hover:bg-purple-700 focus:outline-none focus:ring-4 focus:ring-purple-300 disabled:opacity-60 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <LoadingSpinner size="sm" className="text-white" />
                      <span>Creando...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-5 h-5" />
                      <span>Crear Cita</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        )}

        {view === 'users' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
              <div className="flex border-b border-slate-100">
                <button
                  onClick={() => setCreateMode('doctor')}
                  className={`flex-1 py-3 px-4 text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                    createMode === 'doctor'
                      ? 'bg-gradient-to-r from-teal-50 to-cyan-50 border-b-2 border-teal-600 text-teal-700'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Stethoscope className="w-4 h-4" />
                  Crear Médico
                </button>
                <button
                  onClick={() => setCreateMode('admin')}
                  className={`flex-1 py-3 px-4 text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                    createMode === 'admin'
                      ? 'bg-gradient-to-r from-purple-50 to-indigo-50 border-b-2 border-purple-600 text-purple-700'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Shield className="w-4 h-4" />
                  Crear Administrador
                </button>
              </div>

              {createMode === 'doctor' && (
                <form onSubmit={handleCreateDoctor} className="p-4 space-y-4">
                  <div className="p-3 bg-teal-50 border border-teal-200 rounded-lg mb-4">
                    <div className="flex items-start gap-3">
                      <Stethoscope className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-teal-800">Crear Nuevo Médico</p>
                        <p className="text-xs text-teal-600 mt-1">
                          Complete todos los campos para registrar un nuevo médico en el sistema.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Nombre <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          value={doctorForm.firstName}
                          onChange={(e) => setDoctorForm(prev => ({ ...prev, firstName: e.target.value }))}
                          placeholder="Juan"
                          required
                          className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Apellido <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={doctorForm.lastName}
                        onChange={(e) => setDoctorForm(prev => ({ ...prev, lastName: e.target.value }))}
                        placeholder="Pérez"
                        required
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Teléfono <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="tel"
                        value={doctorForm.phone}
                        onChange={(e) => setDoctorForm(prev => ({ ...prev, phone: e.target.value }))}
                        placeholder="0991234567"
                        required
                        className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Número de Licencia <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={doctorForm.licenseNumber}
                        onChange={(e) => setDoctorForm(prev => ({ ...prev, licenseNumber: e.target.value }))}
                        placeholder="MED-12345"
                        required
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Especialidad <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={doctorForm.specialtyId}
                          onChange={(e) => setDoctorForm(prev => ({ ...prev, specialtyId: e.target.value }))}
                          required
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                        >
                          <option value="">Seleccione especialidad</option>
                          {specialties.map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Departamento
                    </label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <select
                        value={doctorForm.departmentId}
                        onChange={(e) => setDoctorForm(prev => ({ ...prev, departmentId: e.target.value }))}
                        className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                      >
                        <option value="">Sin departamento</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Email <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="email"
                          value={doctorForm.email}
                          onChange={(e) => setDoctorForm(prev => ({ ...prev, email: e.target.value }))}
                          placeholder="medico@hospital.com"
                          required
                          className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Contraseña <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="password"
                          value={doctorForm.password}
                          onChange={(e) => setDoctorForm(prev => ({ ...prev, password: e.target.value }))}
                          placeholder="••••••••"
                          required
                          minLength={6}
                          className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Confirmar Contraseña <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="password"
                      value={doctorForm.confirmPassword}
                      onChange={(e) => setDoctorForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                      placeholder="••••••••"
                      required
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-teal-600 text-white font-semibold rounded-lg hover:bg-teal-700 focus:outline-none focus:ring-4 focus:ring-teal-300 disabled:opacity-60 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                  >
                    {submitting ? (
                      <>
                        <LoadingSpinner size="sm" className="text-white" />
                        <span>Creando...</span>
                      </>
                    ) : (
                      <>
                        <Stethoscope className="w-5 h-5" />
                        <span>Crear Médico</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {createMode === 'admin' && (
                <form onSubmit={handleCreateAdmin} className="p-4 space-y-4">
                  <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg mb-4">
                    <div className="flex items-start gap-3">
                      <Shield className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-purple-800">Crear Nuevo Administrador</p>
                        <p className="text-xs text-purple-600 mt-1">
                          Los administradores tienen acceso completo al sistema. Cree cuentas solo para personal autorizado.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Nombre <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          value={adminForm.firstName}
                          onChange={(e) => setAdminForm(prev => ({ ...prev, firstName: e.target.value }))}
                          placeholder="Juan"
                          required
                          className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Apellido <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={adminForm.lastName}
                        onChange={(e) => setAdminForm(prev => ({ ...prev, lastName: e.target.value }))}
                        placeholder="Pérez"
                        required
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="email"
                        value={adminForm.email}
                        onChange={(e) => setAdminForm(prev => ({ ...prev, email: e.target.value }))}
                        placeholder="admin@hospital.com"
                        required
                        className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Contraseña <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="password"
                          value={adminForm.password}
                          onChange={(e) => setAdminForm(prev => ({ ...prev, password: e.target.value }))}
                          placeholder="••••••••"
                          required
                          minLength={6}
                          className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Confirmar Contraseña <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="password"
                        value={adminForm.confirmPassword}
                        onChange={(e) => setAdminForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                        placeholder="••••••••"
                        required
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-purple-600 text-white font-semibold rounded-lg hover:bg-purple-700 focus:outline-none focus:ring-4 focus:ring-purple-300 disabled:opacity-60 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                  >
                    {submitting ? (
                      <>
                        <LoadingSpinner size="sm" className="text-white" />
                        <span>Creando...</span>
                      </>
                    ) : (
                      <>
                        <Shield className="w-5 h-5" />
                        <span>Crear Administrador</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            <div className="bg-amber-50 border border-amber-200/60 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-amber-100 rounded-lg flex-shrink-0">
                  <AlertCircle className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-amber-900 mb-1">Información Importante</h3>
                  <ul className="text-sm text-amber-800 space-y-1">
                    <li>• Los médicos creados podrán acceder inmediatamente al portal de médicos.</li>
                    <li>• Los administradores tienen acceso completo al sistema de gestión.</li>
                    <li>• Asegúrese de proporcionar una contraseña segura (mínimo 6 caracteres).</li>
                    <li>• Los usuarios deberán cambiar su contraseña en su primer inicio de sesión.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {scheduleDialogRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-request-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <header className="border-b border-slate-100 p-4">
              <h2 id="schedule-request-title" className="text-lg font-semibold text-slate-900">
                Agendar cita
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Asigne un médico y confirme o cambie la fecha y hora preferidas.
              </p>
            </header>

            <form onSubmit={handleScheduleAppointmentRequest} className="space-y-4 p-4">
              <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                <p className="font-medium">
                  {getAppointmentRequestPatientName(scheduleDialogRequest)}
                </p>
                <p className="mt-1">
                  Preferencia: {new Date(`${scheduleDialogRequest.requested_date}T12:00:00`).toLocaleDateString('es-VE')}
                  {' · '}{scheduleDialogRequest.requested_time.slice(0, 5)}
                  {' · '}{scheduleDialogRequest.shift === 'night' ? 'Noche' : 'Día'}
                </p>
              </div>

              <label className="block text-sm font-medium text-slate-700">
                Médico asignado
                <select
                  required
                  value={selectedRequestDoctorId}
                  onChange={(event) => setSelectedRequestDoctorId(event.target.value)}
                  disabled={requestDoctorsLoading || requestDoctors.length === 0}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                >
                  {requestDoctorsLoading ? (
                    <option value="">Cargando médicos...</option>
                  ) : requestDoctors.length === 0 ? (
                    <option value="">No hay médicos activos</option>
                  ) : (
                    requestDoctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>
                        Dr. {doctor.first_name} {doctor.last_name}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-medium text-slate-700">
                  Fecha
                  <input
                    type="date"
                    required
                    value={scheduleDate}
                    onChange={(event) => setScheduleDate(event.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Hora
                  <input
                    type="time"
                    required
                    value={scheduleTime}
                    onChange={(event) => setScheduleTime(event.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </label>
              </div>

              <div aria-live="polite" className={`rounded-lg p-3 text-sm ${
                requestDoctorsLoading || requestSchedulesLoading
                  ? 'bg-slate-50 text-slate-600'
                  : isRequestScheduleAvailable
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-800'
              }`}>
                {requestDoctorsLoading || requestSchedulesLoading
                  ? 'Consultando disponibilidad del médico...'
                  : isRequestScheduleAvailable
                    ? 'El médico tiene horario disponible para esta fecha y hora.'
                    : 'No hay horario del médico para esa fecha y hora. Elija otro horario dentro de su turno.'}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setScheduleDialogRequest(null)}
                  disabled={requestActionId !== null}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    requestActionId !== null ||
                    requestDoctorsLoading ||
                    requestSchedulesLoading ||
                    !isRequestScheduleAvailable
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {requestActionId === scheduleDialogRequest.id
                    ? <LoadingSpinner size="sm" className="text-white" />
                    : <Calendar className="h-4 w-4" />}
                  Confirmar cita
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {rejectionDialogRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-request-title"
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl"
          >
            <header className="border-b border-slate-100 p-4">
              <h2 id="reject-request-title" className="text-lg font-semibold text-slate-900">
                Rechazar solicitud
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                El motivo se mostrará al paciente en «Mis solicitudes».
              </p>
            </header>
            <form onSubmit={handleRejectAppointmentRequest} className="space-y-4 p-4">
              <label htmlFor="request-rejection-reason" className="block text-sm font-medium text-slate-700">
                Motivo del rechazo
                <textarea
                  id="request-rejection-reason"
                  required
                  maxLength={1000}
                  rows={4}
                  value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                  placeholder="Indique por qué no se puede agendar esta solicitud."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setRejectionDialogRequest(null)}
                  disabled={rejectingRequest}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={rejectingRequest || !rejectionReason.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {rejectingRequest
                    ? <LoadingSpinner size="sm" className="text-white" />
                    : <XCircle className="h-4 w-4" />}
                  Confirmar rechazo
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

export default AdminDashboard;
