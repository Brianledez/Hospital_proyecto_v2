import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Specialty, Doctor } from '../types/database';

export function useSpecialties(enabled: boolean = true) {
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    let mounted = true;

    async function fetchSpecialties() {
      try {
        setLoading(true);
        
        const { data: sessionData } = await supabase.auth.getSession();
        console.log('Session for specialties fetch:', sessionData.session ? 'exists' : 'null');
        
        const { data, error: supabaseError } = await supabase
          .from('specialties')
          .select('*')
          .eq('status', 'active')
          .order('name');

        if (supabaseError) {
          console.error('Supabase error fetching specialties:', supabaseError);
          throw supabaseError;
        }
        
        if (mounted) {
          console.log('Specialties fetched successfully:', data?.length || 0, 'items');
          setSpecialties(data || []);
        }
      } catch (err) {
        console.error('Error fetching specialties:', err);
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Failed to load specialties');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    fetchSpecialties();

    return () => {
      mounted = false;
    };
  }, [enabled]);

  return { specialties, loading, error };
}

export function useDoctors(specialtyId: number | null, enabled: boolean = true) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!specialtyId || !enabled) {
      setDoctors([]);
      setLoading(false);
      return;
    }

    let mounted = true;

    async function fetchDoctors() {
      setLoading(true);
      try {
        const { data, error: supabaseError } = await supabase
          .from('doctors')
          .select('*')
          .eq('specialty_id', specialtyId)
          .eq('status', 'active')
          .order('first_name');

        if (supabaseError) throw supabaseError;
        
        if (mounted) {
          setDoctors(data || []);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Failed to load doctors');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    fetchDoctors();

    return () => {
      mounted = false;
    };
  }, [specialtyId, enabled]);

  return { doctors, loading, error };
}
