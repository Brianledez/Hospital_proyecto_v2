import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

interface DoctorAppointment {
  id: number;
  scheduled_at: string;
  status: string;
  has_medical_history: boolean;
  consultation_notes: string | null;
  consultation_outcome: 'in_review' | 'prescription' | 'follow_up' | null;
  prescription_details: string | null;
  follow_up_plan: string | null;
  blood_pressure: string | null;
  heart_rate: number | null;
  temperature: number | null;
  weight: number | null;
  oxygen_saturation: number | null;
  patient: {
    first_name: string;
    second_name: string | null;
    last_name: string;
    second_last_name: string | null;
  };
  medical_history: {
    history_code: string;
  } | null;
  specialty: {
    name: string;
  };
}

export function useDoctorData(doctorId: number | null) {
  const [appointments, setAppointments] = useState<DoctorAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAppointments = useCallback(async () => {
    if (!doctorId) return;

    try {
      const { data, error: fetchError } = await supabase
        .from('appointments')
        .select(`
          id,
          scheduled_at,
          status,
          has_medical_history,
          consultation_notes,
          consultation_outcome,
          prescription_details,
          follow_up_plan,
          blood_pressure,
          heart_rate,
          temperature,
          weight,
          oxygen_saturation,
          medical_history:patient_medical_histories (history_code),
          patient:patients (first_name, second_name, last_name, second_last_name),
          specialty:specialties (name)
        `)
        .eq('doctor_id', doctorId)
        .order('scheduled_at', { ascending: true });

      if (fetchError) throw fetchError;

      const typedAppointments = (data || []).map((apt: Record<string, unknown>) => ({
        id: apt.id as number,
        scheduled_at: apt.scheduled_at as string,
        status: apt.status as string,
        has_medical_history: apt.has_medical_history as boolean,
        consultation_notes: apt.consultation_notes as string | null,
        consultation_outcome: apt.consultation_outcome as DoctorAppointment['consultation_outcome'],
        prescription_details: apt.prescription_details as string | null,
        follow_up_plan: apt.follow_up_plan as string | null,
        blood_pressure: apt.blood_pressure as string | null,
        heart_rate: apt.heart_rate as number | null,
        temperature: apt.temperature as number | null,
        weight: apt.weight as number | null,
        oxygen_saturation: apt.oxygen_saturation as number | null,
        patient: apt.patient as {
          first_name: string;
          second_name: string | null;
          last_name: string;
          second_last_name: string | null;
        },
        medical_history: apt.medical_history as { history_code: string } | null,
        specialty: apt.specialty as { name: string },
      }));

      setAppointments(typedAppointments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar citas');
    }
  }, [doctorId]);

  const completeAppointment = useCallback(async (data: {
    appointmentId: number;
    consultationNotes: string;
    bloodPressure: string | null;
    heartRate: number | null;
    temperature: number | null;
    weight: number | null;
    oxygenSaturation: number | null;
    consultationOutcome: 'in_review' | 'prescription' | 'follow_up';
    prescriptionDetails: string | null;
    followUpPlan: string | null;
  }): Promise<{ success: boolean; error?: string }> => {
    const { error: completionError } = await supabase.rpc('complete_doctor_appointment', {
      p_appointment_id: data.appointmentId,
      p_consultation_notes: data.consultationNotes,
      p_consultation_outcome: data.consultationOutcome,
      p_blood_pressure: data.bloodPressure,
      p_heart_rate: data.heartRate,
      p_temperature: data.temperature,
      p_weight: data.weight,
      p_oxygen_saturation: data.oxygenSaturation,
      p_prescription_details: data.prescriptionDetails,
      p_follow_up_plan: data.followUpPlan,
    });

    if (completionError) {
      return { success: false, error: completionError.message };
    }

    await fetchAppointments();
    return { success: true };
  }, [fetchAppointments]);

  useEffect(() => {
    if (!doctorId) {
      setLoading(false);
      return;
    }

    const init = async () => {
      setLoading(true);
      await fetchAppointments();
      setLoading(false);
    };
    init();
  }, [doctorId, fetchAppointments]);

  return {
    appointments,
    loading,
    error,
    fetchAppointments,
    completeAppointment,
  };
}
