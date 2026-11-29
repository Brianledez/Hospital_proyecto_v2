import { useState } from 'react';
import { supabase } from '../lib/supabase';

interface AppointmentData {
  specialtyId: number;
  doctorId: number;
  scheduledAt: string;
  patientId: number;
}

interface AppointmentResult {
  success: boolean;
  error?: string;
  appointmentId?: number;
}

export function useAppointment() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createAppointment = async (data: AppointmentData): Promise<AppointmentResult> => {
    setLoading(true);
    setError(null);

    try {
      const { error: appointmentError } = await supabase
        .from('appointments')
        .insert({
          patient_id: data.patientId,
          doctor_id: data.doctorId,
          specialty_id: data.specialtyId,
          scheduled_at: data.scheduledAt,
          status: 'scheduled',
        });

      if (appointmentError) throw appointmentError;

      return { success: true };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create appointment';
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setLoading(false);
    }
  };

  return { createAppointment, loading, error };
}
