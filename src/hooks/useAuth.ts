import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { User, Session } from '@supabase/supabase-js';

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  patientId: number | null;
  doctorId: number | null;
  isAdmin: boolean;
  isDoctor: boolean;
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    user: null,
    session: null,
    loading: true,
    patientId: null,
    doctorId: null,
    isAdmin: false,
    isDoctor: false,
  });

  const checkUserRole = useCallback(async (userId: string): Promise<{ isAdmin: boolean; isDoctor: boolean }> => {
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);

      if (error) {
        console.error('Error checking user role:', error);
        return { isAdmin: false, isDoctor: false };
      }
      
      const roles = data?.map(r => r.role) || [];
      return {
        isAdmin: roles.includes('admin'),
        isDoctor: roles.includes('doctor'),
      };
    } catch {
      return { isAdmin: false, isDoctor: false };
    }
  }, []);

  const fetchPatientId = useCallback(async (userId: string): Promise<number | null> => {
    try {
      const { data, error } = await supabase
        .from('patients')
        .select('id')
        .eq('user_id', userId)
        .limit(1);

      if (error) throw error;
      return data && data.length > 0 ? data[0].id : null;
    } catch {
      return null;
    }
  }, []);

  const fetchDoctorId = useCallback(async (userId: string): Promise<number | null> => {
    try {
      const { data, error } = await supabase
        .from('doctors')
        .select('id')
        .eq('user_id', userId)
        .limit(1);

      if (error) throw error;
      return data && data.length > 0 ? data[0].id : null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!mounted) return;
        
        let patientId: number | null = null;
        let doctorId: number | null = null;
        let isAdmin = false;
        let isDoctor = false;
        
        if (session?.user) {
          const [patientData, doctorData, roleData] = await Promise.all([
            fetchPatientId(session.user.id),
            fetchDoctorId(session.user.id),
            checkUserRole(session.user.id),
          ]);
          
          if (!mounted) return;
          
          patientId = patientData;
          doctorId = doctorData;
          isAdmin = roleData.isAdmin;
          isDoctor = roleData.isDoctor;
        }

        setState({
          user: session?.user ?? null,
          session,
          loading: false,
          patientId,
          doctorId,
          isAdmin,
          isDoctor,
        });
      } catch {
        if (mounted) {
          setState({
            user: null,
            session: null,
            loading: false,
            patientId: null,
            doctorId: null,
            isAdmin: false,
            isDoctor: false,
          });
        }
      }
    };

    initializeAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;
      
      let patientId: number | null = null;
      let doctorId: number | null = null;
      let isAdmin = false;
      let isDoctor = false;
      
      if (session?.user) {
        const [patientData, doctorData, roleData] = await Promise.all([
          fetchPatientId(session.user.id),
          fetchDoctorId(session.user.id),
          checkUserRole(session.user.id),
        ]);
        
        if (!mounted) return;
        
        patientId = patientData;
        doctorId = doctorData;
        isAdmin = roleData.isAdmin;
        isDoctor = roleData.isDoctor;
      }
      
      setState({
        user: session?.user ?? null,
        session,
        loading: false,
        patientId,
        doctorId,
        isAdmin,
        isDoctor,
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchPatientId, fetchDoctorId, checkUserRole]);

  const signUp = useCallback(async (
    email: string,
    password: string,
    userData: { first_name: string; last_name: string; cedula: string; phone: string }
  ) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name: userData.first_name,
            last_name: userData.last_name,
            cedula: userData.cedula,
            phone: userData.phone,
          },
        },
      });

      if (error) throw error;

      return { success: true, user: data.user, error: null };
    } catch (error) {
      return { 
        success: false, 
        user: null, 
        error: error instanceof Error ? error.message : 'Error al registrarse' 
      };
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      return { success: true, session: data.session, error: null };
    } catch (error) {
      return { 
        success: false, 
        session: null, 
        error: error instanceof Error ? error.message : 'Error al iniciar sesión' 
      };
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      return { success: true, error: null };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Error al cerrar sesión' 
      };
    }
  }, []);

  return {
    ...state,
    signUp,
    signIn,
    signOut,
  };
}
