'use client';

import React, { useCallback } from 'react';
import { ExternalLink, SkipForward, Instagram, CreditCard, Calendar } from 'lucide-react';
import { cn } from '../../../lib/utils';

/**
 * Supported integration providers
 */
export type IntegrationProvider = 'instagram' | 'stripe' | 'google';

interface IntegrationCardProps {
  /** The integration provider */
  provider: IntegrationProvider;
  /** Callback when user clicks connect */
  onConnect: (provider: IntegrationProvider) => void;
  /** Callback when user clicks skip */
  onSkip: (provider: IntegrationProvider) => void;
  /** Whether the integration is currently connecting */
  isConnecting?: boolean;
  /** Optional className for additional styling */
  className?: string;
}

/**
 * Integration metadata for display
 */
interface IntegrationInfo {
  name: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
}

/**
 * Get integration display information
 */
export function getIntegrationInfo(provider: IntegrationProvider): IntegrationInfo {
  switch (provider) {
    case 'instagram':
      return {
        name: 'Instagram',
        description: 'Connect your Instagram to showcase your work and attract new clients',
        icon: <Instagram size={20} />,
        color: 'text-pink-600',
        bgColor: 'bg-pink-100',
      };
    case 'stripe':
      return {
        name: 'Stripe',
        description: 'Accept payments and manage deposits securely with Stripe',
        icon: <CreditCard size={20} />,
        color: 'text-purple-600',
        bgColor: 'bg-purple-100',
      };
    case 'google':
      return {
        name: 'Google Calendar',
        description: 'Sync your bookings with Google Calendar to stay organized',
        icon: <Calendar size={20} />,
        color: 'text-blue-600',
        bgColor: 'bg-blue-100',
      };
    default:
      return {
        name: 'Unknown',
        description: 'Unknown integration',
        icon: <ExternalLink size={20} />,
        color: 'text-slate-600',
        bgColor: 'bg-slate-100',
      };
  }
}

/**
 * IntegrationCard component displays an integration option with connect and skip buttons.
 * Handles OAuth flow initiation when user clicks connect.
 *
 * Feature: chat-onboarding
 * Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5
 */
export const IntegrationCard: React.FC<IntegrationCardProps> = ({
  provider,
  onConnect,
  onSkip,
  isConnecting = false,
  className,
}) => {
  const info = getIntegrationInfo(provider);

  const handleConnect = useCallback(() => {
    if (!isConnecting) {
      onConnect(provider);
    }
  }, [provider, onConnect, isConnecting]);

  const handleSkip = useCallback(() => {
    if (!isConnecting) {
      onSkip(provider);
    }
  }, [provider, onSkip, isConnecting]);

  return (
    <div
      className={cn(
        'w-full bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden',
        className
      )}
      role="region"
      aria-label={`${info.name} integration`}
    >
      {/* Header */}
      <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
        <div className={cn('p-2 rounded-xl', info.bgColor, info.color)}>
          {info.icon}
        </div>
        <div className="flex-1">
          <h4 className="font-bold text-sm text-slate-800">{info.name}</h4>
          <p className="text-xs text-slate-500">{info.description}</p>
        </div>
      </div>

      {/* Actions */}
      <div className="p-3 flex gap-2">
        {/* Connect Button */}
        <button
          type="button"
          onClick={handleConnect}
          disabled={isConnecting}
          aria-label={`Connect ${info.name}`}
          className={cn(
            'flex-1 py-2.5 font-bold text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2',
            'focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-indigo-500',
            isConnecting
              ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white active:scale-[0.98]'
          )}
        >
          {isConnecting ? (
            <>
              <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
              Connecting...
            </>
          ) : (
            <>
              <ExternalLink size={16} />
              Connect
            </>
          )}
        </button>

        {/* Skip Button */}
        <button
          type="button"
          onClick={handleSkip}
          disabled={isConnecting}
          aria-label={`Skip ${info.name}`}
          className={cn(
            'px-4 py-2.5 font-medium text-sm rounded-xl transition-all flex items-center justify-center gap-2',
            'focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-slate-400',
            isConnecting
              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-600 active:scale-[0.98]'
          )}
        >
          <SkipForward size={16} />
          Skip
        </button>
      </div>
    </div>
  );
};

export default IntegrationCard;
