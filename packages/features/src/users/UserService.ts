/**
 * User Service
 * 
 * Business logic for user operations including user creation
 * with tenant association and user lookup methods.
 */

import { NotFoundError, ConflictError, ValidationError } from '../shared/errors';
import type {
  IUserRepository,
  User,
  UserRole,
  CreateUserInput,
  UpdateUserInput,
} from './types';

/**
 * Dependencies for UserService
 */
export interface UserServiceDeps {
  userRepo: IUserRepository;
}

export class UserService {
  private readonly userRepo: IUserRepository;

  constructor(deps: UserServiceDeps) {
    this.userRepo = deps.userRepo;
  }

  /**
   * Create a new user with tenant association
   * 
   * Validates that the email is not already in use within the tenant.
   * 
   * @param input - User creation input
   * @returns Created user
   * @throws ValidationError if email is invalid
   * @throws ConflictError if email already exists for the tenant
   */
  async createUser(input: CreateUserInput): Promise<User> {
    // Validate email format
    if (!this.isValidEmail(input.email)) {
      throw new ValidationError('Invalid email format', 'email');
    }

    // Check if user with email already exists in tenant
    const existing = await this.userRepo.findByEmail(input.tenantId, input.email);
    if (existing) {
      throw new ConflictError(
        `User with email ${input.email} already exists for this tenant`
      );
    }

    return this.userRepo.create(input);
  }

  /**
   * Get user by ID
   * 
   * @param userId - User UUID
   * @returns User
   * @throws NotFoundError if user doesn't exist
   */
  async getUserById(userId: string): Promise<User> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError('User', userId);
    }
    return user;
  }

  /**
   * Get user by email within a tenant
   * 
   * @param tenantId - Tenant UUID
   * @param email - User email
   * @returns User or null if not found
   */
  async getUserByEmail(tenantId: string, email: string): Promise<User | null> {
    return this.userRepo.findByEmail(tenantId, email);
  }

  /**
   * Get all users for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of users
   */
  async getUsersByTenant(tenantId: string): Promise<User[]> {
    return this.userRepo.findByTenant(tenantId);
  }

  /**
   * Get users by role within a tenant
   * 
   * @param tenantId - Tenant UUID
   * @param role - User role to filter by
   * @returns Array of users with the specified role
   */
  async getUsersByRole(tenantId: string, role: UserRole): Promise<User[]> {
    return this.userRepo.findByRole(tenantId, role);
  }

  /**
   * Update an existing user
   * 
   * @param userId - User UUID
   * @param data - Fields to update
   * @returns Updated user
   * @throws NotFoundError if user doesn't exist
   * @throws ValidationError if email format is invalid
   * @throws ConflictError if email already exists for another user in the tenant
   */
  async updateUser(userId: string, data: UpdateUserInput): Promise<User> {
    // Verify user exists
    const existing = await this.userRepo.findById(userId);
    if (!existing) {
      throw new NotFoundError('User', userId);
    }

    // Validate email format if being updated
    if (data.email && !this.isValidEmail(data.email)) {
      throw new ValidationError('Invalid email format', 'email');
    }

    // Check for email conflicts if email is being changed
    if (data.email && data.email !== existing.email) {
      const emailConflict = await this.userRepo.findByEmail(
        existing.tenantId,
        data.email
      );
      if (emailConflict && emailConflict.id !== userId) {
        throw new ConflictError(
          `User with email ${data.email} already exists for this tenant`
        );
      }
    }

    return this.userRepo.update(userId, data);
  }

  /**
   * Validate email format
   * 
   * @param email - Email to validate
   * @returns true if email is valid
   */
  private isValidEmail(email: string): boolean {
    // Basic email validation regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}
