/**
 * Onboarding Service
 * 
 * Business logic for the chat-based onboarding flow.
 * Coordinates between LLM parsing, repositories, and state management.
 * 
 * **Requirements: 2.2, 2.3, 3.2, 3.5, 3.8, 4.2, 4.5, 4.8, 5.4, 6.2, 6.4, 9.2**
 */

import type { OnboardingStep, IOnboardingRepository } from './types';
import type { ITenantRepository, Tenant } from '../tenants/types';
import type { IServiceRepository, CreateServiceInput } from '../services/types';
import type { IStaffRepository, WorkingHours } from '../staff/types';
import { createHmac, randomBytes } from 'crypto';
import { ErrorWithCode } from '../shared/errors';

/**
 * DaySchedule from chat-onboarding types
 * Represents a single day's schedule from LLM parsing
 */
export type DaySchedule = 
  | {
      dayOfWeek: string;
      isOpen: true;
      openTime: string;
      closeTime: string;
    }
  | {
      dayOfWeek: string;
      isOpen: false;
      openTime?: never;
      closeTime?: never;
    };

/**
 * ServiceItem from chat-onboarding types
 * Represents a service from LLM parsing
 */
export interface ServiceItem {
  name: string;
  price: number;
  durationMinutes: number;
}

/**
 * LLM Provider interface for parsing natural language
 */
export interface ILLMProvider {
  parseSchedule(input: string): Promise<DaySchedule[]>;
  parseServices(input: string): Promise<ServiceItem[]>;
}

/**
 * Result of a parsing operation
 */
export type ParseResult<T> = 
  | { success: true; data: T }
  | { success: false; error: string };


/**
 * Phone verification result
 */
export interface PhoneVerificationResult {
  success: boolean;
  message: string;
}

/**
 * OAuth initiation result
 */
export interface OAuthInitResult {
  success: boolean;
  authUrl?: string;
  error?: string;
}

/**
 * Deposit enablement result
 */
export interface DepositResult {
  success: boolean;
  requiresStripe: boolean;
  message: string;
}

/**
 * State machine transitions for onboarding flow
 */
const STATE_TRANSITIONS: Record<OnboardingStep, OnboardingStep | null> = {
  'WELCOME': 'PHONE_VERIFICATION',
  'PHONE_VERIFICATION': 'PHONE_VERIFY',
  'PHONE_VERIFY': 'SCHEDULE_INPUT',
  'SCHEDULE_INPUT': 'SCHEDULE_CONFIRM',
  'SCHEDULE_CONFIRM': 'SERVICE_INPUT',
  'SERVICE_INPUT': 'SERVICE_CONFIRM',
  'SERVICE_CONFIRM': 'INTEGRATIONS',
  'INTEGRATIONS': 'DEPOSITS',
  'DEPOSITS': 'COMPLETE',
  'COMPLETE': null,
};

/**
 * Day of week mapping for schedule conversion
 */
const DAY_OF_WEEK_MAP: Record<string, number> = {
  'Sunday': 0,
  'Monday': 1,
  'Tuesday': 2,
  'Wednesday': 3,
  'Thursday': 4,
  'Friday': 5,
  'Saturday': 6,
};

/**
 * Normalize phone number by removing non-numeric characters except leading plus
 * **Validates: Requirements 2.2**
 * 
 * @param phone - Raw phone number input
 * @returns Normalized phone number
 */
export function normalizePhoneNumber(phone: string): string {
  if (!phone) return '';
  
  const trimmed = phone.trim();
  if (trimmed === '') return '';
  
  // Check if starts with plus
  const hasPlus = trimmed.startsWith('+');
  
  // Remove all non-numeric characters
  const digitsOnly = trimmed.replace(/[^\d]/g, '');
  
  // Return with leading plus if original had it
  return hasPlus ? `+${digitsOnly}` : digitsOnly;
}

/**
 * Validate phone number format
 * @param phone - Normalized phone number
 * @returns True if valid
 */
export function isValidPhoneNumber(phone: string): boolean {
  if (!phone) return false;
  
  // Remove leading plus for length check
  const digits = phone.startsWith('+') ? phone.slice(1) : phone;
  
  // Must have at least 10 digits (US format) and at most 15 (international max)
  return digits.length >= 10 && digits.length <= 15;
}


/**
 * Dependencies for OnboardingService
 */
export interface OnboardingServiceDeps {
  llmProvider?: ILLMProvider;
  onboardingRepository: IOnboardingRepository;
  tenantRepository: ITenantRepository;
  serviceRepository: IServiceRepository;
  staffRepository: IStaffRepository;
}

/**
 * OnboardingService
 * 
 * Orchestrates the chat-based onboarding flow including:
 * - Phone verification
 * - Schedule parsing and persistence
 * - Service parsing and persistence
 * - Integration OAuth flows
 * - Deposit configuration
 * - Completion handling
 */
export class OnboardingService {
  private readonly llmProvider: ILLMProvider | undefined;
  private readonly onboardingRepository: IOnboardingRepository;
  private readonly tenantRepository: ITenantRepository;
  private readonly serviceRepository: IServiceRepository;
  private readonly staffRepository: IStaffRepository;

  constructor(deps: OnboardingServiceDeps) {
    this.llmProvider = deps.llmProvider;
    this.onboardingRepository = deps.onboardingRepository;
    this.tenantRepository = deps.tenantRepository;
    this.serviceRepository = deps.serviceRepository;
    this.staffRepository = deps.staffRepository;
  }

  /**
   * Get the next step in the onboarding flow
   * @param currentStep - Current onboarding step
   * @returns Next step or null if complete
   */
  getNextStep(currentStep: OnboardingStep): OnboardingStep | null {
    return STATE_TRANSITIONS[currentStep];
  }

  /**
   * Advance to the next step in the onboarding flow
   * @param tenantId - Tenant UUID
   * @param currentStep - Current step
   * @returns Updated session or null if already complete
   */
  async advanceStep(tenantId: string, currentStep: OnboardingStep) {
    const nextStep = this.getNextStep(currentStep);
    if (!nextStep) return null;
    
    return this.onboardingRepository.updateStep(tenantId, nextStep);
  }

  // ============================================
  // Phone Verification Methods
  // ============================================

  /**
   * Send verification code to phone number (stub for now)
   * **Validates: Requirements 2.3**
   * 
   * @param tenantId - Tenant UUID
   * @param phone - Raw phone number
   * @returns Verification result
   */
  async sendVerificationCode(
    tenantId: string,
    phone: string
  ): Promise<PhoneVerificationResult> {
    const normalized = normalizePhoneNumber(phone);
    
    if (!isValidPhoneNumber(normalized)) {
      return {
        success: false,
        message: 'Please enter a valid phone number (e.g., +1 234-567-8900)',
      };
    }

    // Save the phone number to tenant
    await this.tenantRepository.updatePhoneNumber(tenantId, normalized);

    // TODO: Integrate with actual SMS service (Twilio, etc.)
    // For now, this is a stub that always succeeds
    return {
      success: true,
      message: 'Verification code sent! Please check your phone.',
    };
  }

  /**
   * Verify the code entered by user
   * **Validates: Requirements 2.5, 2.6**
   * 
   * @param tenantId - Tenant UUID
   * @param code - Verification code
   * @returns Verification result
   */
  async verifyCode(
    tenantId: string,
    code: string
  ): Promise<PhoneVerificationResult> {
    // Check for development environment or explicit feature flag to allow stub behavior
    const isDev = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';
    const allowStub = process.env.ONBOARDING_ALLOW_STUB === 'true';

    if (isDev || allowStub) {
      // TODO: Integrate with actual SMS verification service
      // For now, accept any 4-digit code for development
      if (!/^\d{4}$/.test(code)) {
        return {
          success: false,
          message: 'Please enter a valid 4-digit code.',
        };
      }

      // In production, verify against stored code
      // For now, mark as verified
      await this.tenantRepository.markPhoneVerified(tenantId);

      return {
        success: true,
        message: 'Phone number verified successfully! (Stub)',
      };
    }

    // Production logic - Fail safe until real service is integrated
    const secret = process.env.NEXTAUTH_SECRET || process.env.APP_SECRET || 'log-anonymization-secret';
    // Create stable anonymous ID
    const anonymizedId = createHmac('sha256', secret).update(tenantId).digest('hex').substring(0, 10);
    
    console.warn(`[OnboardingService] SMS verification attempted but not configured for tenant ${anonymizedId} (anonymized)`);
    return {
      success: false,
      message: 'SMS verification service is not currently available. Please contact support.',
    };
  }


  // ============================================
  // Schedule Parsing and Persistence
  // ============================================

  /**
   * Parse natural language schedule description
   * **Validates: Requirements 3.2, 3.5**
   * 
   * @param input - Natural language schedule description
   * @returns Parse result with schedule or error
   */
  async parseSchedule(input: string): Promise<ParseResult<DaySchedule[]>> {
    if (!this.llmProvider) {
      return {
        success: false,
        error: 'LLM provider not configured. Cannot parse schedule.',
      };
    }
    
    try {
      const schedule = await this.llmProvider.parseSchedule(input);
      return { success: true, data: schedule };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to parse schedule';
      return {
        success: false,
        error: `I couldn't understand that schedule. ${message} Try something like "Monday to Friday 9am-5pm, Saturday 10am-2pm, closed Sunday"`,
      };
    }
  }

  /**
   * Convert DaySchedule array to WorkingHours format for staff
   * @param schedule - Array of DaySchedule from LLM
   * @returns WorkingHours object
   */
  private convertToWorkingHours(schedule: DaySchedule[]): WorkingHours {
    const workingHours: WorkingHours = {};
    
    // Helper to normalize day strings
    const normalizeDay = (d: string): string => {
      const normalized = d.trim().toLowerCase();
      const map: Record<string, string> = {
        'mon': 'Monday', 'tue': 'Tuesday', 'wed': 'Wednesday', 'thu': 'Thursday', 'fri': 'Friday', 'sat': 'Saturday', 'sun': 'Sunday',
        'monday': 'Monday', 'tuesday': 'Tuesday', 'wednesday': 'Wednesday', 'thursday': 'Thursday', 'friday': 'Friday', 'saturday': 'Saturday', 'sunday': 'Sunday'
      };
      for (const [key, value] of Object.entries(map)) {
        if (normalized === key) return value;
      }
      return d;
    };

    for (const day of schedule) {
      const normalizedDay = normalizeDay(day.dayOfWeek);
      const dayIndex = DAY_OF_WEEK_MAP[normalizedDay];
      
      if (dayIndex === undefined) {
        console.warn(`[OnboardingService] Failed to map day of week: "${day.dayOfWeek}" (normalized: "${normalizedDay}") in schedule item:`, day);
        continue;
      }
      
      if (day.isOpen) {
        workingHours[dayIndex] = {
          start: day.openTime,
          end: day.closeTime,
        };
      } else {
        workingHours[dayIndex] = null;
      }
    }
    
    return workingHours;
  }

  /**
   * Save confirmed schedule to tenant's staff
   * **Validates: Requirements 3.8**
   * 
   * @param tenantId - Tenant UUID
   * @param schedule - Confirmed schedule
   */
  async saveSchedule(tenantId: string, schedule: DaySchedule[]): Promise<void> {
    const workingHours = this.convertToWorkingHours(schedule);
    
    // Get or create default staff for tenant
    const staffList = await this.staffRepository.findByTenant(tenantId);
    
    if (staffList.length === 0) {
      // Create default staff member for the business owner
      const tenant = await this.tenantRepository.findById(tenantId);
      if (!tenant) {
        throw new Error('Tenant not found');
      }
      
      await this.staffRepository.upsertDefaultStaff({
        tenantId,
        name: tenant.businessName,
        email: `owner@${tenant.slug}.local`,
        workingHours,
      });
    } else {
      // Update first staff member's working hours
      await this.staffRepository.update(staffList[0].id, { workingHours });
    }
  }

  // ============================================
  // Service Parsing and Persistence
  // ============================================

  /**
   * Parse natural language service description
   * **Validates: Requirements 4.2, 4.5**
   * 
   * @param input - Natural language service description
   * @returns Parse result with services or error
   */
  async parseServices(input: string): Promise<ParseResult<ServiceItem[]>> {
    if (!this.llmProvider) {
      return {
        success: false,
        error: 'LLM provider not configured. Cannot parse services.',
      };
    }
    
    try {
      const services = await this.llmProvider.parseServices(input);
      return { success: true, data: services };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to parse services';
      return {
        success: false,
        error: `I couldn't understand those services. ${message} Try something like "Haircut $50 (60 min), Color $120 (90 min)"`,
      };
    }
  }

  /**
   * Save confirmed services to tenant
   * **Validates: Requirements 4.8**
   * 
   * @param tenantId - Tenant UUID
   * @param services - Confirmed services
   */
  async saveServices(tenantId: string, services: ServiceItem[]): Promise<void> {
    // Create each service
    for (const service of services) {
      const input: CreateServiceInput = {
        tenantId,
        name: service.name,
        durationMinutes: service.durationMinutes,
        price: service.price,
      };
      
      await this.serviceRepository.create(input);
    }
  }


  // ============================================
  // Integration OAuth Helpers
  // ============================================

  /**
   * Generate a signed state token for OAuth to prevent CSRF
   * @param tenantId - Tenant UUID
   * @returns Signed state token
   */
  private generateOAuthState(tenantId: string): string {
    const nonce = randomBytes(16).toString('hex');
    const timestamp = Date.now();
    const data = JSON.stringify({ tenantId, nonce, timestamp });
    
    // In production, this should use a secure secret from environment variables
    let secret = process.env.NEXTAUTH_SECRET || process.env.APP_SECRET;

    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('OAuth state generation failed: Missing application secret (NEXTAUTH_SECRET or APP_SECRET)');
      }
      console.warn('[OnboardingService] Using insecure fallback secret for OAuth state. Set NEXTAUTH_SECRET or APP_SECRET.');
      secret = 'temp-secret-change-me';
    }
    
    const signature = createHmac('sha256', secret).update(data).digest('hex');
    
    return Buffer.from(JSON.stringify({ data, signature })).toString('base64');
  }

  /**
   * Initiate OAuth flow for an integration
   * **Validates: Requirements 5.4**
   * 
   * @param provider - Integration provider name
   * @param tenantId - Tenant UUID
   * @param redirectUri - OAuth callback URI
   * @returns OAuth initiation result with auth URL
   */
  async initiateOAuth(
    provider: 'instagram' | 'stripe' | 'google',
    tenantId: string,
    redirectUri: string
  ): Promise<OAuthInitResult> {
    // TODO: Implement actual OAuth flows for each provider
    // This is a stub that returns placeholder URLs
    
    const state = this.generateOAuthState(tenantId);
    
    const oauthUrls: Record<string, string> = {
      instagram: `https://api.instagram.com/oauth/authorize?client_id=INSTAGRAM_CLIENT_ID&redirect_uri=${encodeURIComponent(redirectUri)}&scope=user_profile,user_media&response_type=code&state=${state}`,
      stripe: `https://connect.stripe.com/oauth/authorize?client_id=STRIPE_CLIENT_ID&redirect_uri=${encodeURIComponent(redirectUri)}&scope=read_write&response_type=code&state=${state}`,
      google: `https://accounts.google.com/o/oauth2/v2/auth?client_id=GOOGLE_CLIENT_ID&redirect_uri=${encodeURIComponent(redirectUri)}&scope=https://www.googleapis.com/auth/calendar&response_type=code&state=${state}&access_type=offline`,
    };

    const authUrl = oauthUrls[provider];
    if (!authUrl) {
      return {
        success: false,
        error: `Unknown provider: ${provider}`,
      };
    }

    return {
      success: true,
      authUrl,
    };
  }

  /**
   * Handle OAuth callback
   * **Validates: Requirements 5.4**
   * 
   * @param provider - Integration provider name
   * @param code - Authorization code from OAuth callback
   * @param tenantId - Tenant UUID
   * @returns Success status
   */
  async handleOAuthCallback(
    provider: 'instagram' | 'stripe' | 'google',
    code: string,
    tenantId: string
  ): Promise<{ success: boolean; error?: string }> {
    // TODO: Implement actual OAuth token exchange for each provider
    // This is a stub that always succeeds
    
    if (!code) {
      return {
        success: false,
        error: 'No authorization code provided',
      };
    }

    // In production, exchange code for tokens and store them
    // For now, just return success
    return { success: true };
  }

  // ============================================
  // Deposit Logic
  // ============================================

  /**
   * Enable deposits for tenant
   * **Validates: Requirements 6.2, 6.4**
   * 
   * @param tenantId - Tenant UUID
   * @returns Deposit enablement result
   */
  async enableDeposits(tenantId: string): Promise<DepositResult> {
    const tenant = await this.tenantRepository.findById(tenantId);
    if (!tenant) {
      return {
        success: false,
        requiresStripe: false,
        message: 'Tenant not found',
      };
    }

    // Check if Stripe is connected (check settings for stripe connection)
    const settings = tenant.settings as { stripeConnected?: boolean } | null;
    const stripeConnected = settings?.stripeConnected ?? false;

    if (!stripeConnected) {
      return {
        success: false,
        requiresStripe: true,
        message: 'Please connect your Stripe account first to enable deposits.',
      };
    }

    // Enable deposits
    await this.tenantRepository.updateDepositPreference(tenantId, true);

    return {
      success: true,
      requiresStripe: false,
      message: 'Deposits enabled successfully!',
    };
  }

  /**
   * Skip deposits for tenant
   * @param tenantId - Tenant UUID
   */
  async skipDeposits(tenantId: string): Promise<void> {
    await this.tenantRepository.updateDepositPreference(tenantId, false);
  }

  // ============================================
  // Session Persistence
  // ============================================

  /**
   * Save session messages to persistence
   * **Validates: Requirements 10.1**
   * 
   * @param tenantId - Tenant UUID
   * @param messages - Array of messages to save
   * @param currentStep - Current onboarding step
   */
  async saveSession(
    tenantId: string,
    messages: unknown[],
    currentStep: OnboardingStep
  ): Promise<void> {
    let serializedMessages: string;

    try {
      // Serialize messages directly - genuine circular references will throw and be caught below
      serializedMessages = JSON.stringify(messages);
    } catch (error) {
      // Wrap serialization error with context
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new ErrorWithCode(
        `Failed to serialize onboarding session messages for tenant ${tenantId} at step ${currentStep}: ${errorMessage}`,
        "SERIALIZATION_ERROR"
      );
    }

    // Save to repository
    await this.onboardingRepository.saveSession({
      tenantId,
      currentStep,
      messages: serializedMessages,
    });
  }

  /**
   * Load session from persistence
   * **Validates: Requirements 10.2**
   * 
   * @param tenantId - Tenant UUID
   * @returns Session data or null if not found
   */
  async loadSession(
    tenantId: string
  ): Promise<{ messages: unknown[]; currentStep: OnboardingStep } | null> {
    const session = await this.onboardingRepository.loadSession(tenantId);
    
    if (!session) {
      return null;
    }
    
    // Deserialize messages from JSON
    let messages: unknown[] = [];
    if (typeof session.messages === 'string') {
      try {
        messages = JSON.parse(session.messages);
      } catch (error) {
        console.error('[OnboardingService] Failed to parse session messages:', error);
      }
    } else if (Array.isArray(session.messages)) {
      messages = session.messages;
    }
    
    return {
      messages,
      currentStep: session.currentStep,
    };
  }

  // ============================================
  // Completion Logic
  // ============================================

  /**
   * Complete the onboarding flow
   * **Validates: Requirements 9.2**
   * 
   * @param tenantId - Tenant UUID
   */
  async completeOnboarding(tenantId: string): Promise<void> {
    // Mark onboarding session as complete
    await this.onboardingRepository.markComplete(tenantId);
    
    // Mark tenant onboarding as complete
    await this.tenantRepository.markOnboardingComplete(tenantId);
  }

  /**
   * Check if tenant has completed onboarding
   * @param tenantId - Tenant UUID
   * @returns True if onboarding is complete
   */
  async isOnboardingComplete(tenantId: string): Promise<boolean> {
    const tenant = await this.tenantRepository.findById(tenantId);
    return tenant?.onboardingCompleted ?? false;
  }
}
