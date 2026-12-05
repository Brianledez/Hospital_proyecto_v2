import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

interface AdminStats {
  totalPatients: number;
  totalAppointments: number;
  todayAppointments: number;
  appointmentsBySpecialty: { specialty: string; count: number }[];
  appointmentsByStatus: { status: string; count: number }[];
}

interface AdminAppointment {
  id: number;
  scheduled_at: string;
  status: string;
  patient: {
    first_name: string;
    second_name: string | null;
    last_name: string;
    second_last_name: string | null;
    cedula: string;
  };
  medical_history: { history_code: string } | null;
  doctor: { first_name: string; last_name: string };
  specialty: { name: string };
}

interface PatientRegistrationDetails {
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

export function useAdminData() {
  const [stats, setStats] = useState<AdminStats>({
    totalPatients: 0,
    totalAppointments: 0,
    todayAppointments: 0,
    appointmentsBySpecialty: [],
    appointmentsByStatus: [],
  });
  const [appointments, setAppointments] = useState<AdminAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

      const [patientsResult, appointmentsResult, todayResult, specialtyResult] = await Promise.all([
        supabase.from('patients').select('id', { count: 'exact', head: true }),
        supabase.from('appointments').select('id', { count: 'exact', head: true }),
        supabase.from('appointments').select('id', { count: 'exact', head: true }).gte('scheduled_at', `${today}T00:00:00`).lt('scheduled_at', `${tomorrow}T00:00:00`),
        supabase.from('appointments').select('status, specialty_id, specialties(name)'),
      ]);

      const specialtyCounts: Record<string, number> = {};
      const statusCounts: Record<string, number> = {
        completed: 0,
        scheduled: 0,
        cancelled: 0,
        'no-show': 0,
      };
      (specialtyResult.data || []).forEach((apt: Record<string, unknown>) => {
        const specialty = apt.specialties as { name: string } | null;
        const name = specialty?.name || 'Sin especialidad';
        specialtyCounts[name] = (specialtyCounts[name] || 0) + 1;
        const status = apt.status as string;
        statusCounts[status] = (statusCounts[status] || 0) + 1;
      });

      const appointmentsBySpecialty = Object.entries(specialtyCounts)
        .map(([specialty, count]) => ({ specialty, count }))
        .sort((a, b) => b.count - a.count);
      const appointmentsByStatus = Object.entries(statusCounts)
        .map(([status, count]) => ({ status, count }));

      setStats({
        totalPatients: patientsResult.count || 0,
        totalAppointments: appointmentsResult.count || 0,
        todayAppointments: todayResult.count || 0,
        appointmentsBySpecialty,
        appointmentsByStatus,
      });
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  }, []);

  const fetchAppointments = useCallback(async (filters?: { status?: string; date?: string }) => {
    try {
      let query = supabase
        .from('appointments')
        .select(`
          id,
          scheduled_at,
          status,
          medical_history:patient_medical_histories (history_code),
          patient:patients (first_name, second_name, last_name, second_last_name, cedula),
          doctor:doctors (first_name, last_name),
          specialty:specialties (name)
        `)
        .order('scheduled_at', { ascending: false });

      if (filters?.status) {
        query = query.eq('status', filters.status);
      }
      if (filters?.date) {
        const nextDay = new Date(filters.date);
        nextDay.setDate(nextDay.getDate() + 1);
        query = query.gte('scheduled_at', `${filters.date}T00:00:00`).lt('scheduled_at', `${nextDay.toISOString().split('T')[0]}T00:00:00`);
      }

      const { data, error: fetchError } = await query.limit(100);

      if (fetchError) throw fetchError;

      const typedAppointments = (data || []).map((apt: Record<string, unknown>) => ({
        id: apt.id as number,
        scheduled_at: apt.scheduled_at as string,
        status: apt.status as string,
        patient: apt.patient as {
          first_name: string;
          second_name: string | null;
          last_name: string;
          second_last_name: string | null;
          cedula: string;
        },
        medical_history: apt.medical_history as { history_code: string } | null,
        doctor: apt.doctor as { first_name: string; last_name: string },
        specialty: apt.specialty as { name: string },
      }));

      setAppointments(typedAppointments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar citas');
    }
  }, []);

  const createManualAppointment = useCallback(async (data: {
    patient: PatientRegistrationDetails;
    doctorId: number;
    specialtyId: number;
    scheduledAt: string;
  }): Promise<{ success: boolean; error?: string }> => {
    try {
      const { error: insertError } = await supabase.rpc('create_admin_appointment', {
        p_patient_first_name: data.patient.firstName,
        p_patient_second_name: data.patient.secondName,
        p_patient_last_name: data.patient.firstLastName,
        p_patient_second_last_name: data.patient.secondLastName,
        p_patient_document_type: data.patient.documentType,
        p_patient_cedula: data.patient.cedula,
        p_patient_phone: data.patient.phone,
        p_patient_phone_type: data.patient.phoneType,
        p_emergency_contact_phone: data.patient.emergencyPhone,
        p_emergency_contact_phone_type: data.patient.emergencyPhoneType,
        p_patient_email: data.patient.email,
        p_has_medical_history: data.patient.hasMedicalHistory,
        p_doctor_id: data.doctorId,
        p_specialty_id: data.specialtyId,
        p_scheduled_at: data.scheduledAt,
      });

      if (insertError) throw insertError;

      await fetchStats();
      await fetchAppointments();

      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Error al crear cita' };
    }
  }, [fetchStats, fetchAppointments]);

  const updateAppointmentStatus = useCallback(async (
    appointmentId: number,
    newStatus: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const { error: updateError } = await supabase
        .from('appointments')
        .update({ status: newStatus })
        .eq('id', appointmentId);

      if (updateError) throw updateError;

      setAppointments((prev) =>
        prev.map((apt) =>
          apt.id === appointmentId ? { ...apt, status: newStatus } : apt
        )
      );
      await fetchStats();

      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Error al actualizar' };
    }
  }, [fetchStats]);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchStats(), fetchAppointments()]);
      setLoading(false);
    };
    init();
  }, [fetchStats, fetchAppointments]);

  return {
    stats,
    appointments,
    loading,
    error,
    fetchAppointments,
    createManualAppointment,
    updateAppointmentStatus,
  };
}
