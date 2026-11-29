// import React, { useState, useCallback, useEffect } from 'react';
// import { Calendar, Clock, User, Stethoscope, Heart, ClipboardList, Menu, X, Sparkles, LogOut, CheckCircle, Shield, Activity } from 'lucide-react';
// import { useSpecialties, useDoctors } from './hooks/useSupabaseData';
// import { useAppointment } from './hooks/useAppointment';
// import { useAuth } from './hooks/useAuth';
// import Select from './components/Select';
// import Input from './components/Input';
// import LoadingSpinner from './components/LoadingSpinner';
// import Toast from './components/Toast';
// import AppointmentCard from './components/AppointmentCard';
// import LandingPage from './components/LandingPage';
// import AuthPage from './components/AuthPage';
// import AdminDashboard from './components/AdminDashboard';
// import DoctorDashboard from './components/DoctorDashboard';

// type View = 'booking' | 'appointments';
// type UserRole = 'patient' | 'doctor' | 'admin';
// type AppView = 'landing' | 'auth' | 'app';

// function App() {
//   const { user, loading: authLoading, patientId, doctorId, isAdmin, isDoctor, signIn, signOut } = useAuth();
//   const [appView, setAppView] = useState<AppView>('landing');
//   const [selectedRole, setSelectedRole] = useState<UserRole>('patient');
//   const [view, setView] = useState<View>('booking');
//   const [showAdmin, setShowAdmin] = useState(false);
//   const [showDoctor, setShowDoctor] = useState(false);
//   const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
//   const [specialtyId, setSpecialtyId] = useState<string>('');
//   const [doctorIdSelect, setDoctorIdSelect] = useState<string>('');
//   const [scheduledDate, setScheduledDate] = useState<string>('');
//   const [scheduledTime, setScheduledTime] = useState<string>('');

//   const [errors, setErrors] = useState<Record<string, string>>({});
//   const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

//   // Role-based redirect effect
//   useEffect(() => {
//     if (user && !authLoading) {
//       setAppView('app');
      
//       // Auto-redirect based on role
//       if (isAdmin) {
//         setShowAdmin(true);
//         setShowDoctor(false);
//       } else if (isDoctor) {
//         setShowDoctor(true);
//         setShowAdmin(false);
//       } else {
//         setShowAdmin(false);
//         setShowDoctor(false);
//       }
//     }
//   }, [user, authLoading, isAdmin, isDoctor, doctorId]);

//   const isAuthenticated = !!user && !authLoading;
//   const { specialties, loading: loadingSpecialties } = useSpecialties(isAuthenticated);
//   const { doctors, loading: loadingDoctors } = useDoctors(specialtyId ? Number(specialtyId) : null, isAuthenticated);
//   const { createAppointment, loading: submitting } = useAppointment();

//   const handleSelectRole = (role: UserRole) => {
//     setSelectedRole(role);
//     setAppView('auth');
//   };

//   const handleSpecialtyChange = (value: string) => {
//     setSpecialtyId(value);
//     setDoctorIdSelect('');
//     setErrors((prev) => ({ ...prev, specialty: '', doctor: '' }));
//   };

//   const handleDoctorChange = (value: string) => {
//     setDoctorIdSelect(value);
//     setErrors((prev) => ({ ...prev, doctor: '' }));
//   };

//   const validateForm = useCallback(() => {
//     const newErrors: Record<string, string> = {};

//     if (!specialtyId) newErrors.specialty = 'Seleccione una especialidad';
//     if (!doctorIdSelect) newErrors.doctor = 'Seleccione un médico';
//     if (!scheduledDate) newErrors.scheduledDate = 'Seleccione una fecha';
//     if (!scheduledTime) newErrors.scheduledTime = 'Seleccione una hora';

//     if (!patientId) {
//       setToast({
//         message: 'No se encontró su perfil de paciente. Por favor, complete su registro.',
//         type: 'error',
//       });
//       return false;
//     }

//     setErrors(newErrors);
//     return Object.keys(newErrors).length === 0;
//   }, [specialtyId, doctorIdSelect, scheduledDate, scheduledTime, patientId]);

//   const handleSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();

//     if (!validateForm()) return;

//     if (!patientId) {
//       setToast({
//         message: 'Error: No se encontró su perfil de paciente.',
//         type: 'error',
//       });
//       return;
//     }

//     const scheduledAt = new Date(`${scheduledDate}T${scheduledTime}`).toISOString();

//     const result = await createAppointment({
//       specialtyId: Number(specialtyId),
//       doctorId: Number(doctorIdSelect),
//       scheduledAt,
//       patientId: patientId,
//     });

//     if (result.success) {
//       setToast({
//         message: '¡Cita agendada exitosamente! Nos pondremos en contacto para confirmar.',
//         type: 'success',
//       });
//       setSpecialtyId('');
//       setDoctorIdSelect('');
//       setScheduledDate('');
//       setScheduledTime('');
//       setView('appointments');
//     } else {
//       setToast({
//         message: result.error || 'Error al agendar la cita. Por favor intente nuevamente.',
//         type: 'error',
//       });
//     }
//   };

//   const handleLogout = async () => {
//     const result = await signOut();
//     if (result.success) {
//       setAppView('landing');
//       setShowAdmin(false);
//       setShowDoctor(false);
//       setView('booking');
//     } else {
//       setToast({
//         message: result.error || 'Error al cerrar sesión',
//         type: 'error',
//       });
//     }
//   };

//   const handleLogin = async (email: string, password: string) => {
//     const result = await signIn(email, password);
//     return result;
//   };

//   const today = new Date().toISOString().split('T')[0];

//   const timeSlots = [];
//   for (let hour = 8; hour <= 18; hour++) {
//     timeSlots.push({
//       value: `${hour.toString().padStart(2, '0')}:00`,
//       label: `${hour > 12 ? hour - 12 : hour}:00 ${hour >= 12 ? 'PM' : 'AM'}`,
//     });
//     if (hour < 18) {
//       timeSlots.push({
//         value: `${hour.toString().padStart(2, '0')}:30`,
//         label: `${hour > 12 ? hour - 12 : hour}:30 ${hour >= 12 ? 'PM' : 'AM'}`,
//       });
//     }
//   }

//   // Loading state
//   if (authLoading && appView !== 'landing') {
//     return (
//       <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 flex items-center justify-center">
//         <div className="text-center">
//           <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
//             <LoadingSpinner size="lg" className="text-blue-600" />
//           </div>
//           <p className="text-slate-500 font-medium">Cargando...</p>
//         </div>
//       </div>
//     );
//   }

//   // Landing Page
//   if (appView === 'landing') {
//     return <LandingPage onSelectRole={handleSelectRole} />;
//   }

//   // Auth Page
//   if (appView === 'auth' && !user) {
//     return (
//       <AuthPage
//         selectedRole={selectedRole}
//         onLogin={handleLogin}
//         loading={authLoading}
//         onBack={() => setAppView('landing')}
//       />
//     );
//   }

//   // Admin Dashboard - Full screen for admins
//   if (showAdmin && isAdmin) {
//     return <AdminDashboard onLogout={handleLogout} />;
//   }

//   // Doctor Dashboard - Full screen for doctors
//   if (showDoctor && isDoctor) {
//     return (
//       <DoctorDashboard
//         doctorId={doctorId}
//         doctorName={user?.user_metadata?.first_name || 'Médico'}
//         onLogout={handleLogout}
//       />
//     );
//   }

//   // Patient View (or fallback for users without specific role)
//   return (
//     <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30">
//       {/* Navigation */}
//       <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-slate-200/60 shadow-sm">
//         <div className="max-w-6xl mx-auto px-4 sm:px-6">
//           <div className="flex items-center justify-between h-16">
//             {/* Logo */}
//             <div className="flex items-center gap-3">
//               <div className="relative">
//                 <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl blur-sm opacity-50"></div>
//                 <div className="relative p-2 bg-gradient-to-br from-blue-600 to-cyan-600 rounded-xl">
//                   <Heart className="w-5 h-5 text-white" />
//                 </div>
//               </div>
//               <div>
//                 <h1 className="text-lg font-bold text-slate-900 tracking-tight">MediCitas</h1>
//                 <p className="text-xs text-slate-500 hidden sm:block">Hospital José María Vargas</p>
//               </div>
//             </div>

//             {/* Desktop Navigation - Role-based */}
//             <div className="hidden md:flex items-center gap-2">
//               {/* Patient Navigation */}
//               {patientId && !isAdmin && !isDoctor && (
//                 <>
//                   <button
//                     onClick={() => setView('booking')}
//                     className={`px-5 py-2.5 rounded-xl font-medium transition-all duration-300 flex items-center gap-2 text-sm ${
//                       view === 'booking'
//                         ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg shadow-blue-500/25'
//                         : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
//                     }`}
//                   >
//                     <Calendar className="w-4 h-4" />
//                     Agendar Cita
//                   </button>
//                   <button
//                     onClick={() => setView('appointments')}
//                     className={`px-5 py-2.5 rounded-xl font-medium transition-all duration-300 flex items-center gap-2 text-sm ${
//                       view === 'appointments'
//                         ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg shadow-blue-500/25'
//                         : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
//                     }`}
//                   >
//                     <ClipboardList className="w-4 h-4" />
//                     Mis Citas
//                   </button>
//                 </>
//               )}

//               {/* Doctor Navigation */}
//               {isDoctor && (
//                 <button
//                   onClick={() => setShowDoctor(true)}
//                   className="px-5 py-2.5 rounded-xl font-medium transition-all duration-300 flex items-center gap-2 text-sm bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-lg shadow-teal-500/25 hover:shadow-xl hover:shadow-teal-500/40"
//                 >
//                   <Activity className="w-4 h-4" />
//                   Mi Disponibilidad
//                 </button>
//               )}

//               {/* Admin Navigation */}
//               {isAdmin && (
//                 <button
//                   onClick={() => setShowAdmin(true)}
//                   className="px-5 py-2.5 rounded-xl font-medium transition-all duration-300 flex items-center gap-2 text-sm bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/40"
//                 >
//                   <Shield className="w-4 h-4" />
//                   Panel de Admin
//                 </button>
//               )}

//               {/* User Info & Logout */}
//               <div className="ml-4 pl-4 border-l border-slate-200 flex items-center gap-3">
//                 <div className="text-right">
//                   <p className="text-sm font-medium text-slate-900">
//                     {user?.user_metadata?.first_name || user?.email?.split('@')[0]}
//                   </p>
//                   <p className="text-xs text-slate-500">{user?.email}</p>
//                 </div>
//                 <button
//                   onClick={handleLogout}
//                   className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all"
//                   title="Cerrar sesión"
//                 >
//                   <LogOut className="w-5 h-5" />
//                 </button>
//               </div>
//             </div>

//             {/* Mobile Menu Button */}
//             <button
//               onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
//               className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
//             >
//               {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
//             </button>
//           </div>

//           {/* Mobile Menu */}
//           {mobileMenuOpen && (
//             <div className="md:hidden py-3 border-t border-slate-200/60">
//               <div className="flex flex-col gap-2">
//                 {/* Patient Mobile Navigation */}
//                 {patientId && !isAdmin && !isDoctor && (
//                   <>
//                     <button
//                       onClick={() => { setView('booking'); setMobileMenuOpen(false); }}
//                       className={`px-4 py-3 rounded-xl font-medium transition-all duration-300 flex items-center gap-2 text-sm ${
//                         view === 'booking'
//                           ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white'
//                           : 'text-slate-600 hover:bg-slate-100'
//                       }`}
//                     >
//                       <Calendar className="w-4 h-4" />
//                       Agendar Cita
//                     </button>
//                     <button
//                       onClick={() => { setView('appointments'); setMobileMenuOpen(false); }}
//                       className={`px-4 py-3 rounded-xl font-medium transition-all duration-300 flex items-center gap-2 text-sm ${
//                         view === 'appointments'
//                           ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white'
//                           : 'text-slate-600 hover:bg-slate-100'
//                       }`}
//                     >
//                       <ClipboardList className="w-4 h-4" />
//                       Mis Citas
//                     </button>
//                   </>
//                 )}

//                 {/* Doctor Mobile Navigation */}
//                 {isDoctor && (
//                   <button
//                     onClick={() => { setShowDoctor(true); setMobileMenuOpen(false); }}
//                     className="px-4 py-3 rounded-xl font-medium transition-all duration-300 flex items-center gap-2 text-sm bg-gradient-to-r from-teal-600 to-cyan-600 text-white"
//                   >
//                     <Activity className="w-4 h-4" />
//                     Mi Disponibilidad
//                   </button>
//                 )}

//                 {/* Admin Mobile Navigation */}
//                 {isAdmin && (
//                   <button
//                     onClick={() => { setShowAdmin(true); setMobileMenuOpen(false); }}
//                     className="px-4 py-3 rounded-xl font-medium transition-all duration-300 flex items-center gap-2 text-sm bg-gradient-to-r from-purple-600 to-indigo-600 text-white"
//                   >
//                     <Shield className="w-4 h-4" />
//                     Panel de Admin
//                   </button>
//                 )}

//                 {/* Mobile User Info */}
//                 <div className="mt-2 pt-2 border-t border-slate-200">
//                   <div className="px-4 py-2 flex items-center justify-between">
//                     <div>
//                       <p className="text-sm font-medium text-slate-900">
//                         {user?.user_metadata?.first_name || user?.email?.split('@')[0]}
//                       </p>
//                       <p className="text-xs text-slate-500">{user?.email}</p>
//                     </div>
//                     <button
//                       onClick={handleLogout}
//                       className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all"
//                     >
//                       <LogOut className="w-5 h-5" />
//                     </button>
//                   </div>
//                 </div>
//               </div>
//             </div>
//           )}
//         </div>
//       </nav>

//       {/* Hero Section */}
//       <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-cyan-700">
//         <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg%20width%3D%2260%22%20height%3D%2260%22%20viewBox%3D%220%200%2060%2060%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20fill%3D%22none%22%20fill-rule%3D%22evenodd%22%3E%3Cg%20fill%3D%22%23ffffff%22%20fill-opacity%3D%220.05%22%3E%3Cpath%20d%3D%22M36%2034v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6%2034v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6%204V0H4v4H0v2h4v4h2V6h4V4H6z%22%2F%3E%3C%2Fg%3E%3C%2Fg%3E%3C%2Fsvg%3E')] opacity-30"></div>
//         <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-400/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
//         <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2"></div>
//         <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
//           <div className="text-center">
//             <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full text-white/90 text-sm font-medium mb-6">
//               <Sparkles className="w-4 h-4" />
//               Sistema de Citas Médicas
//             </div>
//             <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-4 tracking-tight">
//               {view === 'booking' ? 'Agende su Cita Médica' : 'Consulte sus Citas'}
//             </h2>
//             <p className="text-lg text-blue-100 max-w-2xl mx-auto">
//               {view === 'booking' 
//                 ? 'Seleccione la especialidad, médico y horario de su preferencia para su consulta.'
//                 : 'Vea y gestione todas sus citas médicas programadas.'}
//             </p>
//           </div>
//         </div>
//       </div>

//       {/* Main Content - Only for patients */}
//       <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
//         {/* Role-based content */}
//         {!patientId && !isAdmin && !isDoctor && (
//           <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 p-12 text-center">
//             <div className="w-20 h-20 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
//               <User className="w-10 h-10 text-slate-400" />
//             </div>
//             <h3 className="text-xl font-semibold text-slate-900 mb-2">Perfil de Paciente No Encontrado</h3>
//             <p className="text-slate-500 max-w-md mx-auto mb-6">
//               No se encontró un perfil de paciente asociado a su cuenta. Si es médico o administrador, acceda a su panel correspondiente.
//             </p>
//           </div>
//         )}

//         {patientId && !isAdmin && !isDoctor && view === 'booking' && (
//           <form onSubmit={handleSubmit} className="space-y-8">
//             {/* Patient Info Banner */}
//             {patientId && (
//               <div className="relative">
//                 <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/60 rounded-2xl p-6 sm:p-8">
//                   <div className="flex items-center gap-4">
//                     <div className="p-3 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl flex-shrink-0">
//                       <CheckCircle className="w-6 h-6 text-white" />
//                     </div>
//                     <div>
//                       <h3 className="text-lg font-semibold text-emerald-900">Bienvenido, {user?.user_metadata?.first_name || 'Paciente'}</h3>
//                       <p className="text-sm text-emerald-700">
//                         Su perfil de paciente está activo. Solo complete los datos de la cita para agendar.
//                       </p>
//                     </div>
//                   </div>
//                 </div>
//               </div>
//             )}

//             {/* Step 1: Specialty & Doctor */}
//             <div className="relative">
//               <div className="absolute -left-4 top-8 w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-blue-500/30">
//                 1
//               </div>
//               <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden ml-6">
//                 <div className="p-6 sm:p-8">
//                   <div className="flex items-center gap-3 mb-6">
//                     <div className="p-2.5 bg-blue-50 rounded-xl">
//                       <Stethoscope className="w-5 h-5 text-blue-600" />
//                     </div>
//                     <div>
//                       <h3 className="text-lg font-semibold text-slate-900">Especialidad y Médico</h3>
//                       <p className="text-sm text-slate-500">Seleccione la especialidad y el médico de su preferencia</p>
//                     </div>
//                   </div>
//                   <div className="grid md:grid-cols-2 gap-6">
//                     <Select
//                       label="Especialidad Médica"
//                       options={specialties.map((s) => ({ value: s.id.toString(), label: s.name }))}
//                       value={specialtyId}
//                       onChange={handleSpecialtyChange}
//                       placeholder={loadingSpecialties ? 'Cargando especialidades...' : 'Seleccione una especialidad'}
//                       loading={loadingSpecialties}
//                       required
//                       error={errors.specialty}
//                     />
//                     <Select
//                       label="Médico Disponible"
//                       options={doctors.map((d) => ({
//                         value: d.id.toString(),
//                         label: `Dr. ${d.first_name} ${d.last_name}`,
//                       }))}
//                       value={doctorIdSelect}
//                       onChange={handleDoctorChange}
//                       placeholder={specialtyId ? 'Seleccione un médico' : 'Primero seleccione especialidad'}
//                       disabled={!specialtyId}
//                       loading={loadingDoctors}
//                       required
//                       error={errors.doctor}
//                     />
//                   </div>
//                 </div>
//               </div>
//             </div>

//             {/* Step 2: Date & Time */}
//             <div className="relative">
//               <div className="absolute -left-4 top-8 w-8 h-8 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-cyan-500/30">
//                 2
//               </div>
//               <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden ml-6">
//                 <div className="p-6 sm:p-8">
//                   <div className="flex items-center gap-3 mb-6">
//                     <div className="p-2.5 bg-cyan-50 rounded-xl">
//                       <Calendar className="w-5 h-5 text-cyan-600" />
//                     </div>
//                     <div>
//                       <h3 className="text-lg font-semibold text-slate-900">Fecha y Hora</h3>
//                       <p className="text-sm text-slate-500">Elija el día y horario para su consulta</p>
//                     </div>
//                   </div>
//                   <div className="grid md:grid-cols-2 gap-6">
//                     <Input
//                       type="date"
//                       label="Fecha Preferida"
//                       value={scheduledDate}
//                       onChange={setScheduledDate}
//                       min={today}
//                       required
//                       error={errors.scheduledDate}
//                     />
//                     <Select
//                       label="Horario Disponible"
//                       options={timeSlots}
//                       value={scheduledTime}
//                       onChange={setScheduledTime}
//                       placeholder="Seleccione un horario"
//                       required
//                       error={errors.scheduledTime}
//                     />
//                   </div>
//                 </div>
//               </div>
//             </div>

//             {/* Submit Button */}
//             <div className="flex justify-center pt-4">
//               <button
//                 type="submit"
//                 disabled={submitting || !patientId}
//                 className="
//                   group relative px-10 py-4 bg-gradient-to-r from-blue-600 to-cyan-600
//                   text-white font-semibold rounded-2xl shadow-xl shadow-blue-500/30
//                   hover:shadow-2xl hover:shadow-blue-500/40
//                   focus:outline-none focus:ring-4 focus:ring-blue-300
//                   disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none
//                   transition-all duration-300 transform hover:-translate-y-0.5
//                   flex items-center gap-3 min-w-[240px] justify-center
//                 "
//               >
//                 {submitting ? (
//                   <>
//                     <LoadingSpinner size="sm" className="text-white" />
//                     <span>Agendando...</span>
//                   </>
//                 ) : (
//                   <>
//                     <Clock className="w-5 h-5" />
//                     <span>Agendar Cita</span>
//                   </>
//                 )}
//               </button>
//             </div>
//           </form>
//         )}

//         {patientId && !isAdmin && !isDoctor && view === 'appointments' && (
//           <AppointmentCard
//             patientId={patientId}
//             onCancelSuccess={() => {
//               setToast({
//                 message: 'Cita cancelada exitosamente.',
//                 type: 'success',
//               });
//             }}
//             onCancelError={(error) => {
//               setToast({
//                 message: error || 'Error al cancelar la cita.',
//                 type: 'error',
//               });
//             }}
//             onRescheduleSuccess={() => {
//               setToast({
//                 message: '¡Cita reprogramada exitosamente!',
//                 type: 'success',
//               });
//             }}
//             onRescheduleError={(error) => {
//               setToast({
//                 message: error || 'Error al reprogramar la cita.',
//                 type: 'error',
//               });
//             }}
//           />
//         )}

//         {/* Info Card */}
//         <div className="mt-12 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200/60 rounded-2xl p-6 sm:p-8">
//           <div className="flex items-start gap-4">
//             <div className="p-2.5 bg-amber-100 rounded-xl flex-shrink-0">
//               <Sparkles className="w-5 h-5 text-amber-600" />
//             </div>
//             <div>
//               <h3 className="font-semibold text-amber-900 mb-3">Información Importante</h3>
//               <ul className="text-sm text-amber-800 space-y-2">
//                 <li className="flex items-start gap-2">
//                   <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mt-1.5 flex-shrink-0"></span>
//                   Por favor llegue 15 minutos antes de su cita programada.
//                 </li>
//                 <li className="flex items-start gap-2">
//                   <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mt-1.5 flex-shrink-0"></span>
//                   Traiga su cédula y cualquier documento médico relevante.
//                 </li>
//                 <li className="flex items-start gap-2">
//                   <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mt-1.5 flex-shrink-0"></span>
//                   Recibirá una llamada o mensaje de confirmación.
//                 </li>
//                 <li className="flex items-start gap-2">
//                   <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mt-1.5 flex-shrink-0"></span>
//                   Para cancelar o reprogramar, hágalo con al menos 24 horas de anticipación.
//                 </li>
//               </ul>
//             </div>
//           </div>
//         </div>
//       </main>

//       {/* Footer */}
//       <footer className="mt-16 border-t border-slate-200 bg-white">
//         <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
//           <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
//             <div className="flex items-center gap-2">
//               <div className="p-1.5 bg-gradient-to-br from-blue-600 to-cyan-600 rounded-lg">
//                 <Heart className="w-4 h-4 text-white" />
//               </div>
//               <span className="font-semibold text-slate-900">MediCitas</span>
//             </div>
//             <p className="text-sm text-slate-500">
//               © {new Date().getFullYear()} Hospital José María Vargas. Todos los derechos reservados.
//             </p>
//           </div>
//         </div>
//       </footer>

//       {/* Toast */}
//       {toast && (
//         <Toast
//           message={toast.message}
//           type={toast.type}
//           onClose={() => setToast(null)}
//         />
//       )}
//     </div>
//   );
// }

// export default App;

import { Routes, Route, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import LandingPage from './components/LandingPage';
import AuthPage from './components/AuthPage';
import AdminDashboard from './components/AdminDashboard';
import DoctorDashboard from './components/DoctorDashboard';
import AppointmentRequestPage from './pages/AppointmentRequestPage';
import PatientRegistrationPage from './pages/PatientRegistrationPage';
import PatientRequestsPage from './pages/PatientRequestsPage';
import StaffEntryPage from './pages/StaffEntryPage';

function StaffAuthRoute({
  onLogin,
  loading,
}: {
  onLogin: (email: string, password: string) => Promise<{ success: boolean; error: string | null }>;
  loading: boolean;
}) {
  const { role } = useParams();
  const navigate = useNavigate();

  if (role !== 'doctor' && role !== 'admin') {
    return <StaffEntryPage />;
  }

  return (
    <AuthPage
      selectedRole={role}
      onLogin={onLogin}
      loading={loading}
      onBack={() => navigate('/ingresar')}
    />
  );
}

function App() {
  const { user, loading, doctorId, isAdmin, isDoctor, signIn, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (email: string, password: string) => {
    const result = await signIn(email, password);
    return { success: result.success, error: result.error };
  };

  const handleLogout = async () => {
    const result = await signOut();
    if (result.success) {
      navigate('/');
    } else {
      window.alert(result.error || 'No se pudo cerrar la sesión.');
    }
  };

  if (user && isAdmin) {
    return <AdminDashboard onLogout={handleLogout} />;
  }

  if (user && isDoctor && doctorId !== null) {
    const firstName = user.user_metadata?.first_name;
    return (
      <DoctorDashboard
        doctorId={doctorId}
        doctorName={typeof firstName === 'string' ? firstName : 'Médico'}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/ingresar" element={<StaffEntryPage />} />
      <Route
        path="/ingresar/:role"
        element={<StaffAuthRoute onLogin={handleLogin} loading={loading} />}
      />
      <Route path="/solicitar-cita" element={<AppointmentRequestPage />} />
      <Route path="/registro-paciente" element={<PatientRegistrationPage />} />
      <Route path="/mis-citas" element={<PatientRequestsPage />} />
    </Routes>
  );
}

export default App;