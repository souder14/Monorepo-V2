'use client';

import React, { useState, useCallback } from 'react';
import { Check, Scissors, Plus, Trash2, DollarSign, Clock, AlertCircle } from 'lucide-react';
import { cn } from '../../../lib/utils';
import type { ServiceItem } from '../../../lib/chat-onboarding/types';

interface ServiceEditorProps {
  /** Initial services data to display */
  services: ServiceItem[];
  /** Callback when services change */
  onChange: (services: ServiceItem[]) => void;
  /** Callback when user confirms the services */
  onConfirm: (services: ServiceItem[]) => void;
  /** Optional className for additional styling */
  className?: string;
}

/**
 * Default values for new services
 */
export const DEFAULT_SERVICE_PRICE = 50;
export const DEFAULT_SERVICE_DURATION = 60;

/**
 * Validation error for a service item
 */
export interface ServiceValidationError {
  index: number;
  field: 'name' | 'price' | 'durationMinutes';
  message: string;
}

/**
 * Validates that price is greater than 0
 */
export function validatePrice(price: number): boolean {
  return typeof price === 'number' && price > 0;
}

/**
 * Validates that duration is greater than 0
 */
export function validateDuration(durationMinutes: number): boolean {
  return typeof durationMinutes === 'number' && durationMinutes > 0;
}

/**
 * Validates that name is not empty
 */
export function validateName(name: string): boolean {
  return typeof name === 'string' && name.trim().length > 0;
}

/**
 * Validates a single service item
 * Returns an array of validation errors for the service
 */
export function validateService(service: ServiceItem, index: number): ServiceValidationError[] {
  const errors: ServiceValidationError[] = [];

  if (!validateName(service.name)) {
    errors.push({ index, field: 'name', message: 'Service name is required' });
  }

  if (!validatePrice(service.price)) {
    errors.push({ index, field: 'price', message: 'Price must be greater than 0' });
  }

  if (!validateDuration(service.durationMinutes)) {
    errors.push({ index, field: 'durationMinutes', message: 'Duration must be greater than 0' });
  }

  return errors;
}

/**
 * Validates all services
 * Returns an array of all validation errors
 */
export function validateServices(services: ServiceItem[]): ServiceValidationError[] {
  return services.flatMap((service, index) => validateService(service, index));
}

/**
 * ServiceEditor component displays a list of services with inline editing,
 * add/remove functionality, and validation.
 *
 * Feature: chat-onboarding
 * Validates: Requirements 4.4, 4.6, 4.7
 */
export const ServiceEditor: React.FC<ServiceEditorProps> = ({
  services,
  onChange,
  onConfirm,
  className,
}) => {
  const [validationErrors, setValidationErrors] = useState<ServiceValidationError[]>([]);

  const getFieldError = useCallback(
    (index: number, field: 'name' | 'price' | 'durationMinutes'): string | undefined => {
      const error = validationErrors.find(
        (e) => e.index === index && e.field === field
      );
      return error?.message;
    },
    [validationErrors]
  );

  const hasErrorForService = useCallback(
    (index: number): boolean => {
      return validationErrors.some((e) => e.index === index);
    },
    [validationErrors]
  );

  const updateService = useCallback(
    (index: number, field: keyof ServiceItem, value: string | number) => {
      const newServices = [...services];
      newServices[index] = { ...newServices[index], [field]: value };

      // Clear validation errors for this field
      setValidationErrors((prev) =>
        prev.filter((e) => !(e.index === index && e.field === field))
      );

      onChange(newServices);
    },
    [services, onChange]
  );

  const removeService = useCallback(
    (index: number) => {
      const newServices = services.filter((_, i) => i !== index);

      // Update validation error indices
      setValidationErrors((prev) =>
        prev
          .filter((e) => e.index !== index)
          .map((e) => ({
            ...e,
            index: e.index > index ? e.index - 1 : e.index,
          }))
      );

      onChange(newServices);
    },
    [services, onChange]
  );

  const addService = useCallback(() => {
    const newService: ServiceItem = {
      name: '',
      price: DEFAULT_SERVICE_PRICE, // Default to $50 to pass validation (price > 0)
      durationMinutes: DEFAULT_SERVICE_DURATION,
    };
    onChange([...services, newService]);
  }, [services, onChange]);

  const handleConfirm = useCallback(() => {
    const errors = validateServices(services);
    if (errors.length > 0) {
      setValidationErrors(errors);
      return;
    }
    onConfirm(services);
  }, [services, onConfirm]);

  const hasErrors = validationErrors.length > 0;

  return (
    <div
      className={cn(
        'w-full bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col',
        className
      )}
      role="region"
      aria-label="Service editor"
    >
      {/* Header */}
      <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
        <div className="p-2 bg-pink-100 text-pink-600 rounded-xl">
          <Scissors size={20} />
        </div>
        <div>
          <h4 className="font-bold text-sm text-slate-800">Edit Services</h4>
          <p className="text-xs text-slate-500">
            {services.length} service{services.length !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {/* Service List */}
      <div className="p-3 space-y-3 max-h-[300px] overflow-y-auto">
        {services.map((service, index) => {
          const hasError = hasErrorForService(index);
          const nameError = getFieldError(index, 'name');
          const priceError = getFieldError(index, 'price');
          const durationError = getFieldError(index, 'durationMinutes');

          return (
            <div
              key={index}
              className={cn(
                'bg-slate-50 border rounded-xl p-3 space-y-3 relative group',
                hasError ? 'border-red-300 bg-red-50' : 'border-slate-200'
              )}
            >
              {/* Service Name */}
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <input
                    type="text"
                    value={service.name}
                    placeholder="Service Name"
                    onChange={(e) => updateService(index, 'name', e.target.value)}
                    aria-label={`Service ${index + 1} name`}
                    aria-invalid={!!nameError}
                    className={cn(
                      'w-full font-medium text-sm bg-transparent border-none p-0 focus:ring-0 placeholder:text-slate-400',
                      nameError && 'text-red-600'
                    )}
                  />
                  {nameError && (
                    <p className="text-xs text-red-500 mt-1">{nameError}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeService(index)}
                  aria-label={`Remove service ${service.name || index + 1}`}
                  className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity focus:opacity-100"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {/* Price and Duration */}
              <div className="flex items-start gap-3">
                {/* Price Input */}
                <div className="flex-1">
                  <div
                    className={cn(
                      'flex items-center gap-1.5 bg-white rounded-lg px-2 py-1.5 ring-1 transition-all',
                      priceError
                        ? 'ring-red-300'
                        : 'ring-slate-200 focus-within:ring-indigo-500'
                    )}
                  >
                    <DollarSign size={12} className="text-slate-400" />
                    <input
                      type="number"
                      value={service.price || ''}
                      onChange={(e) =>
                        updateService(index, 'price', parseFloat(e.target.value) || 0)
                      }
                      aria-label={`Service ${index + 1} price`}
                      aria-invalid={!!priceError}
                      min="0"
                      step="0.01"
                      className="w-full bg-transparent border-none p-0 text-sm font-bold focus:ring-0"
                    />
                  </div>
                  {priceError && (
                    <p className="text-xs text-red-500 mt-1">{priceError}</p>
                  )}
                </div>

                {/* Duration Input */}
                <div className="flex-1">
                  <div
                    className={cn(
                      'flex items-center gap-1.5 bg-white rounded-lg px-2 py-1.5 ring-1 transition-all',
                      durationError
                        ? 'ring-red-300'
                        : 'ring-slate-200 focus-within:ring-indigo-500'
                    )}
                  >
                    <Clock size={12} className="text-slate-400" />
                    <input
                      type="number"
                      value={service.durationMinutes || ''}
                      onChange={(e) =>
                        updateService(
                          index,
                          'durationMinutes',
                          parseInt(e.target.value) || 0
                        )
                      }
                      aria-label={`Service ${index + 1} duration in minutes`}
                      aria-invalid={!!durationError}
                      min="0"
                      step="5"
                      className="w-full bg-transparent border-none p-0 text-sm focus:ring-0"
                    />
                    <span className="text-xs text-slate-400">min</span>
                  </div>
                  {durationError && (
                    <p className="text-xs text-red-500 mt-1">{durationError}</p>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Add Service Button */}
        <button
          type="button"
          onClick={addService}
          className="w-full py-3 border border-dashed border-slate-300 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-50 transition-colors flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-indigo-500"
        >
          <Plus size={14} />
          Add Service
        </button>
      </div>

      {/* Error Summary */}
      {hasErrors && (
        <div
          className="px-4 py-2 text-xs text-red-600 bg-red-50 flex items-center gap-2"
          role="alert"
        >
          <AlertCircle size={14} />
          Please fix the errors above before confirming
        </div>
      )}

      {/* Confirm Button */}
      <div className="p-3 border-t border-slate-200 bg-slate-50">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={hasErrors || services.length === 0}
          className={cn(
            'w-full py-2.5 font-bold text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2',
            'focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-indigo-500',
            hasErrors || services.length === 0
              ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white active:scale-[0.98]'
          )}
        >
          <Check size={16} />
          Confirm Services
        </button>
      </div>
    </div>
  );
};

export default ServiceEditor;
