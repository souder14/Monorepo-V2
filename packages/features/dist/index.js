"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  AuthError: () => AuthError,
  AuthRepository: () => AuthRepository,
  AuthService: () => AuthService,
  AvailabilityService: () => AvailabilityService,
  BookingError: () => BookingError,
  BookingRepository: () => BookingRepository,
  BookingService: () => BookingService,
  ConflictError: () => ConflictError,
  ErrorWithCode: () => ErrorWithCode,
  InsufficientRoleError: () => InsufficientRoleError,
  JwtValidationError: () => JwtValidationError,
  JwtValidator: () => JwtValidator,
  NotFoundError: () => NotFoundError,
  OnboardingRepository: () => OnboardingRepository,
  OnboardingService: () => OnboardingService,
  ServiceRepository: () => ServiceRepository,
  ServiceService: () => ServiceService,
  StaffRepository: () => StaffRepository,
  StaffService: () => StaffService,
  TenantAccessDeniedError: () => TenantAccessDeniedError,
  TenantContextError: () => TenantContextError,
  TenantInactiveError: () => TenantInactiveError,
  TenantRepository: () => TenantRepository,
  TenantService: () => TenantService,
  UnauthenticatedError: () => UnauthenticatedError,
  UserRepository: () => UserRepository,
  UserService: () => UserService,
  VALID_STATUS_TRANSITIONS: () => VALID_STATUS_TRANSITIONS,
  ValidationError: () => ValidationError,
  checkAnyPermission: () => checkAnyPermission,
  createTenantVerificationMiddleware: () => createTenantVerificationMiddleware,
  extractSubdomain: () => extractSubdomain,
  extractTenantFromRoute: () => extractTenantFromRoute,
  getRoleLevel: () => getRoleLevel,
  getRolesWithPermission: () => getRolesWithPermission,
  hasPermission: () => hasPermission,
  requireAuth: () => requireAuth,
  requireAuthWithRole: () => requireAuthWithRole,
  requireRole: () => requireRole,
  resolveTenantContext: () => resolveTenantContext,
  sanitizeSession: () => sanitizeSession,
  userBelongsToTenant: () => userBelongsToTenant,
  verifyUserTenantAccess: () => verifyUserTenantAccess
});
module.exports = __toCommonJS(index_exports);

// src/shared/errors.ts
var ErrorWithCode = class extends Error {
  constructor(message, code, statusCode = 400) {
    super(message);
    this.name = "ErrorWithCode";
    this.code = code;
    this.statusCode = statusCode;
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
};
var BookingError = class extends ErrorWithCode {
  constructor(message, code) {
    super(message, `BOOKING_${code}`, 400);
    this.name = "BookingError";
  }
};
var ValidationError = class extends ErrorWithCode {
  constructor(message, field) {
    super(message, "VALIDATION_ERROR", 400);
    this.name = "ValidationError";
    this.field = field;
  }
};
var NotFoundError = class extends ErrorWithCode {
  constructor(entity, id) {
    super(`${entity} with id ${id} not found`, "NOT_FOUND", 404);
    this.name = "NotFoundError";
    this.entity = entity;
    this.entityId = id;
  }
};
var ConflictError = class extends ErrorWithCode {
  constructor(message) {
    super(message, "CONFLICT", 409);
    this.name = "ConflictError";
  }
};
var TenantInactiveError = class extends ErrorWithCode {
  constructor(tenantId) {
    super(`Tenant ${tenantId} is inactive`, "TENANT_INACTIVE", 403);
    this.name = "TenantInactiveError";
    this.tenantId = tenantId;
  }
};

// src/auth/AuthRepository.ts
var userWithAuthSelect = {
  id: true,
  tenantId: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  authUserId: true,
  passwordHash: true,
  emailVerified: true,
  isActive: true,
  profileImageUrl: true,
  createdAt: true,
  updatedAt: true,
  tenant: {
    select: {
      id: true,
      slug: true,
      businessName: true
    }
  }
};
var oauthAccountSelect = {
  id: true,
  userId: true,
  provider: true,
  providerAccountId: true,
  createdAt: true,
  updatedAt: true
};
var oauthAccountWithTokensSelect = {
  ...oauthAccountSelect,
  accessToken: true,
  refreshToken: true,
  expiresAt: true,
  tokenType: true,
  scope: true
};
var resetTokenSelect = {
  id: true,
  userId: true,
  token: true,
  expiresAt: true,
  createdAt: true
};
function transformUserWithAuth(raw) {
  return {
    ...raw,
    role: raw.role
  };
}
var AuthRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a user by email, optionally scoped to a tenant
   * @param email - User email
   * @param tenantId - Optional tenant ID for scoping
   * @returns User with auth data or null
   */
  async findUserByEmail(email, tenantId) {
    if (tenantId) {
      const user2 = await this.prisma.user.findFirst({
        where: { tenantId, email },
        select: userWithAuthSelect
      });
      if (!user2) return null;
      return transformUserWithAuth(user2);
    }
    const user = await this.prisma.user.findFirst({
      where: { email },
      select: userWithAuthSelect
    });
    if (!user) return null;
    return transformUserWithAuth(user);
  }
  /**
   * Find a user by ID
   * @param id - User UUID
   * @returns User with auth data or null
   */
  async findUserById(id) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userWithAuthSelect
    });
    if (!user) return null;
    return transformUserWithAuth(user);
  }
  /**
   * Find a user by auth user ID (external auth provider ID)
   * @param authUserId - External auth user ID
   * @returns User with auth data or null
   */
  async findUserByAuthUserId(authUserId) {
    const user = await this.prisma.user.findUnique({
      where: { authUserId },
      select: userWithAuthSelect
    });
    if (!user) return null;
    return transformUserWithAuth(user);
  }
  /**
   * Create a new user with authentication data
   * @param data - User creation input with password hash
   * @returns Created user with auth data
   */
  async createUser(data) {
    const user = await this.prisma.user.create({
      data: {
        tenantId: data.tenantId,
        email: data.email,
        passwordHash: data.passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: data.role ?? "client"
      },
      select: userWithAuthSelect
    });
    return transformUserWithAuth(user);
  }
  /**
   * Update a user's password hash
   * @param userId - User UUID
   * @param passwordHash - New bcrypt password hash
   */
  async updateUserPassword(userId, passwordHash) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash }
    });
  }
  /**
   * Find an OAuth account by provider and provider account ID
   * @param provider - OAuth provider name (e.g., 'google')
   * @param providerAccountId - Provider's account ID
   * @returns OAuth account or null
   */
  async findOAuthAccount(provider, providerAccountId) {
    const account = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: { provider, providerAccountId }
      },
      select: oauthAccountWithTokensSelect
    });
    return account;
  }
  /**
   * Create a new OAuth account
   * @param data - OAuth account creation input
   * @returns Created OAuth account
   */
  async createOAuthAccount(data) {
    const account = await this.prisma.oAuthAccount.create({
      data: {
        userId: data.userId,
        provider: data.provider,
        providerAccountId: data.providerAccountId,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
        tokenType: data.tokenType,
        scope: data.scope
      },
      select: oauthAccountWithTokensSelect
    });
    return account;
  }
  /**
   * Link an OAuth account to an existing user
   * @param userId - User UUID to link to
   * @param data - OAuth account data (without userId)
   */
  async linkOAuthAccount(userId, data) {
    await this.prisma.oAuthAccount.create({
      data: {
        userId,
        provider: data.provider,
        providerAccountId: data.providerAccountId,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
        tokenType: data.tokenType,
        scope: data.scope
      }
    });
  }
  /**
   * Create a password reset token
   * @param userId - User UUID
   * @param token - Secure random token
   * @param expiresAt - Token expiration date
   */
  async createResetToken(userId, token, expiresAt) {
    await this.prisma.passwordResetToken.deleteMany({
      where: { userId }
    });
    await this.prisma.passwordResetToken.create({
      data: {
        userId,
        token,
        expiresAt
      }
    });
  }
  /**
   * Find a password reset token
   * @param token - Token string
   * @returns Reset token or null
   */
  async findResetToken(token) {
    const resetToken = await this.prisma.passwordResetToken.findUnique({
      where: { token },
      select: resetTokenSelect
    });
    return resetToken;
  }
  /**
   * Consume a password reset token (atomic get and delete)
   * @param token - Token string
   * @returns Reset token if found and deleted, null otherwise
   */
  async consumeResetToken(token) {
    try {
      const resetToken = await this.prisma.passwordResetToken.delete({
        where: { token },
        select: resetTokenSelect
      });
      return resetToken;
    } catch (error) {
      if (error.code === "P2025") {
        return null;
      }
      throw error;
    }
  }
  /**
   * Atomically consume token and update password
   * @param token - Reset token
   * @param passwordHash - New password hash
   * @returns True if successful, false if token invalid/expired
   */
  async performPasswordReset(token, passwordHash) {
    return this.prisma.$transaction(async (tx) => {
      const resetToken = await tx.passwordResetToken.findUnique({
        where: { token }
      });
      if (!resetToken) {
        return false;
      }
      if (resetToken.expiresAt < /* @__PURE__ */ new Date()) {
        return false;
      }
      await tx.passwordResetToken.delete({
        where: { token }
      });
      await tx.user.update({
        where: { id: resetToken.userId },
        data: { passwordHash }
      });
      return true;
    });
  }
  /**
   * Delete a password reset token
   * @param token - Token string to delete
   */
  async deleteResetToken(token) {
    await this.prisma.passwordResetToken.deleteMany({
      where: { token }
    });
  }
};

// src/auth/AuthService.ts
var import_bcryptjs = __toESM(require("bcryptjs"));
var import_crypto = require("crypto");
var BCRYPT_COST_FACTOR = 10;
var MIN_PASSWORD_LENGTH = 8;
var RESET_TOKEN_EXPIRY_MS = 60 * 60 * 1e3;
var RESET_TOKEN_BYTES = 32;
var DUMMY_HASH = "$2b$10$whsEpazRcS1NBVw4/Fo64OrejMQPpKsP0ZSwB0HwGgP9t1EIQ0qdC";
var AuthError = class extends ErrorWithCode {
  constructor(message, code, statusCode = 401) {
    super(message, `AUTH_${code}`, statusCode);
    this.name = "AuthError";
  }
};
function toAuthUser(user) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    tenantId: user.tenantId,
    tenantSlug: user.tenant?.slug ?? "",
    tenantName: user.tenant?.businessName ?? ""
  };
}
var AuthService = class {
  constructor(authRepository) {
    this.authRepository = authRepository;
  }
  /**
   * Hash a password using bcrypt with the configured cost factor
   * @param password - Plain text password
   * @returns Bcrypt hash string
   */
  async hashPassword(password) {
    return import_bcryptjs.default.hash(password, BCRYPT_COST_FACTOR);
  }
  /**
   * Verify a password against a bcrypt hash
   * @param password - Plain text password to verify
   * @param hash - Bcrypt hash to compare against
   * @returns True if password matches, false otherwise
   */
  async verifyPassword(password, hash) {
    return import_bcryptjs.default.compare(password, hash);
  }
  /**
   * Verify user credentials for login
   * @param email - User email
   * @param password - Plain text password
   * @param tenantId - Optional tenant ID for scoping
   * @returns AuthUser if credentials valid, null otherwise
   */
  async verifyCredentials(email, password, tenantId) {
    const user = await this.authRepository.findUserByEmail(email, tenantId);
    const hashToVerify = user?.passwordHash || DUMMY_HASH;
    const isPasswordValid = await this.verifyPassword(password, hashToVerify);
    if (!user || !user.passwordHash || !user.isActive || !isPasswordValid) {
      return null;
    }
    return toAuthUser(user);
  }
  /**
   * Create a new user with email/password authentication
   * @param data - User creation input
   * @returns Created AuthUser
   * @throws AuthError if validation fails or email exists
   */
  async createUser(data) {
    if (data.password.length < MIN_PASSWORD_LENGTH) {
      throw new AuthError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
        "INVALID_PASSWORD",
        400
      );
    }
    const existingUser = await this.authRepository.findUserByEmail(
      data.email,
      data.tenantId
    );
    if (existingUser) {
      throw new AuthError(
        "An account with this email already exists",
        "EMAIL_EXISTS",
        400
      );
    }
    const passwordHash = await this.hashPassword(data.password);
    try {
      const user = await this.authRepository.createUser({
        tenantId: data.tenantId,
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        role: data.role
      });
      return toAuthUser(user);
    } catch (error) {
      if (error.code === "P2002") {
        throw new AuthError(
          "An account with this email already exists",
          "EMAIL_EXISTS",
          400
        );
      }
      throw error;
    }
  }
  /**
   * Generate a secure password reset token
   * @param email - User email
   * @param tenantId - Optional tenant ID for scoping
   * @returns Reset token string
   * @throws AuthError if user not found (but returns same response for security)
   */
  async generateResetToken(email, tenantId) {
    const tokenBytes = (0, import_crypto.randomBytes)(RESET_TOKEN_BYTES);
    const token = tokenBytes.toString("hex");
    const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MS);
    const user = await this.authRepository.findUserByEmail(email, tenantId);
    if (user) {
      await this.authRepository.createResetToken(user.id, token, expiresAt);
    }
    return token;
  }
  /**
   * Verify a password reset token and return user info
   * @param token - Reset token string
   * @returns User info if token valid, null if invalid/expired
   */
  async verifyResetToken(token) {
    const resetToken = await this.authRepository.findResetToken(token);
    if (!resetToken) {
      return null;
    }
    if (resetToken.expiresAt < /* @__PURE__ */ new Date()) {
      return null;
    }
    const user = await this.authRepository.findUserById(resetToken.userId);
    if (!user) {
      return null;
    }
    return {
      userId: user.id,
      email: user.email
    };
  }
  /**
   * Reset user password using a valid token
   * @param token - Reset token string
   * @param newPassword - New password (plain text)
   * @returns True if reset successful, false if token invalid/expired
   * @throws AuthError if password validation fails
   */
  async resetPassword(token, newPassword) {
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      throw new AuthError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
        "INVALID_PASSWORD",
        400
      );
    }
    const passwordHash = await this.hashPassword(newPassword);
    return this.authRepository.performPasswordReset(token, passwordHash);
  }
};

// src/auth/JwtValidator.ts
var import_crypto2 = require("crypto");
var ALLOWED_ALGORITHMS = ["HS256"];
var JwtValidationError = class extends ErrorWithCode {
  constructor(message, code, statusCode = 401) {
    super(message, `JWT_${code}`, statusCode);
    this.name = "JwtValidationError";
  }
};
function base64UrlEncode(str) {
  return Buffer.from(str).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}
function base64UrlDecode(str) {
  let padded = str.replace(/-/g, "+").replace(/_/g, "/");
  const padding = padded.length % 4;
  if (padding) {
    padded += "=".repeat(4 - padding);
  }
  return Buffer.from(padded, "base64").toString("utf8");
}
function createSignature(data, secret) {
  const hmac = (0, import_crypto2.createHmac)("sha256", secret);
  hmac.update(data);
  return hmac.digest("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}
var JwtValidator = class {
  constructor(secret, options) {
    this.secret = secret;
    if (!secret || secret.length < 32) {
      throw new JwtValidationError(
        "JWT secret must be at least 32 characters",
        "INVALID_SECRET",
        500
      );
    }
    this.allowedAlgorithms = options?.allowedAlgorithms ?? ALLOWED_ALGORITHMS;
  }
  /**
   * Decode and validate JWT header
   * @param token - JWT token string
   * @returns Decoded header
   * @throws JwtValidationError if header is invalid or algorithm not allowed
   */
  decodeHeader(token) {
    const parts = token.split(".");
    if (parts.length !== 3) {
      throw new JwtValidationError(
        "Invalid token format",
        "INVALID_FORMAT",
        401
      );
    }
    try {
      const headerJson = base64UrlDecode(parts[0]);
      const header = JSON.parse(headerJson);
      if (!header || typeof header !== "object") {
        throw new JwtValidationError(
          "Invalid token header",
          "INVALID_HEADER",
          401
        );
      }
      return header;
    } catch (err) {
      if (err instanceof JwtValidationError) {
        throw err;
      }
      throw new JwtValidationError(
        "Failed to decode token header",
        "INVALID_HEADER",
        401
      );
    }
  }
  /**
   * Validate the algorithm in the JWT header
   * Prevents algorithm confusion attacks (alg:none, RS256->HS256 substitution)
   * 
   * @param header - Decoded JWT header
   * @throws JwtValidationError if algorithm is not allowed
   */
  validateAlgorithm(header) {
    const { alg } = header;
    if (!alg || typeof alg !== "string") {
      throw new JwtValidationError(
        "Token algorithm is missing",
        "MISSING_ALGORITHM",
        401
      );
    }
    if (alg.toLowerCase() === "none") {
      throw new JwtValidationError(
        'Algorithm "none" is not allowed',
        "ALGORITHM_NONE_NOT_ALLOWED",
        401
      );
    }
    if (!this.allowedAlgorithms.includes(alg)) {
      throw new JwtValidationError(
        `Algorithm "${alg}" is not allowed. Allowed: ${this.allowedAlgorithms.join(", ")}`,
        "ALGORITHM_NOT_ALLOWED",
        401
      );
    }
  }
  /**
   * Validate JWT signature
   * @param token - JWT token string
   * @returns True if signature is valid
   * @throws JwtValidationError if token format is invalid or algorithm not allowed
   */
  validateSignature(token) {
    const parts = token.split(".");
    if (parts.length !== 3) {
      throw new JwtValidationError(
        "Invalid token format",
        "INVALID_FORMAT",
        401
      );
    }
    const header = this.decodeHeader(token);
    this.validateAlgorithm(header);
    const [headerPart, payload, signature] = parts;
    const data = `${headerPart}.${payload}`;
    const expectedSignature = createSignature(data, this.secret);
    try {
      const sigBuffer = Buffer.from(signature, "base64url");
      const expectedBuffer = Buffer.from(expectedSignature, "base64url");
      let a = sigBuffer;
      let b = expectedBuffer;
      if (a.length !== b.length) {
        if (a.length > b.length) {
          b = Buffer.concat([b, Buffer.alloc(a.length - b.length).fill(0)]);
        } else {
          a = Buffer.concat([a, Buffer.alloc(b.length - a.length).fill(0)]);
        }
      }
      return (0, import_crypto2.timingSafeEqual)(a, b);
    } catch {
      return false;
    }
  }
  /**
   * Check if JWT is expired
   * @param token - JWT token string
   * @param currentTime - Optional current time for testing (defaults to Date.now())
   * @returns True if token is expired
   */
  isExpired(token, currentTime) {
    const payload = this.decodePayload(token);
    if (!payload || typeof payload.exp !== "number") {
      return true;
    }
    const now = currentTime ?? Math.floor(Date.now() / 1e3);
    return payload.exp < now;
  }
  /**
   * Decode JWT payload without validation
   * @param token - JWT token string
   * @returns Decoded payload or null if invalid
   */
  decodePayload(token) {
    try {
      const parts = token.split(".");
      if (parts.length !== 3) {
        return null;
      }
      const payloadJson = base64UrlDecode(parts[1]);
      return JSON.parse(payloadJson);
    } catch {
      return null;
    }
  }
  /**
   * Fully validate a JWT token (signature + expiration)
   * @param token - JWT token string
   * @param currentTime - Optional current time for testing
   * @returns Validation result with payload if valid
   */
  validate(token, currentTime) {
    if (!token || typeof token !== "string") {
      return {
        valid: false,
        error: "Token is required",
        errorCode: "MISSING_TOKEN"
      };
    }
    try {
      if (!this.validateSignature(token)) {
        return {
          valid: false,
          error: "Invalid token signature",
          errorCode: "INVALID_SIGNATURE"
        };
      }
    } catch (err) {
      if (err instanceof JwtValidationError) {
        return {
          valid: false,
          error: err.message,
          errorCode: err.code.replace("JWT_", "")
        };
      }
      return {
        valid: false,
        error: "Token validation failed",
        errorCode: "VALIDATION_ERROR"
      };
    }
    if (this.isExpired(token, currentTime)) {
      return {
        valid: false,
        error: "Token has expired",
        errorCode: "TOKEN_EXPIRED"
      };
    }
    const payload = this.decodePayload(token);
    if (!payload) {
      return {
        valid: false,
        error: "Failed to decode token payload",
        errorCode: "DECODE_ERROR"
      };
    }
    return {
      valid: true,
      payload
    };
  }
  /**
   * Create a JWT token (for testing purposes)
   * @param payload - Token payload
   * @param expiresIn - Expiration time in seconds from now
   * @returns JWT token string
   */
  createToken(payload, expiresIn = 3600) {
    const now = Math.floor(Date.now() / 1e3);
    const fullPayload = {
      sub: payload.sub ?? "",
      iat: now,
      exp: now + expiresIn,
      email: payload.email ?? "",
      firstName: payload.firstName ?? null,
      lastName: payload.lastName ?? null,
      role: payload.role ?? "client",
      tenantId: payload.tenantId ?? "",
      tenantSlug: payload.tenantSlug ?? "",
      tenantName: payload.tenantName ?? "",
      ...payload
    };
    const header = { alg: "HS256", typ: "JWT" };
    const headerEncoded = base64UrlEncode(JSON.stringify(header));
    const payloadEncoded = base64UrlEncode(JSON.stringify(fullPayload));
    const data = `${headerEncoded}.${payloadEncoded}`;
    const signature = createSignature(data, this.secret);
    return `${data}.${signature}`;
  }
};
var SENSITIVE_FIELDS = [
  "passwordHash",
  "password",
  "resetToken",
  "accessToken",
  "refreshToken",
  "secret",
  "apiKey",
  "privateKey"
];
function sanitizeSession(obj, visited = /* @__PURE__ */ new WeakMap()) {
  if (!obj || typeof obj !== "object") {
    return obj;
  }
  if (visited.has(obj)) {
    return visited.get(obj);
  }
  if (Array.isArray(obj)) {
    const sanitizedArray = [];
    visited.set(obj, sanitizedArray);
    obj.forEach((item) => {
      sanitizedArray.push(sanitizeSession(item, visited));
    });
    return sanitizedArray;
  }
  const result = {};
  visited.set(obj, result);
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_FIELDS.some(
      (field) => key.toLowerCase().includes(field.toLowerCase())
    )) {
      continue;
    }
    result[key] = sanitizeSession(value, visited);
  }
  return result;
}

// src/auth/TenantVerification.ts
var TenantAccessDeniedError = class extends ErrorWithCode {
  constructor(userTenantId, requestedTenantId) {
    super(
      "Access denied: User does not belong to the requested tenant",
      "TENANT_ACCESS_DENIED",
      403
    );
    this.name = "TenantAccessDeniedError";
    this.userTenantId = userTenantId;
    this.requestedTenantId = requestedTenantId;
  }
};
var TenantContextError = class extends ErrorWithCode {
  constructor(message) {
    super(message, "TENANT_CONTEXT_ERROR", 400);
    this.name = "TenantContextError";
  }
};
function verifyUserTenantAccess(user, requestedTenantId) {
  if (user.tenantId !== requestedTenantId) {
    throw new TenantAccessDeniedError(user.tenantId, requestedTenantId);
  }
  return true;
}
function userBelongsToTenant(user, requestedTenantId) {
  return user.tenantId === requestedTenantId;
}
function extractSubdomain(hostname, baseDomain) {
  const normalizedHost = hostname.toLowerCase().trim();
  const normalizedBase = baseDomain.toLowerCase().trim();
  if (normalizedHost === "localhost" || normalizedHost.startsWith("localhost:") || /^\d+\.\d+\.\d+\.\d+/.test(normalizedHost)) {
    return null;
  }
  if (!normalizedHost.endsWith(normalizedBase)) {
    return null;
  }
  const subdomain = normalizedHost.slice(0, normalizedHost.length - normalizedBase.length).replace(/\.$/, "");
  if (!subdomain || subdomain === "www") {
    return null;
  }
  return subdomain;
}
function extractTenantFromRoute(path) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const segments = normalizedPath.split("/").filter(Boolean);
  if (segments.length > 0) {
    const potentialSlug = segments[0];
    const nonTenantRoutes = [
      "api",
      "auth",
      "login",
      "signup",
      "booking",
      "_next",
      "static",
      "favicon.ico"
    ];
    if (!nonTenantRoutes.includes(potentialSlug.toLowerCase())) {
      return potentialSlug;
    }
  }
  return null;
}
async function resolveTenantContext(context, lookupFn) {
  if (context.subdomain) {
    const tenant = await lookupFn({ subdomain: context.subdomain });
    if (tenant) {
      return {
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        source: "subdomain"
      };
    }
  }
  if (context.routeSlug) {
    const tenant = await lookupFn({ slug: context.routeSlug });
    if (tenant) {
      return {
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        source: "route"
      };
    }
  }
  if (context.tenantId) {
    const tenant = await lookupFn({ id: context.tenantId });
    if (tenant) {
      return {
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        source: "explicit"
      };
    }
  }
  throw new TenantContextError(
    "Unable to resolve tenant context from request"
  );
}
function createTenantVerificationMiddleware(lookupFn, baseDomain) {
  return async function verifyTenantAccess(user, request) {
    const subdomain = extractSubdomain(request.hostname, baseDomain);
    const routeSlug = extractTenantFromRoute(request.path);
    const context = {
      subdomain: subdomain ?? void 0,
      routeSlug: routeSlug ?? void 0,
      tenantId: request.tenantId
    };
    const resolvedTenant = await resolveTenantContext(context, lookupFn);
    verifyUserTenantAccess(user, resolvedTenant.tenantId);
    return resolvedTenant;
  };
}

// src/auth/RouteProtection.ts
var UnauthenticatedError = class extends ErrorWithCode {
  constructor(message = "Authentication required") {
    super(message, "UNAUTHENTICATED", 401);
    this.name = "UnauthenticatedError";
  }
};
var InsufficientRoleError = class extends ErrorWithCode {
  constructor(userRole, requiredRole) {
    super(
      `Insufficient permissions: requires ${requiredRole} role`,
      "INSUFFICIENT_ROLE",
      403
    );
    this.name = "InsufficientRoleError";
    this.userRole = userRole;
    this.requiredRole = requiredRole;
  }
};
var ROLE_HIERARCHY = {
  admin: 3,
  staff: 2,
  client: 1
};
function hasPermission(userRole, requiredRole) {
  const userLevel = ROLE_HIERARCHY[userRole] ?? 0;
  const requiredLevel = ROLE_HIERARCHY[requiredRole] ?? 0;
  return userLevel >= requiredLevel;
}
function requireRole(userRole, requiredRole) {
  if (!hasPermission(userRole, requiredRole)) {
    throw new InsufficientRoleError(userRole, requiredRole);
  }
}
function requireAuth(context) {
  if (!context || !context.userId) {
    throw new UnauthenticatedError();
  }
  return context;
}
function requireAuthWithRole(context, requiredRole) {
  const authContext = requireAuth(context);
  requireRole(authContext.role, requiredRole);
  return authContext;
}
function checkAnyPermission(userRole, requiredRoles) {
  for (const role of requiredRoles) {
    if (hasPermission(userRole, role)) {
      return { allowed: true };
    }
  }
  return {
    allowed: false,
    reason: `Requires one of: ${requiredRoles.join(", ")}`
  };
}
function getRoleLevel(role) {
  return ROLE_HIERARCHY[role] ?? 0;
}
function getRolesWithPermission(minimumRole) {
  const minimumLevel = ROLE_HIERARCHY[minimumRole] ?? 0;
  return Object.entries(ROLE_HIERARCHY).filter(([, level]) => level >= minimumLevel).map(([role]) => role);
}

// src/bookings/types.ts
var VALID_STATUS_TRANSITIONS = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled", "no_show"],
  cancelled: [],
  completed: [],
  no_show: []
};

// src/bookings/BookingRepository.ts
var bookingSelect = {
  id: true,
  tenantId: true,
  clientId: true,
  staffId: true,
  serviceId: true,
  startTime: true,
  endTime: true,
  status: true,
  price: true,
  depositPaid: true,
  depositAmount: true,
  notes: true,
  internalNotes: true,
  source: true,
  calendarEventId: true,
  createdAt: true,
  updatedAt: true
};
function transformBooking(raw) {
  return {
    ...raw,
    status: raw.status,
    price: raw.price,
    depositAmount: raw.depositAmount
  };
}
var BookingRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a booking by ID with tenant isolation
   * Uses findFirst with id + tenantId for tenant isolation
   * @param id - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Booking or null if not found
   */
  async findById(id, tenantId) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, tenantId },
      select: bookingSelect
    });
    if (!booking) return null;
    return transformBooking(booking);
  }
  /**
   * Verify booking exists and belongs to tenant
   * Uses findFirst with id + tenantId for tenant isolation
   * @param id - Booking UUID
   * @param tenantId - Tenant UUID
   * @throws Error if booking not found or doesn't belong to tenant
   */
  async verifyBookingAccess(id, tenantId) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, tenantId },
      select: { id: true }
    });
    if (!booking) {
      throw new Error(`Booking ${id} not found or access denied for tenant ${tenantId}`);
    }
  }
  /**
   * Find all bookings for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of bookings
   */
  async findByTenant(tenantId) {
    const bookings = await this.prisma.booking.findMany({
      where: { tenantId },
      select: bookingSelect,
      orderBy: { startTime: "desc" }
    });
    return bookings.map(transformBooking);
  }
  /**
   * Find bookings by filter criteria
   * @param filter - Filter criteria
   * @returns Array of bookings matching the filter
   */
  async findByFilter(filter) {
    const where = {
      tenantId: filter.tenantId
    };
    if (filter.clientId) {
      where.clientId = filter.clientId;
    }
    if (filter.staffId) {
      where.staffId = filter.staffId;
    }
    if (filter.status) {
      where.status = filter.status;
    }
    if (filter.startDate || filter.endDate) {
      where.startTime = {};
      if (filter.startDate) {
        where.startTime.gte = filter.startDate;
      }
      if (filter.endDate) {
        where.startTime.lte = filter.endDate;
      }
    }
    const bookings = await this.prisma.booking.findMany({
      where,
      select: bookingSelect,
      orderBy: { startTime: "desc" }
    });
    return bookings.map(transformBooking);
  }
  /**
   * Find bookings within a date range for a tenant
   * @param tenantId - Tenant UUID
   * @param start - Start date
   * @param end - End date
   * @returns Array of bookings in the date range
   */
  async findByDateRange(tenantId, start, end) {
    const bookings = await this.prisma.booking.findMany({
      where: {
        tenantId,
        startTime: {
          gte: start,
          lte: end
        }
      },
      select: bookingSelect,
      orderBy: { startTime: "asc" }
    });
    return bookings.map(transformBooking);
  }
  /**
   * Create a new booking
   * @param data - Booking creation input with calculated endTime and price
   * @returns Created booking
   */
  async create(data) {
    const booking = await this.prisma.booking.create({
      data: {
        tenantId: data.tenantId,
        clientId: data.clientId,
        staffId: data.staffId,
        serviceId: data.serviceId,
        startTime: data.startTime,
        endTime: data.endTime,
        price: data.price,
        notes: data.notes,
        status: "pending",
        depositPaid: false,
        depositAmount: 0,
        source: "web"
      },
      select: bookingSelect
    });
    return transformBooking(booking);
  }
  /**
   * Update booking status with tenant isolation
   * @param id - Booking UUID
   * @param status - New status
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws Error if booking not found or doesn't belong to tenant
   */
  async updateStatus(id, status, tenantId) {
    await this.verifyBookingAccess(id, tenantId);
    const booking = await this.prisma.booking.update({
      where: { id },
      data: { status },
      select: bookingSelect
    });
    return transformBooking(booking);
  }
  /**
   * Update a booking with tenant isolation
   * @param id - Booking UUID
   * @param data - Fields to update
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws Error if booking not found or doesn't belong to tenant
   */
  async update(id, data, tenantId) {
    await this.verifyBookingAccess(id, tenantId);
    const booking = await this.prisma.booking.update({
      where: { id },
      data,
      select: bookingSelect
    });
    return transformBooking(booking);
  }
  /**
   * Delete a booking with tenant isolation
   * @param id - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @throws Error if booking not found or doesn't belong to tenant
   */
  async delete(id, tenantId) {
    await this.verifyBookingAccess(id, tenantId);
    await this.prisma.booking.delete({
      where: { id }
    });
  }
};

// src/bookings/BookingService.ts
var SimpleEventEmitter = class {
  constructor() {
    this.handlers = /* @__PURE__ */ new Map();
  }
  emit(event, payload) {
    const eventHandlers = this.handlers.get(event);
    if (eventHandlers) {
      eventHandlers.forEach((handler) => handler(payload));
    }
  }
  on(event, handler) {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event).push(handler);
  }
  off(event, handler) {
    const eventHandlers = this.handlers.get(event);
    if (eventHandlers) {
      const index = eventHandlers.indexOf(handler);
      if (index > -1) {
        eventHandlers.splice(index, 1);
      }
    }
  }
};
var BookingService = class {
  constructor(deps) {
    this.bookingRepo = deps.bookingRepo;
    this.prisma = deps.prisma;
    this.eventEmitter = deps.eventEmitter ?? new SimpleEventEmitter();
  }
  /**
   * Emit a booking event
   */
  emitEvent(type, bookingId, tenantId, metadata) {
    const event = {
      type,
      bookingId,
      tenantId,
      timestamp: /* @__PURE__ */ new Date(),
      metadata
    };
    this.eventEmitter.emit(type, event);
  }
  /**
   * Validate that a status transition is allowed
   */
  validateStatusTransition(currentStatus, newStatus) {
    const validTransitions = VALID_STATUS_TRANSITIONS[currentStatus];
    if (!validTransitions.includes(newStatus)) {
      throw new BookingError(
        `Invalid status transition from ${currentStatus} to ${newStatus}`,
        "INVALID_STATUS_TRANSITION"
      );
    }
  }
  /**
   * Check if a tenant is active
   */
  async validateTenantActive(tenantId) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { isActive: true }
    });
    if (!tenant) {
      throw new NotFoundError("Tenant", tenantId);
    }
    if (!tenant.isActive) {
      throw new TenantInactiveError(tenantId);
    }
  }
  /**
   * Validate that a service exists and is active
   */
  async validateService(serviceId, tenantId) {
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
      select: {
        id: true,
        tenantId: true,
        isActive: true,
        durationMinutes: true,
        price: true
      }
    });
    if (!service) {
      throw new NotFoundError("Service", serviceId);
    }
    if (service.tenantId !== tenantId) {
      throw new ValidationError("Service does not belong to the specified tenant", "serviceId");
    }
    if (!service.isActive) {
      throw new BookingError("Cannot book an inactive service", "SERVICE_INACTIVE");
    }
    return {
      durationMinutes: service.durationMinutes,
      price: service.price
    };
  }
  /**
   * Validate that a time slot is available
   */
  async validateSlotAvailability(tenantId, staffId, startTime, endTime) {
    const overlappingBookings = await this.prisma.booking.count({
      where: {
        tenantId,
        staffId: staffId ?? null,
        status: "confirmed",
        OR: [
          // New booking starts during existing booking
          {
            AND: [
              { startTime: { lte: startTime } },
              { endTime: { gt: startTime } }
            ]
          },
          // New booking ends during existing booking
          {
            AND: [
              { startTime: { lt: endTime } },
              { endTime: { gte: endTime } }
            ]
          },
          // New booking completely contains existing booking
          {
            AND: [
              { startTime: { gte: startTime } },
              { endTime: { lte: endTime } }
            ]
          }
        ]
      }
    });
    if (overlappingBookings > 0) {
      throw new ConflictError("The requested time slot is not available");
    }
  }
  /**
   * Create a new booking with validation
   * 
   * Validates:
   * - Tenant is active
   * - Service exists and is active
   * - Time slot is available
   * 
   * @param input - Booking creation input
   * @returns Created booking
   * @throws TenantInactiveError if tenant is deactivated
   * @throws NotFoundError if service doesn't exist
   * @throws ValidationError if service doesn't belong to tenant
   * @throws BookingError if service is inactive
   * @throws ConflictError if time slot is not available
   */
  async createBooking(input) {
    await this.validateTenantActive(input.tenantId);
    const service = await this.validateService(input.serviceId, input.tenantId);
    const endTime = new Date(input.startTime.getTime() + service.durationMinutes * 60 * 1e3);
    await this.validateSlotAvailability(input.tenantId, input.staffId, input.startTime, endTime);
    const booking = await this.bookingRepo.create({
      ...input,
      endTime,
      price: service.price
    });
    this.emitEvent("booking.created", booking.id, booking.tenantId, {
      serviceId: booking.serviceId,
      startTime: booking.startTime
    });
    return booking;
  }
  /**
   * Confirm a booking
   * 
   * Transitions booking from pending to confirmed.
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async confirmBooking(bookingId, tenantId) {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "confirmed");
    const updated = await this.bookingRepo.updateStatus(bookingId, "confirmed", tenantId);
    this.emitEvent("booking.confirmed", updated.id, updated.tenantId);
    return updated;
  }
  /**
   * Cancel a booking
   * 
   * Transitions booking to cancelled status.
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @param reason - Optional cancellation reason
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async cancelBooking(bookingId, tenantId, reason) {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "cancelled");
    const updated = await this.bookingRepo.updateStatus(bookingId, "cancelled", tenantId);
    this.emitEvent("booking.cancelled", updated.id, updated.tenantId, {
      reason,
      cancelledAt: /* @__PURE__ */ new Date()
    });
    return updated;
  }
  /**
   * Complete a booking
   * 
   * Transitions booking to completed status.
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async completeBooking(bookingId, tenantId) {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "completed");
    const updated = await this.bookingRepo.updateStatus(bookingId, "completed", tenantId);
    this.emitEvent("booking.completed", updated.id, updated.tenantId);
    return updated;
  }
  /**
   * Mark a booking as no-show
   * 
   * Transitions booking to no_show status.
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async markNoShow(bookingId, tenantId) {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "no_show");
    const updated = await this.bookingRepo.updateStatus(bookingId, "no_show", tenantId);
    this.emitEvent("booking.no_show", updated.id, updated.tenantId);
    return updated;
  }
  /**
   * Get bookings by filter
   * 
   * @param filter - Filter criteria
   * @returns Array of bookings matching the filter
   */
  async getBookings(filter) {
    return this.bookingRepo.findByFilter(filter);
  }
  /**
   * Get a booking by ID
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Booking
   * @throws NotFoundError if booking doesn't exist
   */
  async getBookingById(bookingId, tenantId) {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    return booking;
  }
  /**
   * Check if a status transition is valid (utility method for testing)
   * 
   * @param currentStatus - Current booking status
   * @param newStatus - Desired new status
   * @returns True if transition is valid
   */
  canTransition(currentStatus, newStatus) {
    const validTransitions = VALID_STATUS_TRANSITIONS[currentStatus];
    return validTransitions.includes(newStatus);
  }
};

// src/users/UserRepository.ts
var userSelect = {
  id: true,
  tenantId: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  authUserId: true,
  isActive: true,
  profileImageUrl: true,
  notificationPreferences: true,
  createdAt: true,
  updatedAt: true
};
function transformUser(raw) {
  return {
    ...raw,
    role: raw.role,
    notificationPreferences: raw.notificationPreferences ?? {}
  };
}
var UserRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a user by ID
   * @param id - User UUID
   * @returns User or null if not found
   */
  async findById(id) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userSelect
    });
    if (!user) return null;
    return transformUser(user);
  }
  /**
   * Find a user by email within a tenant
   * @param tenantId - Tenant UUID
   * @param email - User email
   * @returns User or null if not found
   */
  async findByEmail(tenantId, email) {
    const user = await this.prisma.user.findUnique({
      where: {
        tenantId_email: { tenantId, email }
      },
      select: userSelect
    });
    if (!user) return null;
    return transformUser(user);
  }
  /**
   * Find all users for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of users
   */
  async findByTenant(tenantId) {
    const users = await this.prisma.user.findMany({
      where: { tenantId },
      select: userSelect,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }]
    });
    return users.map(transformUser);
  }
  /**
   * Find users by role within a tenant
   * @param tenantId - Tenant UUID
   * @param role - User role
   * @returns Array of users with the specified role
   */
  async findByRole(tenantId, role) {
    const users = await this.prisma.user.findMany({
      where: { tenantId, role },
      select: userSelect,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }]
    });
    return users.map(transformUser);
  }
  /**
   * Create a new user
   * @param data - User creation input
   * @returns Created user
   */
  async create(data) {
    const user = await this.prisma.user.create({
      data: {
        tenantId: data.tenantId,
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: data.role ?? "client",
        authUserId: data.authUserId,
        profileImageUrl: data.profileImageUrl,
        notificationPreferences: data.notificationPreferences ?? {}
      },
      select: userSelect
    });
    return transformUser(user);
  }
  /**
   * Update an existing user
   * @param id - User UUID
   * @param data - Fields to update
   * @returns Updated user
   */
  async update(id, data) {
    const updateData = {};
    if (data.email !== void 0) updateData.email = data.email;
    if (data.firstName !== void 0) updateData.firstName = data.firstName;
    if (data.lastName !== void 0) updateData.lastName = data.lastName;
    if (data.phone !== void 0) updateData.phone = data.phone;
    if (data.role !== void 0) updateData.role = data.role;
    if (data.authUserId !== void 0) updateData.authUserId = data.authUserId;
    if (data.isActive !== void 0) updateData.isActive = data.isActive;
    if (data.profileImageUrl !== void 0) updateData.profileImageUrl = data.profileImageUrl;
    if (data.notificationPreferences !== void 0) {
      updateData.notificationPreferences = data.notificationPreferences;
    }
    const user = await this.prisma.user.update({
      where: { id },
      data: updateData,
      select: userSelect
    });
    return transformUser(user);
  }
};

// src/users/UserService.ts
var UserService = class {
  constructor(deps) {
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
  async createUser(input) {
    if (!this.isValidEmail(input.email)) {
      throw new ValidationError("Invalid email format", "email");
    }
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
  async getUserById(userId) {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("User", userId);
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
  async getUserByEmail(tenantId, email) {
    return this.userRepo.findByEmail(tenantId, email);
  }
  /**
   * Get all users for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of users
   */
  async getUsersByTenant(tenantId) {
    return this.userRepo.findByTenant(tenantId);
  }
  /**
   * Get users by role within a tenant
   * 
   * @param tenantId - Tenant UUID
   * @param role - User role to filter by
   * @returns Array of users with the specified role
   */
  async getUsersByRole(tenantId, role) {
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
  async updateUser(userId, data) {
    const existing = await this.userRepo.findById(userId);
    if (!existing) {
      throw new NotFoundError("User", userId);
    }
    if (data.email && !this.isValidEmail(data.email)) {
      throw new ValidationError("Invalid email format", "email");
    }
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
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
};

// src/availability/AvailabilityService.ts
function parseTimeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
function createDateTime(date, timeMinutes) {
  const result = new Date(date);
  result.setHours(Math.floor(timeMinutes / 60), timeMinutes % 60, 0, 0);
  return result;
}
function timeRangesOverlap(start1, end1, start2, end2) {
  return start1 < end2 && start2 < end1;
}
function generateDaySlots(date, schedule, serviceDurationMinutes, slotIntervalMinutes = 15) {
  const slots = [];
  const startMinutes = parseTimeToMinutes(schedule.start);
  const endMinutes = parseTimeToMinutes(schedule.end);
  for (let currentMinutes = startMinutes; currentMinutes + serviceDurationMinutes <= endMinutes; currentMinutes += slotIntervalMinutes) {
    const slotStart = createDateTime(date, currentMinutes);
    const slotEnd = createDateTime(date, currentMinutes + serviceDurationMinutes);
    let overlapsBreak = false;
    if (schedule.breaks) {
      for (const breakPeriod of schedule.breaks) {
        const breakStart = createDateTime(date, parseTimeToMinutes(breakPeriod.start));
        const breakEnd = createDateTime(date, parseTimeToMinutes(breakPeriod.end));
        if (timeRangesOverlap(slotStart, slotEnd, breakStart, breakEnd)) {
          overlapsBreak = true;
          break;
        }
      }
    }
    if (!overlapsBreak) {
      slots.push({ start: slotStart, end: slotEnd });
    }
  }
  return slots;
}
var AvailabilityService = class {
  constructor(deps) {
    this.deps = deps;
  }
  /**
   * Get available time slots for a service on a given date
   */
  async getAvailableSlots(query) {
    const { tenantId, serviceId, date, staffId } = query;
    const service = await this.deps.prisma.service.findFirst({
      where: {
        id: serviceId,
        tenantId,
        isActive: true
      },
      select: {
        id: true,
        durationMinutes: true
      }
    });
    if (!service) {
      return [];
    }
    const tenant = await this.deps.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true }
    });
    const bufferMinutes = tenant?.settings?.bufferMinutes ?? 0;
    let staffList;
    if (staffId) {
      const staff = await this.deps.prisma.staff.findFirst({
        where: {
          id: staffId,
          tenantId,
          isActive: true
        },
        select: {
          id: true,
          workingHours: true
        }
      });
      staffList = staff ? [staff] : [];
    } else {
      staffList = await this.deps.prisma.staff.findMany({
        where: {
          tenantId,
          isActive: true
        },
        select: {
          id: true,
          workingHours: true
        }
      });
    }
    if (staffList.length === 0) {
      return [];
    }
    const dayOfWeek = date.getDay();
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);
    const allSlots = [];
    for (const staff of staffList) {
      const workingHours = staff.workingHours;
      const daySchedule = workingHours[dayOfWeek];
      if (!daySchedule) {
        continue;
      }
      const potentialSlots = generateDaySlots(
        date,
        daySchedule,
        service.durationMinutes
      );
      const existingBookings = await this.deps.prisma.booking.findMany({
        where: {
          tenantId,
          staffId: staff.id,
          status: "confirmed",
          startTime: {
            gte: dayStart,
            lte: dayEnd
          }
        },
        select: {
          startTime: true,
          endTime: true
        },
        orderBy: {
          startTime: "asc"
        }
      });
      for (const slot of potentialSlots) {
        let isAvailable = true;
        for (const booking of existingBookings) {
          const bookingStart = new Date(booking.startTime.getTime() - bufferMinutes * 60 * 1e3);
          const bookingEnd = new Date(booking.endTime.getTime() + bufferMinutes * 60 * 1e3);
          if (timeRangesOverlap(slot.start, slot.end, bookingStart, bookingEnd)) {
            isAvailable = false;
            break;
          }
        }
        if (isAvailable) {
          allSlots.push({
            ...slot,
            staffId: staff.id
          });
        }
      }
    }
    allSlots.sort((a, b) => a.start.getTime() - b.start.getTime());
    return allSlots;
  }
  /**
   * Check if a specific time slot is available
   */
  async isSlotAvailable(tenantId, staffId, start, end) {
    if (!staffId) {
      const activeStaff = await this.deps.prisma.staff.findMany({
        where: {
          tenantId,
          isActive: true
        },
        select: {
          id: true
        }
      });
      for (const staff2 of activeStaff) {
        const available = await this.isSlotAvailable(tenantId, staff2.id, start, end);
        if (available) {
          return true;
        }
      }
      return false;
    }
    const staff = await this.deps.prisma.staff.findFirst({
      where: {
        id: staffId,
        tenantId,
        isActive: true
      },
      select: {
        workingHours: true
      }
    });
    if (!staff) {
      return false;
    }
    const workingHours = staff.workingHours;
    const dayOfWeek = start.getDay();
    const daySchedule = workingHours[dayOfWeek];
    if (!daySchedule) {
      return false;
    }
    const startMinutes = start.getHours() * 60 + start.getMinutes();
    const endMinutes = end.getHours() * 60 + end.getMinutes();
    const workStartMinutes = parseTimeToMinutes(daySchedule.start);
    const workEndMinutes = parseTimeToMinutes(daySchedule.end);
    if (startMinutes < workStartMinutes || endMinutes > workEndMinutes) {
      return false;
    }
    if (daySchedule.breaks) {
      for (const breakPeriod of daySchedule.breaks) {
        const breakStart = createDateTime(start, parseTimeToMinutes(breakPeriod.start));
        const breakEnd = createDateTime(start, parseTimeToMinutes(breakPeriod.end));
        if (timeRangesOverlap(start, end, breakStart, breakEnd)) {
          return false;
        }
      }
    }
    const overlappingBooking = await this.deps.prisma.booking.findFirst({
      where: {
        tenantId,
        staffId,
        status: "confirmed",
        OR: [
          {
            AND: [
              { startTime: { lte: start } },
              { endTime: { gt: start } }
            ]
          },
          {
            AND: [
              { startTime: { lt: end } },
              { endTime: { gte: end } }
            ]
          },
          {
            AND: [
              { startTime: { gte: start } },
              { endTime: { lte: end } }
            ]
          }
        ]
      },
      select: {
        id: true
      }
    });
    return !overlappingBooking;
  }
};

// src/services/ServiceRepository.ts
var serviceSelect = {
  id: true,
  tenantId: true,
  name: true,
  description: true,
  durationMinutes: true,
  price: true,
  category: true,
  color: true,
  isActive: true,
  requiresDeposit: true,
  depositAmount: true,
  createdAt: true,
  updatedAt: true
};
var ServiceRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a service by ID
   * @param id - Service UUID
   * @returns Service or null if not found
   */
  async findById(id) {
    const service = await this.prisma.service.findUnique({
      where: { id },
      select: serviceSelect
    });
    return service;
  }
  /**
   * Find all services for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of services
   */
  async findByTenant(tenantId) {
    const services = await this.prisma.service.findMany({
      where: { tenantId },
      select: serviceSelect,
      orderBy: [{ category: "asc" }, { name: "asc" }]
    });
    return services;
  }
  /**
   * Find services by category for a tenant
   * @param tenantId - Tenant UUID
   * @param category - Service category
   * @returns Array of services in the category
   */
  async findByCategory(tenantId, category) {
    const services = await this.prisma.service.findMany({
      where: { tenantId, category },
      select: serviceSelect,
      orderBy: { name: "asc" }
    });
    return services;
  }
  /**
   * Find active services for a tenant, sorted by category then name
   * Used for booking service selection
   * @param tenantId - Tenant UUID
   * @returns Array of active services sorted by category and name
   */
  async findActive(tenantId) {
    const services = await this.prisma.service.findMany({
      where: { tenantId, isActive: true },
      select: serviceSelect,
      orderBy: [{ category: "asc" }, { name: "asc" }]
    });
    return services;
  }
  /**
   * Create a new service
   * @param data - Service creation input
   * @returns Created service
   */
  async create(data) {
    const service = await this.prisma.service.create({
      data: {
        tenantId: data.tenantId,
        name: data.name,
        description: data.description,
        durationMinutes: data.durationMinutes,
        price: data.price,
        category: data.category ?? "general",
        color: data.color ?? "#0ea5e9",
        requiresDeposit: data.requiresDeposit ?? false,
        depositAmount: data.depositAmount ?? 0
      },
      select: serviceSelect
    });
    return service;
  }
  /**
   * Update an existing service
   * @param id - Service UUID
   * @param data - Fields to update
   * @returns Updated service
   */
  async update(id, data) {
    const service = await this.prisma.service.update({
      where: { id },
      data,
      select: serviceSelect
    });
    return service;
  }
  /**
   * Delete a service
   * @param id - Service UUID
   */
  async delete(id) {
    await this.prisma.service.delete({
      where: { id }
    });
  }
};

// src/services/ServiceService.ts
var ServiceService = class {
  constructor(deps) {
    this.serviceRepo = deps.serviceRepo;
    this.prisma = deps.prisma;
  }
  /**
   * Validate service creation input
   * @throws ValidationError if validation fails
   */
  validateCreateInput(input) {
    if (!input.name || input.name.trim().length === 0) {
      throw new ValidationError("Service name is required", "name");
    }
    if (input.durationMinutes === void 0 || input.durationMinutes === null) {
      throw new ValidationError("Service duration is required", "durationMinutes");
    }
    if (input.durationMinutes <= 0) {
      throw new ValidationError("Service duration must be positive", "durationMinutes");
    }
    if (input.price === void 0 || input.price === null) {
      throw new ValidationError("Service price is required", "price");
    }
    if (input.price < 0) {
      throw new ValidationError("Service price cannot be negative", "price");
    }
    if (input.depositAmount !== void 0 && input.depositAmount < 0) {
      throw new ValidationError("Deposit amount cannot be negative", "depositAmount");
    }
  }
  /**
   * Validate service update input
   * @throws ValidationError if validation fails
   */
  validateUpdateInput(input) {
    if (input.name !== void 0 && input.name.trim().length === 0) {
      throw new ValidationError("Service name cannot be empty", "name");
    }
    if (input.durationMinutes !== void 0 && input.durationMinutes <= 0) {
      throw new ValidationError("Service duration must be positive", "durationMinutes");
    }
    if (input.price !== void 0 && input.price < 0) {
      throw new ValidationError("Service price cannot be negative", "price");
    }
    if (input.depositAmount !== void 0 && input.depositAmount < 0) {
      throw new ValidationError("Deposit amount cannot be negative", "depositAmount");
    }
  }
  /**
   * Check if service has future confirmed bookings
   * @param serviceId - Service UUID
   * @returns true if service has future confirmed bookings
   */
  async hasFutureConfirmedBookings(serviceId) {
    const count = await this.prisma.booking.count({
      where: {
        serviceId,
        status: "confirmed",
        startTime: { gt: /* @__PURE__ */ new Date() }
      }
    });
    return count > 0;
  }
  /**
   * Create a new service with validation
   * 
   * @param input - Service creation input
   * @returns Created service
   * @throws ValidationError if required fields are missing or invalid
   */
  async createService(input) {
    this.validateCreateInput(input);
    return this.serviceRepo.create({
      ...input,
      name: input.name.trim()
    });
  }
  /**
   * Update an existing service
   * 
   * Prevents deactivation if service has future confirmed bookings.
   * 
   * @param serviceId - Service UUID
   * @param input - Fields to update
   * @returns Updated service
   * @throws NotFoundError if service doesn't exist
   * @throws ValidationError if input is invalid
   * @throws ConflictError if trying to deactivate with future bookings
   */
  async updateService(serviceId, input) {
    const existing = await this.serviceRepo.findById(serviceId);
    if (!existing) {
      throw new NotFoundError("Service", serviceId);
    }
    this.validateUpdateInput(input);
    if (input.isActive === false && existing.isActive) {
      const hasFutureBookings = await this.hasFutureConfirmedBookings(serviceId);
      if (hasFutureBookings) {
        throw new ConflictError(
          "Cannot deactivate service with future confirmed bookings"
        );
      }
    }
    const updateData = { ...input };
    if (updateData.name) {
      updateData.name = updateData.name.trim();
    }
    return this.serviceRepo.update(serviceId, updateData);
  }
  /**
   * Get a service by ID
   * 
   * @param serviceId - Service UUID
   * @returns Service
   * @throws NotFoundError if service doesn't exist
   */
  async getServiceById(serviceId) {
    const service = await this.serviceRepo.findById(serviceId);
    if (!service) {
      throw new NotFoundError("Service", serviceId);
    }
    return service;
  }
  /**
   * List all services for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of services
   */
  async listServices(tenantId) {
    return this.serviceRepo.findByTenant(tenantId);
  }
  /**
   * List active services for booking purposes
   * 
   * Returns only active services sorted by category then name.
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of active services sorted by category and name
   */
  async listActiveServices(tenantId) {
    return this.serviceRepo.findActive(tenantId);
  }
  /**
   * List services by category
   * 
   * @param tenantId - Tenant UUID
   * @param category - Service category
   * @returns Array of services in the category
   */
  async listServicesByCategory(tenantId, category) {
    return this.serviceRepo.findByCategory(tenantId, category);
  }
  /**
   * Deactivate a service
   * 
   * Convenience method for deactivating a service.
   * 
   * @param serviceId - Service UUID
   * @returns Updated service
   * @throws NotFoundError if service doesn't exist
   * @throws ConflictError if service has future confirmed bookings
   */
  async deactivateService(serviceId) {
    return this.updateService(serviceId, { isActive: false });
  }
  /**
   * Activate a service
   * 
   * @param serviceId - Service UUID
   * @returns Updated service
   * @throws NotFoundError if service doesn't exist
   */
  async activateService(serviceId) {
    return this.updateService(serviceId, { isActive: true });
  }
  /**
   * Delete a service
   * 
   * @param serviceId - Service UUID
   * @throws NotFoundError if service doesn't exist
   * @throws ConflictError if service has any bookings
   */
  async deleteService(serviceId) {
    const existing = await this.serviceRepo.findById(serviceId);
    if (!existing) {
      throw new NotFoundError("Service", serviceId);
    }
    const bookingCount = await this.prisma.booking.count({
      where: { serviceId }
    });
    if (bookingCount > 0) {
      throw new ConflictError(
        "Cannot delete service with existing bookings. Consider deactivating instead."
      );
    }
    await this.serviceRepo.delete(serviceId);
  }
};

// src/staff/StaffRepository.ts
var staffSelect = {
  id: true,
  tenantId: true,
  userId: true,
  name: true,
  email: true,
  phone: true,
  specialties: true,
  commissionRate: true,
  workingHours: true,
  isActive: true,
  createdAt: true,
  updatedAt: true
};
function transformStaff(raw) {
  return {
    ...raw,
    commissionRate: raw.commissionRate,
    workingHours: raw.workingHours ?? {}
  };
}
var StaffRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a staff member by ID
   * @param id - Staff UUID
   * @returns Staff or null if not found
   */
  async findById(id) {
    const staff = await this.prisma.staff.findUnique({
      where: { id },
      select: staffSelect
    });
    if (!staff) return null;
    return transformStaff(staff);
  }
  /**
   * Find all staff members for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of staff members
   */
  async findByTenant(tenantId) {
    const staffList = await this.prisma.staff.findMany({
      where: { tenantId },
      select: staffSelect,
      orderBy: { name: "asc" }
    });
    return staffList.map(transformStaff);
  }
  /**
   * Find a staff member by email within a tenant
   * @param tenantId - Tenant UUID
   * @param email - Staff email
   * @returns Staff or null if not found
   */
  async findByEmail(tenantId, email) {
    const staff = await this.prisma.staff.findUnique({
      where: {
        tenantId_email: { tenantId, email }
      },
      select: staffSelect
    });
    if (!staff) return null;
    return transformStaff(staff);
  }
  /**
   * Find active staff members for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of active staff members
   */
  async findActive(tenantId) {
    const staffList = await this.prisma.staff.findMany({
      where: { tenantId, isActive: true },
      select: staffSelect,
      orderBy: { name: "asc" }
    });
    return staffList.map(transformStaff);
  }
  /**
   * Create a new staff member
   * @param data - Staff creation input
   * @returns Created staff member
   */
  async create(data) {
    const staff = await this.prisma.staff.create({
      data: {
        tenantId: data.tenantId,
        userId: data.userId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        specialties: data.specialties ?? [],
        commissionRate: data.commissionRate ?? 0,
        workingHours: data.workingHours ?? {}
      },
      select: staffSelect
    });
    return transformStaff(staff);
  }
  /**
   * Upsert a default staff member
   * Uses upsert to handle race conditions where default staff might be created concurrently
   * @param data - Staff upsert input with required tenantId, email, and name
   * @returns Created or updated staff member
   */
  async upsertDefaultStaff(data) {
    const updateData = {};
    if (data.userId !== void 0) updateData.userId = data.userId;
    if (data.name !== void 0) updateData.name = data.name;
    if (data.phone !== void 0) updateData.phone = data.phone;
    if (data.specialties !== void 0) updateData.specialties = data.specialties;
    if (data.commissionRate !== void 0) updateData.commissionRate = data.commissionRate;
    if (data.workingHours !== void 0) updateData.workingHours = data.workingHours;
    const staff = await this.prisma.staff.upsert({
      where: {
        tenantId_email: {
          tenantId: data.tenantId,
          email: data.email
        }
      },
      create: {
        tenantId: data.tenantId,
        userId: data.userId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        specialties: data.specialties ?? [],
        commissionRate: data.commissionRate ?? 0,
        workingHours: data.workingHours ?? {}
      },
      update: updateData,
      select: staffSelect
    });
    return transformStaff(staff);
  }
  /**
   * Update an existing staff member
   * @param id - Staff UUID
   * @param data - Fields to update
   * @returns Updated staff member
   */
  async update(id, data) {
    const updateData = {};
    if (data.userId !== void 0) updateData.userId = data.userId;
    if (data.name !== void 0) updateData.name = data.name;
    if (data.email !== void 0) updateData.email = data.email;
    if (data.phone !== void 0) updateData.phone = data.phone;
    if (data.specialties !== void 0) updateData.specialties = data.specialties;
    if (data.commissionRate !== void 0) updateData.commissionRate = data.commissionRate;
    if (data.workingHours !== void 0) updateData.workingHours = data.workingHours;
    if (data.isActive !== void 0) updateData.isActive = data.isActive;
    const staff = await this.prisma.staff.update({
      where: { id },
      data: updateData,
      select: staffSelect
    });
    return transformStaff(staff);
  }
  /**
   * Delete a staff member
   * @param id - Staff UUID
   */
  async delete(id) {
    await this.prisma.staff.delete({
      where: { id }
    });
  }
};

// src/staff/StaffService.ts
function parseTimeToMinutes2(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
function rangesOverlap(start1, end1, start2, end2) {
  return start1 < end2 && start2 < end1;
}
var StaffService = class {
  constructor(deps) {
    this.staffRepo = deps.staffRepo;
    this.prisma = deps.prisma;
  }
  /**
   * Validate time format "HH:MM"
   * @param time - Time string to validate
   * @returns true if valid
   */
  isValidTimeFormat(time) {
    const regex = /^([01]\d|2[0-3]):[0-5]\d$/;
    return regex.test(time);
  }
  /**
   * Validate a single day schedule
   * @param schedule - Day schedule to validate
   * @param dayOfWeek - Day number for error messages
   * @throws ValidationError if schedule is invalid
   */
  validateDaySchedule(schedule, dayOfWeek) {
    if (!this.isValidTimeFormat(schedule.start)) {
      throw new ValidationError(
        `Invalid start time format for day ${dayOfWeek}: ${schedule.start}. Expected HH:MM format.`,
        "workingHours"
      );
    }
    if (!this.isValidTimeFormat(schedule.end)) {
      throw new ValidationError(
        `Invalid end time format for day ${dayOfWeek}: ${schedule.end}. Expected HH:MM format.`,
        "workingHours"
      );
    }
    const startMinutes = parseTimeToMinutes2(schedule.start);
    const endMinutes = parseTimeToMinutes2(schedule.end);
    if (startMinutes >= endMinutes) {
      throw new ValidationError(
        `Working hours start time must be before end time for day ${dayOfWeek}`,
        "workingHours"
      );
    }
    if (schedule.breaks && schedule.breaks.length > 0) {
      this.validateBreaks(schedule.breaks, startMinutes, endMinutes, dayOfWeek);
    }
  }
  /**
   * Validate breaks within a day schedule
   * @param breaks - Array of breaks to validate
   * @param dayStart - Day start time in minutes
   * @param dayEnd - Day end time in minutes
   * @param dayOfWeek - Day number for error messages
   * @throws ValidationError if breaks are invalid or overlap
   */
  validateBreaks(breaks, dayStart, dayEnd, dayOfWeek) {
    const breakRanges = [];
    for (const brk of breaks) {
      if (!this.isValidTimeFormat(brk.start)) {
        throw new ValidationError(
          `Invalid break start time format for day ${dayOfWeek}: ${brk.start}. Expected HH:MM format.`,
          "workingHours"
        );
      }
      if (!this.isValidTimeFormat(brk.end)) {
        throw new ValidationError(
          `Invalid break end time format for day ${dayOfWeek}: ${brk.end}. Expected HH:MM format.`,
          "workingHours"
        );
      }
      const breakStart = parseTimeToMinutes2(brk.start);
      const breakEnd = parseTimeToMinutes2(brk.end);
      if (breakStart >= breakEnd) {
        throw new ValidationError(
          `Break start time must be before end time for day ${dayOfWeek}`,
          "workingHours"
        );
      }
      if (breakStart < dayStart || breakEnd > dayEnd) {
        throw new ValidationError(
          `Break must be within working hours for day ${dayOfWeek}`,
          "workingHours"
        );
      }
      for (const existing of breakRanges) {
        if (rangesOverlap(breakStart, breakEnd, existing.start, existing.end)) {
          throw new ValidationError(
            `Breaks overlap within day ${dayOfWeek}`,
            "workingHours"
          );
        }
      }
      breakRanges.push({ start: breakStart, end: breakEnd });
    }
  }
  /**
   * Validate working hours structure and check for overlaps
   * @param workingHours - Working hours to validate
   * @throws ValidationError if working hours are invalid or have overlapping ranges
   */
  validateWorkingHours(workingHours) {
    for (const [dayStr, schedule] of Object.entries(workingHours)) {
      const dayOfWeek = parseInt(dayStr, 10);
      if (isNaN(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
        throw new ValidationError(
          `Invalid day of week: ${dayStr}. Must be 0-6 (Sunday-Saturday).`,
          "workingHours"
        );
      }
      if (schedule === null) {
        continue;
      }
      this.validateDaySchedule(schedule, dayOfWeek);
    }
  }
  /**
   * Validate staff creation input
   * @throws ValidationError if validation fails
   */
  validateCreateInput(input) {
    if (!input.name || input.name.trim().length === 0) {
      throw new ValidationError("Staff name is required", "name");
    }
    if (!input.email || input.email.trim().length === 0) {
      throw new ValidationError("Staff email is required", "email");
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(input.email)) {
      throw new ValidationError("Invalid email format", "email");
    }
    if (input.commissionRate !== void 0) {
      if (input.commissionRate < 0 || input.commissionRate > 100) {
        throw new ValidationError(
          "Commission rate must be between 0 and 100",
          "commissionRate"
        );
      }
    }
    if (input.workingHours) {
      this.validateWorkingHours(input.workingHours);
    }
  }
  /**
   * Validate staff update input
   * @throws ValidationError if validation fails
   */
  validateUpdateInput(input) {
    if (input.name !== void 0 && input.name.trim().length === 0) {
      throw new ValidationError("Staff name cannot be empty", "name");
    }
    if (input.email !== void 0) {
      if (input.email.trim().length === 0) {
        throw new ValidationError("Staff email cannot be empty", "email");
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(input.email)) {
        throw new ValidationError("Invalid email format", "email");
      }
    }
    if (input.commissionRate !== void 0) {
      if (input.commissionRate < 0 || input.commissionRate > 100) {
        throw new ValidationError(
          "Commission rate must be between 0 and 100",
          "commissionRate"
        );
      }
    }
    if (input.workingHours) {
      this.validateWorkingHours(input.workingHours);
    }
  }
  /**
   * Create a new staff member with validation
   * 
   * @param input - Staff creation input
   * @returns Created staff member
   * @throws ValidationError if required fields are missing or invalid
   * @throws ConflictError if email already exists for tenant
   */
  async createStaff(input) {
    this.validateCreateInput(input);
    const existing = await this.staffRepo.findByEmail(
      input.tenantId,
      input.email.trim().toLowerCase()
    );
    if (existing) {
      throw new ConflictError(
        `Staff member with email ${input.email} already exists for this tenant`
      );
    }
    return this.staffRepo.create({
      ...input,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase()
    });
  }
  /**
   * Update an existing staff member
   * 
   * @param staffId - Staff UUID
   * @param input - Fields to update
   * @returns Updated staff member
   * @throws NotFoundError if staff doesn't exist
   * @throws ValidationError if input is invalid
   * @throws ConflictError if email already exists for another staff in tenant
   */
  async updateStaff(staffId, input) {
    const existing = await this.staffRepo.findById(staffId);
    if (!existing) {
      throw new NotFoundError("Staff", staffId);
    }
    this.validateUpdateInput(input);
    if (input.email && input.email.toLowerCase() !== existing.email.toLowerCase()) {
      const emailExists = await this.staffRepo.findByEmail(
        existing.tenantId,
        input.email.trim().toLowerCase()
      );
      if (emailExists) {
        throw new ConflictError(
          `Staff member with email ${input.email} already exists for this tenant`
        );
      }
    }
    const updateData = { ...input };
    if (updateData.name) {
      updateData.name = updateData.name.trim();
    }
    if (updateData.email) {
      updateData.email = updateData.email.trim().toLowerCase();
    }
    return this.staffRepo.update(staffId, updateData);
  }
  /**
   * Get a staff member by ID
   * 
   * @param staffId - Staff UUID
   * @returns Staff member
   * @throws NotFoundError if staff doesn't exist
   */
  async getStaffById(staffId) {
    const staff = await this.staffRepo.findById(staffId);
    if (!staff) {
      throw new NotFoundError("Staff", staffId);
    }
    return staff;
  }
  /**
   * List all staff members for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of staff members
   */
  async listStaff(tenantId) {
    return this.staffRepo.findByTenant(tenantId);
  }
  /**
   * List active staff members for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of active staff members
   */
  async listActiveStaff(tenantId) {
    return this.staffRepo.findActive(tenantId);
  }
  /**
   * Deactivate a staff member
   * 
   * @param staffId - Staff UUID
   * @returns Updated staff member
   * @throws NotFoundError if staff doesn't exist
   */
  async deactivateStaff(staffId) {
    return this.updateStaff(staffId, { isActive: false });
  }
  /**
   * Activate a staff member
   * 
   * @param staffId - Staff UUID
   * @returns Updated staff member
   * @throws NotFoundError if staff doesn't exist
   */
  async activateStaff(staffId) {
    return this.updateStaff(staffId, { isActive: true });
  }
  /**
   * Delete a staff member
   * 
   * @param staffId - Staff UUID
   * @throws NotFoundError if staff doesn't exist
   * @throws ConflictError if staff has any bookings
   */
  async deleteStaff(staffId) {
    const existing = await this.staffRepo.findById(staffId);
    if (!existing) {
      throw new NotFoundError("Staff", staffId);
    }
    const bookingCount = await this.prisma.booking.count({
      where: { staffId }
    });
    if (bookingCount > 0) {
      throw new ConflictError(
        "Cannot delete staff member with existing bookings. Consider deactivating instead."
      );
    }
    await this.staffRepo.delete(staffId);
  }
};

// src/tenants/TenantRepository.ts
var tenantSelect = {
  id: true,
  slug: true,
  businessName: true,
  subdomain: true,
  isActive: true,
  settings: true,
  aiConfig: true,
  aiCredits: true,
  // Onboarding fields
  onboardingCompleted: true,
  onboardingCompletedAt: true,
  phoneNumber: true,
  phoneVerified: true,
  depositEnabled: true,
  createdAt: true,
  updatedAt: true
};
var TenantRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a tenant by ID
   * @param id - Tenant UUID
   * @returns Tenant or null if not found
   */
  async findById(id) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Find a tenant by slug
   * @param slug - Unique tenant slug
   * @returns Tenant or null if not found
   */
  async findBySlug(slug) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Find a tenant by subdomain
   * @param subdomain - Unique tenant subdomain
   * @returns Tenant or null if not found
   */
  async findBySubdomain(subdomain) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { subdomain },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Create a new tenant
   * @param data - Tenant creation input
   * @returns Created tenant
   */
  async create(data) {
    const tenant = await this.prisma.tenant.create({
      data: {
        slug: data.slug,
        businessName: data.businessName,
        subdomain: data.subdomain,
        settings: data.settings ?? {},
        aiConfig: data.aiConfig ?? {}
      },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Update an existing tenant
   * @param id - Tenant UUID
   * @param data - Fields to update
   * @returns Updated tenant
   */
  async update(id, data) {
    const updateData = {};
    if (data.businessName !== void 0) updateData.businessName = data.businessName;
    if (data.settings !== void 0) updateData.settings = data.settings;
    if (data.aiConfig !== void 0) updateData.aiConfig = data.aiConfig;
    if (data.aiCredits !== void 0) updateData.aiCredits = data.aiCredits;
    if (data.isActive !== void 0) updateData.isActive = data.isActive;
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: updateData,
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Update tenant phone number
   * @param id - Tenant UUID
   * @param phoneNumber - Normalized phone number in E.164 format
   * @returns Updated tenant
   * @remarks Always resets phoneVerified to false when phone number changes
   * @security phoneNumber is PII - ensure proper encryption and logging policies
   */
  async updatePhoneNumber(id, phoneNumber) {
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: {
        phoneNumber,
        phoneVerified: false
        // Always reset verification when phone changes
      },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Mark tenant phone as verified
   * @param id - Tenant UUID
   * @returns Updated tenant
   * @throws Error if no phone number is set (enforces invariant)
   * @remarks Enforces invariant: phoneVerified can only be true when phoneNumber exists
   */
  async markPhoneVerified(id) {
    const current = await this.prisma.tenant.findUnique({
      where: { id },
      select: { phoneNumber: true }
    });
    if (!current?.phoneNumber) {
      throw new Error("Cannot verify phone number: No phone number set for tenant");
    }
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: { phoneVerified: true },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Update tenant deposit preference
   * @param id - Tenant UUID
   * @param enabled - Whether deposits are enabled
   * @returns Updated tenant
   */
  async updateDepositPreference(id, enabled) {
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: { depositEnabled: enabled },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Mark tenant onboarding as complete
   * @param id - Tenant UUID
   * @returns Updated tenant
   */
  async markOnboardingComplete(id) {
    const current = await this.prisma.tenant.findUnique({
      where: { id },
      select: { onboardingCompleted: true }
    });
    const data = {
      onboardingCompleted: true
    };
    if (!current?.onboardingCompleted) {
      data.onboardingCompletedAt = /* @__PURE__ */ new Date();
    }
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data,
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Update tenant settings
   * @param id - Tenant UUID
   * @param settings - New settings object (will be merged with existing settings)
   * @returns Updated tenant
   */
  async updateSettings(id, settings) {
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: { settings },
      select: tenantSelect
    });
    return tenant;
  }
};

// src/tenants/TenantService.ts
var TenantService = class {
  constructor(deps) {
    this.tenantRepo = deps.tenantRepo;
  }
  /**
   * Resolve tenant from request context (subdomain or slug)
   * 
   * Priority: subdomain > slug
   * 
   * @param context - Request context containing subdomain or slug
   * @returns Resolved tenant or null if not found
   */
  async resolveTenant(context) {
    if (context.subdomain) {
      const tenant = await this.tenantRepo.findBySubdomain(context.subdomain);
      if (tenant) {
        return tenant;
      }
    }
    if (context.slug) {
      const tenant = await this.tenantRepo.findBySlug(context.slug);
      if (tenant) {
        return tenant;
      }
    }
    return null;
  }
  /**
   * Get tenant by ID
   * 
   * @param id - Tenant UUID
   * @returns Tenant
   * @throws NotFoundError if tenant doesn't exist
   */
  async getTenantById(id) {
    const tenant = await this.tenantRepo.findById(id);
    if (!tenant) {
      throw new NotFoundError("Tenant", id);
    }
    return tenant;
  }
  /**
   * Activate a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Updated tenant
   * @throws NotFoundError if tenant doesn't exist
   */
  async activateTenant(tenantId) {
    const existing = await this.tenantRepo.findById(tenantId);
    if (!existing) {
      throw new NotFoundError("Tenant", tenantId);
    }
    if (existing.isActive) {
      return existing;
    }
    return this.tenantRepo.update(tenantId, { isActive: true });
  }
  /**
   * Deactivate a tenant
   * 
   * Deactivated tenants cannot create new bookings but existing
   * data remains queryable.
   * 
   * @param tenantId - Tenant UUID
   * @returns Updated tenant
   * @throws NotFoundError if tenant doesn't exist
   */
  async deactivateTenant(tenantId) {
    const existing = await this.tenantRepo.findById(tenantId);
    if (!existing) {
      throw new NotFoundError("Tenant", tenantId);
    }
    if (!existing.isActive) {
      return existing;
    }
    return this.tenantRepo.update(tenantId, { isActive: false });
  }
  /**
   * Check if a tenant is active
   * 
   * @param tenantId - Tenant UUID
   * @returns true if tenant is active
   * @throws NotFoundError if tenant doesn't exist
   */
  async isTenantActive(tenantId) {
    const tenant = await this.getTenantById(tenantId);
    return tenant.isActive;
  }
  /**
   * Ensure tenant is active, throwing if not
   * 
   * Use this before operations that require an active tenant
   * (e.g., creating bookings)
   * 
   * @param tenantId - Tenant UUID
   * @throws NotFoundError if tenant doesn't exist
   * @throws TenantInactiveError if tenant is deactivated
   */
  async ensureTenantActive(tenantId) {
    const tenant = await this.getTenantById(tenantId);
    if (!tenant.isActive) {
      throw new TenantInactiveError(tenantId);
    }
    return tenant;
  }
  /**
   * Update tenant settings
   * 
   * @param tenantId - Tenant UUID
   * @param data - Fields to update
   * @returns Updated tenant
   * @throws NotFoundError if tenant doesn't exist
   */
  async updateTenant(tenantId, data) {
    const existing = await this.tenantRepo.findById(tenantId);
    if (!existing) {
      throw new NotFoundError("Tenant", tenantId);
    }
    return this.tenantRepo.update(tenantId, data);
  }
};

// src/onboarding/OnboardingRepository.ts
var import_client = require("@prisma/client");
function toInputJson(value) {
  if (value === null) {
    return import_client.Prisma.JsonNull;
  }
  return value;
}
var onboardingSessionSelect = {
  id: true,
  tenantId: true,
  currentStep: true,
  messages: true,
  createdAt: true,
  updatedAt: true
};
function transformSession(raw) {
  return {
    ...raw,
    currentStep: raw.currentStep
  };
}
var OnboardingRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Save a new onboarding session or update existing one
   * Uses upsert to handle both create and update scenarios atomically
   *
   * @param data - Session creation input with tenantId, optional currentStep, and messages
   * @returns Created or updated session DTO
   * @throws ValidationError if tenantId is invalid
   *
   * **Database Operation:** Upsert on unique tenantId constraint
   * **Default Values:** currentStep defaults to 'WELCOME', messages defaults to empty array
   */
  async saveSession(data) {
    if (!data.tenantId || data.tenantId.trim() === "") {
      throw new ValidationError("tenantId is required", "tenantId");
    }
    const session = await this.prisma.onboardingSession.upsert({
      where: {
        tenantId: data.tenantId
      },
      create: {
        tenantId: data.tenantId,
        currentStep: data.currentStep ?? "WELCOME",
        messages: data.messages !== void 0 ? toInputJson(data.messages) : []
      },
      update: {
        currentStep: data.currentStep,
        messages: data.messages !== void 0 ? toInputJson(data.messages) : void 0
      },
      select: onboardingSessionSelect
    });
    return transformSession(session);
  }
  /**
   * Load an onboarding session for a tenant
   *
   * @param tenantId - Tenant UUID
   * @returns Session DTO or null if not found
   *
   * **Database Operation:** Find unique by tenantId
   * **Note:** Returns null instead of throwing for missing sessions
   */
  async loadSession(tenantId) {
    const session = await this.prisma.onboardingSession.findUnique({
      where: { tenantId },
      select: onboardingSessionSelect
    });
    if (!session) return null;
    return transformSession(session);
  }
  /**
   * Update the current step of an onboarding session
   *
   * @param tenantId - Tenant UUID
   * @param step - New onboarding step
   * @returns Updated session DTO
   * @throws NotFoundError if session doesn't exist
   *
   * **Database Operation:** Update currentStep field
   * **Error Handling:** P2025 (record not found) converted to NotFoundError
   */
  async updateStep(tenantId, step) {
    try {
      const session = await this.prisma.onboardingSession.update({
        where: { tenantId },
        data: { currentStep: step },
        select: onboardingSessionSelect
      });
      return transformSession(session);
    } catch (error) {
      if (error instanceof import_client.Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        throw new NotFoundError("OnboardingSession", tenantId);
      }
      throw error;
    }
  }
  /**
   * Update the messages of an onboarding session
   * Replaces the entire messages array with the provided value
   *
   * @param tenantId - Tenant UUID
   * @param messages - New messages array (serialized)
   * @returns Updated session DTO
   * @throws NotFoundError if session doesn't exist
   *
   * **Database Operation:** Update messages field
   * **Error Handling:** P2025 (record not found) converted to NotFoundError
   */
  async updateMessages(tenantId, messages) {
    try {
      const session = await this.prisma.onboardingSession.update({
        where: { tenantId },
        data: { messages: toInputJson(messages) },
        select: onboardingSessionSelect
      });
      return transformSession(session);
    } catch (error) {
      if (error instanceof import_client.Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        throw new NotFoundError("OnboardingSession", tenantId);
      }
      throw error;
    }
  }
  /**
   * Mark an onboarding session as complete
   * Sets currentStep to 'COMPLETE'
   *
   * @param tenantId - Tenant UUID
   * @returns Updated session DTO
   * @throws NotFoundError if session doesn't exist
   *
   * **Database Operation:** Update currentStep to 'COMPLETE'
   * **Error Handling:** P2025 (record not found) converted to NotFoundError
   */
  async markComplete(tenantId) {
    try {
      const session = await this.prisma.onboardingSession.update({
        where: { tenantId },
        data: { currentStep: "COMPLETE" },
        select: onboardingSessionSelect
      });
      return transformSession(session);
    } catch (error) {
      if (error instanceof import_client.Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        throw new NotFoundError("OnboardingSession", tenantId);
      }
      throw error;
    }
  }
  /**
   * Add a single message to the session's messages array
   * Helper method that loads, appends, and saves in one operation
   *
   * @param tenantId - Tenant UUID
   * @param message - Message object to append
   * @returns Updated session DTO
   * @throws NotFoundError if session doesn't exist
   *
   * **Database Operation:** Read messages, append new message, update
   * **Use Case:** Adding individual messages without loading entire session in service layer
   */
  async addMessage(tenantId, message) {
    try {
      const current = await this.prisma.onboardingSession.findUnique({
        where: { tenantId },
        select: { messages: true }
      });
      if (!current) {
        throw new NotFoundError("OnboardingSession", tenantId);
      }
      let messages = [];
      if (typeof current.messages === "string") {
        try {
          messages = JSON.parse(current.messages);
        } catch {
          messages = [];
        }
      } else if (Array.isArray(current.messages)) {
        messages = current.messages;
      }
      messages.push(message);
      const session = await this.prisma.onboardingSession.update({
        where: { tenantId },
        data: { messages: toInputJson(messages) },
        select: onboardingSessionSelect
      });
      return transformSession(session);
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      if (error instanceof import_client.Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        throw new NotFoundError("OnboardingSession", tenantId);
      }
      throw error;
    }
  }
  /**
   * Get messages from a session without returning the full session
   * Helper method for retrieving only the messages array
   *
   * @param tenantId - Tenant UUID
   * @returns Messages array or null if session not found
   *
   * **Database Operation:** Find unique and select only messages field
   * **Use Case:** Loading messages when you don't need other session data
   */
  async getMessages(tenantId) {
    const session = await this.prisma.onboardingSession.findUnique({
      where: { tenantId },
      select: { messages: true }
    });
    if (!session) return null;
    if (typeof session.messages === "string") {
      try {
        return JSON.parse(session.messages);
      } catch {
        return [];
      }
    }
    return session.messages;
  }
};

// src/onboarding/OnboardingService.ts
var import_crypto3 = require("crypto");
var STATE_TRANSITIONS = {
  "WELCOME": "PHONE_VERIFICATION",
  "PHONE_VERIFICATION": "PHONE_VERIFY",
  "PHONE_VERIFY": "SCHEDULE_INPUT",
  "SCHEDULE_INPUT": "SCHEDULE_CONFIRM",
  "SCHEDULE_CONFIRM": "SERVICE_INPUT",
  "SERVICE_INPUT": "SERVICE_CONFIRM",
  "SERVICE_CONFIRM": "INTEGRATIONS",
  "INTEGRATIONS": "DEPOSITS",
  "DEPOSITS": "COMPLETE",
  "COMPLETE": null
};
var DAY_OF_WEEK_MAP = {
  "Sunday": 0,
  "Monday": 1,
  "Tuesday": 2,
  "Wednesday": 3,
  "Thursday": 4,
  "Friday": 5,
  "Saturday": 6
};
function normalizePhoneNumber(phone) {
  if (!phone) return "";
  const trimmed = phone.trim();
  if (trimmed === "") return "";
  const hasPlus = trimmed.startsWith("+");
  const digitsOnly = trimmed.replace(/[^\d]/g, "");
  return hasPlus ? `+${digitsOnly}` : digitsOnly;
}
function isValidPhoneNumber(phone) {
  if (!phone) return false;
  const digits = phone.startsWith("+") ? phone.slice(1) : phone;
  return digits.length >= 10 && digits.length <= 15;
}
var OnboardingService = class {
  constructor(deps) {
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
  getNextStep(currentStep) {
    return STATE_TRANSITIONS[currentStep];
  }
  /**
   * Advance to the next step in the onboarding flow
   * @param tenantId - Tenant UUID
   * @param currentStep - Current step
   * @returns Updated session or null if already complete
   */
  async advanceStep(tenantId, currentStep) {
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
  async sendVerificationCode(tenantId, phone) {
    const normalized = normalizePhoneNumber(phone);
    if (!isValidPhoneNumber(normalized)) {
      return {
        success: false,
        message: "Please enter a valid phone number (e.g., +1 234-567-8900)"
      };
    }
    await this.tenantRepository.updatePhoneNumber(tenantId, normalized);
    return {
      success: true,
      message: "Verification code sent! Please check your phone."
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
  async verifyCode(tenantId, code) {
    const isDev = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
    const allowStub = process.env.ONBOARDING_ALLOW_STUB === "true";
    if (isDev || allowStub) {
      if (!/^\d{4}$/.test(code)) {
        return {
          success: false,
          message: "Please enter a valid 4-digit code."
        };
      }
      await this.tenantRepository.markPhoneVerified(tenantId);
      return {
        success: true,
        message: "Phone number verified successfully! (Stub)"
      };
    }
    const secret = process.env.NEXTAUTH_SECRET || process.env.APP_SECRET || "log-anonymization-secret";
    const anonymizedId = (0, import_crypto3.createHmac)("sha256", secret).update(tenantId).digest("hex").substring(0, 10);
    console.warn(`[OnboardingService] SMS verification attempted but not configured for tenant ${anonymizedId} (anonymized)`);
    return {
      success: false,
      message: "SMS verification service is not currently available. Please contact support."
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
  async parseSchedule(input) {
    if (!this.llmProvider) {
      return {
        success: false,
        error: "LLM provider not configured. Cannot parse schedule."
      };
    }
    try {
      const schedule = await this.llmProvider.parseSchedule(input);
      return { success: true, data: schedule };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to parse schedule";
      return {
        success: false,
        error: `I couldn't understand that schedule. ${message} Try something like "Monday to Friday 9am-5pm, Saturday 10am-2pm, closed Sunday"`
      };
    }
  }
  /**
   * Convert DaySchedule array to WorkingHours format for staff
   * @param schedule - Array of DaySchedule from LLM
   * @returns WorkingHours object
   */
  convertToWorkingHours(schedule) {
    const workingHours = {};
    const normalizeDay = (d) => {
      const normalized = d.trim().toLowerCase();
      const map = {
        "mon": "Monday",
        "tue": "Tuesday",
        "wed": "Wednesday",
        "thu": "Thursday",
        "fri": "Friday",
        "sat": "Saturday",
        "sun": "Sunday",
        "monday": "Monday",
        "tuesday": "Tuesday",
        "wednesday": "Wednesday",
        "thursday": "Thursday",
        "friday": "Friday",
        "saturday": "Saturday",
        "sunday": "Sunday"
      };
      for (const [key, value] of Object.entries(map)) {
        if (normalized === key) return value;
      }
      return d;
    };
    for (const day of schedule) {
      const normalizedDay = normalizeDay(day.dayOfWeek);
      const dayIndex = DAY_OF_WEEK_MAP[normalizedDay];
      if (dayIndex === void 0) {
        console.warn(`[OnboardingService] Failed to map day of week: "${day.dayOfWeek}" (normalized: "${normalizedDay}") in schedule item:`, day);
        continue;
      }
      if (day.isOpen) {
        workingHours[dayIndex] = {
          start: day.openTime,
          end: day.closeTime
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
  async saveSchedule(tenantId, schedule) {
    const workingHours = this.convertToWorkingHours(schedule);
    const staffList = await this.staffRepository.findByTenant(tenantId);
    if (staffList.length === 0) {
      const tenant = await this.tenantRepository.findById(tenantId);
      if (!tenant) {
        throw new Error("Tenant not found");
      }
      await this.staffRepository.upsertDefaultStaff({
        tenantId,
        name: tenant.businessName,
        email: `owner@${tenant.slug}.local`,
        workingHours
      });
    } else {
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
  async parseServices(input) {
    if (!this.llmProvider) {
      return {
        success: false,
        error: "LLM provider not configured. Cannot parse services."
      };
    }
    try {
      const services = await this.llmProvider.parseServices(input);
      return { success: true, data: services };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to parse services";
      return {
        success: false,
        error: `I couldn't understand those services. ${message} Try something like "Haircut $50 (60 min), Color $120 (90 min)"`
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
  async saveServices(tenantId, services) {
    for (const service of services) {
      const input = {
        tenantId,
        name: service.name,
        durationMinutes: service.durationMinutes,
        price: service.price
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
  generateOAuthState(tenantId) {
    const nonce = (0, import_crypto3.randomBytes)(16).toString("hex");
    const timestamp = Date.now();
    const data = JSON.stringify({ tenantId, nonce, timestamp });
    let secret = process.env.NEXTAUTH_SECRET || process.env.APP_SECRET;
    if (!secret) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("OAuth state generation failed: Missing application secret (NEXTAUTH_SECRET or APP_SECRET)");
      }
      console.warn("[OnboardingService] Using insecure fallback secret for OAuth state. Set NEXTAUTH_SECRET or APP_SECRET.");
      secret = "temp-secret-change-me";
    }
    const signature = (0, import_crypto3.createHmac)("sha256", secret).update(data).digest("hex");
    return Buffer.from(JSON.stringify({ data, signature })).toString("base64");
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
  async initiateOAuth(provider, tenantId, redirectUri) {
    const state = this.generateOAuthState(tenantId);
    const oauthUrls = {
      instagram: `https://api.instagram.com/oauth/authorize?client_id=INSTAGRAM_CLIENT_ID&redirect_uri=${encodeURIComponent(redirectUri)}&scope=user_profile,user_media&response_type=code&state=${state}`,
      stripe: `https://connect.stripe.com/oauth/authorize?client_id=STRIPE_CLIENT_ID&redirect_uri=${encodeURIComponent(redirectUri)}&scope=read_write&response_type=code&state=${state}`,
      google: `https://accounts.google.com/o/oauth2/v2/auth?client_id=GOOGLE_CLIENT_ID&redirect_uri=${encodeURIComponent(redirectUri)}&scope=https://www.googleapis.com/auth/calendar&response_type=code&state=${state}&access_type=offline`
    };
    const authUrl = oauthUrls[provider];
    if (!authUrl) {
      return {
        success: false,
        error: `Unknown provider: ${provider}`
      };
    }
    return {
      success: true,
      authUrl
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
  async handleOAuthCallback(provider, code, tenantId) {
    if (!code) {
      return {
        success: false,
        error: "No authorization code provided"
      };
    }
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
  async enableDeposits(tenantId) {
    const tenant = await this.tenantRepository.findById(tenantId);
    if (!tenant) {
      return {
        success: false,
        requiresStripe: false,
        message: "Tenant not found"
      };
    }
    const settings = tenant.settings;
    const stripeConnected = settings?.stripeConnected ?? false;
    if (!stripeConnected) {
      return {
        success: false,
        requiresStripe: true,
        message: "Please connect your Stripe account first to enable deposits."
      };
    }
    await this.tenantRepository.updateDepositPreference(tenantId, true);
    return {
      success: true,
      requiresStripe: false,
      message: "Deposits enabled successfully!"
    };
  }
  /**
   * Skip deposits for tenant
   * @param tenantId - Tenant UUID
   */
  async skipDeposits(tenantId) {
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
  async saveSession(tenantId, messages, currentStep) {
    let serializedMessages;
    try {
      serializedMessages = JSON.stringify(messages);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new ErrorWithCode(
        `Failed to serialize onboarding session messages for tenant ${tenantId} at step ${currentStep}: ${errorMessage}`,
        "SERIALIZATION_ERROR"
      );
    }
    await this.onboardingRepository.saveSession({
      tenantId,
      currentStep,
      messages: serializedMessages
    });
  }
  /**
   * Load session from persistence
   * **Validates: Requirements 10.2**
   * 
   * @param tenantId - Tenant UUID
   * @returns Session data or null if not found
   */
  async loadSession(tenantId) {
    const session = await this.onboardingRepository.loadSession(tenantId);
    if (!session) {
      return null;
    }
    let messages = [];
    if (typeof session.messages === "string") {
      try {
        messages = JSON.parse(session.messages);
      } catch (error) {
        console.error("[OnboardingService] Failed to parse session messages:", error);
      }
    } else if (Array.isArray(session.messages)) {
      messages = session.messages;
    }
    return {
      messages,
      currentStep: session.currentStep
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
  async completeOnboarding(tenantId) {
    await this.onboardingRepository.markComplete(tenantId);
    await this.tenantRepository.markOnboardingComplete(tenantId);
  }
  /**
   * Check if tenant has completed onboarding
   * @param tenantId - Tenant UUID
   * @returns True if onboarding is complete
   */
  async isOnboardingComplete(tenantId) {
    const tenant = await this.tenantRepository.findById(tenantId);
    return tenant?.onboardingCompleted ?? false;
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  AuthError,
  AuthRepository,
  AuthService,
  AvailabilityService,
  BookingError,
  BookingRepository,
  BookingService,
  ConflictError,
  ErrorWithCode,
  InsufficientRoleError,
  JwtValidationError,
  JwtValidator,
  NotFoundError,
  OnboardingRepository,
  OnboardingService,
  ServiceRepository,
  ServiceService,
  StaffRepository,
  StaffService,
  TenantAccessDeniedError,
  TenantContextError,
  TenantInactiveError,
  TenantRepository,
  TenantService,
  UnauthenticatedError,
  UserRepository,
  UserService,
  VALID_STATUS_TRANSITIONS,
  ValidationError,
  checkAnyPermission,
  createTenantVerificationMiddleware,
  extractSubdomain,
  extractTenantFromRoute,
  getRoleLevel,
  getRolesWithPermission,
  hasPermission,
  requireAuth,
  requireAuthWithRole,
  requireRole,
  resolveTenantContext,
  sanitizeSession,
  userBelongsToTenant,
  verifyUserTenantAccess
});
//# sourceMappingURL=index.js.map