import { I as IUserRepository, c as User, U as UserRole, C as CreateUserInput, d as UpdateUserInput } from '../types-Cq-gi9Kz.mjs';
export { b as JsonArray, a as JsonObject, J as JsonValue } from '../types-Cq-gi9Kz.mjs';
import { PrismaClient } from '@prisma/client';

/**
 * User Repository
 *
 * Data access layer for user operations.
 * Uses select instead of include for performance and security.
 */

declare class UserRepository implements IUserRepository {
    private readonly prisma;
    constructor(prisma: PrismaClient);
    /**
     * Find a user by ID
     * @param id - User UUID
     * @returns User or null if not found
     */
    findById(id: string): Promise<User | null>;
    /**
     * Find a user by email within a tenant
     * @param tenantId - Tenant UUID
     * @param email - User email
     * @returns User or null if not found
     */
    findByEmail(tenantId: string, email: string): Promise<User | null>;
    /**
     * Find all users for a tenant
     * @param tenantId - Tenant UUID
     * @returns Array of users
     */
    findByTenant(tenantId: string): Promise<User[]>;
    /**
     * Find users by role within a tenant
     * @param tenantId - Tenant UUID
     * @param role - User role
     * @returns Array of users with the specified role
     */
    findByRole(tenantId: string, role: UserRole): Promise<User[]>;
    /**
     * Create a new user
     * @param data - User creation input
     * @returns Created user
     */
    create(data: CreateUserInput): Promise<User>;
    /**
     * Update an existing user
     * @param id - User UUID
     * @param data - Fields to update
     * @returns Updated user
     */
    update(id: string, data: UpdateUserInput): Promise<User>;
}

/**
 * User Service
 *
 * Business logic for user operations including user creation
 * with tenant association and user lookup methods.
 */

/**
 * Dependencies for UserService
 */
interface UserServiceDeps {
    userRepo: IUserRepository;
}
declare class UserService {
    private readonly userRepo;
    constructor(deps: UserServiceDeps);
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
    createUser(input: CreateUserInput): Promise<User>;
    /**
     * Get user by ID
     *
     * @param userId - User UUID
     * @returns User
     * @throws NotFoundError if user doesn't exist
     */
    getUserById(userId: string): Promise<User>;
    /**
     * Get user by email within a tenant
     *
     * @param tenantId - Tenant UUID
     * @param email - User email
     * @returns User or null if not found
     */
    getUserByEmail(tenantId: string, email: string): Promise<User | null>;
    /**
     * Get all users for a tenant
     *
     * @param tenantId - Tenant UUID
     * @returns Array of users
     */
    getUsersByTenant(tenantId: string): Promise<User[]>;
    /**
     * Get users by role within a tenant
     *
     * @param tenantId - Tenant UUID
     * @param role - User role to filter by
     * @returns Array of users with the specified role
     */
    getUsersByRole(tenantId: string, role: UserRole): Promise<User[]>;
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
    updateUser(userId: string, data: UpdateUserInput): Promise<User>;
    /**
     * Validate email format
     *
     * @param email - Email to validate
     * @returns true if email is valid
     */
    private isValidEmail;
}

export { CreateUserInput, IUserRepository, UpdateUserInput, User, UserRepository, UserRole, UserService, type UserServiceDeps };
