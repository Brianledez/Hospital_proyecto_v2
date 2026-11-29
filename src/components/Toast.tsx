import React, { useEffect, useState } from 'react';
import { CheckCircle, XCircle, X } from 'lucide-react';

type ToastType = 'success' | 'error';

interface ToastProps {
  message: string;
  type: ToastType;
  onClose: () => void;
  duration?: number;
}

const Toast: React.FC<ToastProps> = ({ message, type, onClose, duration = 5000 }) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onClose, 300);
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  const styles = {
    success: {
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      icon: CheckCircle,
      iconColor: 'text-emerald-500',
      textColor: 'text-emerald-800',
      gradient: 'from-emerald-500 to-green-500',
    },
    error: {
      bg: 'bg-red-50',
      border: 'border-red-200',
      icon: XCircle,
      iconColor: 'text-red-500',
      textColor: 'text-red-800',
      gradient: 'from-red-500 to-rose-500',
    },
  };

  const style = styles[type];
  const Icon = style.icon;

  return (
    <div
      className={`
        fixed top-6 right-6 z-50 max-w-md w-full
        ${style.bg} ${style.border} border rounded-2xl shadow-2xl
        transform transition-all duration-300
        ${isVisible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}
      `}
    >
      <div className="flex items-center p-4 gap-4">
        <div className={`p-2 bg-gradient-to-br ${style.gradient} rounded-xl flex-shrink-0`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        <p className={`text-sm font-medium ${style.textColor} flex-1`}>
          {message}
        </p>
        <button
          onClick={() => {
            setIsVisible(false);
            setTimeout(onClose, 300);
          }}
          className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default Toast;
