import React from 'react';

interface InputProps {
  type?: 'text' | 'tel' | 'email' | 'date' | 'time' | 'datetime-local' | 'password';
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  className?: string;
}

const Input: React.FC<InputProps> = ({
  type = 'text',
  value,
  onChange,
  placeholder,
  label,
  error,
  required = false,
  disabled = false,
  min,
  className = '',
}) => {
  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label className="block text-sm font-medium text-slate-700 mb-2">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        min={min}
        className={`
          w-full px-4 py-3.5 bg-slate-50 border rounded-xl
          transition-all duration-200 text-slate-900 font-medium
          focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white
          disabled:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400
          placeholder:text-slate-400 hover:bg-white hover:border-slate-300
          ${error ? 'border-red-400 bg-red-50' : 'border-slate-200'}
        `}
      />
      {error && (
        <p className="mt-2 text-sm text-red-500 flex items-center gap-1">
          <span className="w-1 h-1 bg-red-500 rounded-full"></span>
          {error}
        </p>
      )}
    </div>
  );
};

export default Input;
