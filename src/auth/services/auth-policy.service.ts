import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { UpdateAuthPolicyDto } from '../dto/update-auth-policy.dto';
import { AuthPolicy } from '../entities/auth-policy.entity';
import { AuthMethod } from '../enums/auth-method.enum';

/**
 * Public representation of the application authentication policies.
 *
 * @interface AuthPolicyResponse
 */
export interface AuthPolicyResponse {
  passwordLoginEnabled: boolean;
  passwordRegisterEnabled: boolean;
  otpLoginEnabled: boolean;
  otpRegisterEnabled: boolean;
  googleLoginEnabled: boolean;
  googleRegisterEnabled: boolean;
}

/**
 * Provides centralized access to authentication policies.
 *
 * Authentication services should use this service instead of accessing
 * policy fields directly. This keeps authentication rules centralized
 * and allows administrators to change authentication availability
 * without modifying authentication business logic.
 *
 * The policy is stored as a singleton database record with ID `1`.
 *
 * @class AuthPolicyService
 */
@Injectable()
export class AuthPolicyService {
  /**
   * ID of the singleton authentication-policy record.
   */
  private readonly policyId = 1;

  constructor(
    @InjectRepository(AuthPolicy)
    private readonly policyRepository: Repository<AuthPolicy>,
  ) {}

  /**
   * Returns the current authentication policy.
   *
   * @returns Current authentication policy.
   */
  async getPolicy(): Promise<AuthPolicyResponse> {
    const policy = await this.getOrCreatePolicy();

    return this.serializePolicy(policy);
  }

  /**
   * Returns the currently available authentication methods.
   *
   * This response is safe to expose to the frontend because it contains
   * only method availability flags.
   *
   * @returns Current authentication method availability.
   */
  async getAvailableMethods(): Promise<AuthPolicyResponse> {
    return this.getPolicy();
  }

  /**
   * Ensures that the requested login method is enabled.
   *
   * @param method Authentication method to validate.
   * @throws ForbiddenException When the method is disabled.
   */
  async assertLoginMethodEnabled(method: AuthMethod): Promise<void> {
    const policy = await this.getOrCreatePolicy();

    if (!this.isLoginMethodEnabled(policy, method)) {
      throw new ForbiddenException('این روش ورود در حال حاضر فعال نیست');
    }
  }

  /**
   * Ensures that the requested registration method is enabled.
   *
   * @param method Authentication method to validate.
   * @throws ForbiddenException When the method is disabled.
   */
  async assertRegistrationMethodEnabled(method: AuthMethod): Promise<void> {
    const policy = await this.getOrCreatePolicy();

    if (!this.isRegistrationMethodEnabled(policy, method)) {
      throw new ForbiddenException('ثبت‌نام با این روش در حال حاضر فعال نیست');
    }
  }

  /**
   * Updates the authentication policy.
   *
   * Only fields explicitly provided in the DTO are changed.
   * Omitted fields keep their current values.
   *
   * @param dto Authentication policy changes.
   * @returns Updated authentication policy.
   */
  async updatePolicy(dto: UpdateAuthPolicyDto): Promise<AuthPolicyResponse> {
    const policy = await this.getOrCreatePolicy();

    if (dto.passwordLoginEnabled !== undefined) {
      policy.passwordLoginEnabled = dto.passwordLoginEnabled;
    }

    if (dto.passwordRegisterEnabled !== undefined) {
      policy.passwordRegisterEnabled = dto.passwordRegisterEnabled;
    }

    if (dto.otpLoginEnabled !== undefined) {
      policy.otpLoginEnabled = dto.otpLoginEnabled;
    }

    if (dto.otpRegisterEnabled !== undefined) {
      policy.otpRegisterEnabled = dto.otpRegisterEnabled;
    }

    if (dto.googleLoginEnabled !== undefined) {
      policy.googleLoginEnabled = dto.googleLoginEnabled;
    }

    if (dto.googleRegisterEnabled !== undefined) {
      policy.googleRegisterEnabled = dto.googleRegisterEnabled;
    }

    const savedPolicy = await this.policyRepository.save(policy);

    return this.serializePolicy(savedPolicy);
  }

  /**
   * Loads the singleton authentication policy.
   *
   * The migration creates this record with ID `1`. The fallback creation
   * keeps the service resilient in environments where the seed row is
   * missing, such as isolated test databases.
   *
   * @returns Authentication policy entity.
   */
  private async getOrCreatePolicy(): Promise<AuthPolicy> {
    const existingPolicy = await this.policyRepository.findOne({
      where: {
        id: this.policyId,
      },
      withDeleted: true,
    });

    if (existingPolicy) {
      return existingPolicy;
    }

    const policy = this.policyRepository.create({
      id: this.policyId,
      passwordLoginEnabled: true,
      passwordRegisterEnabled: true,
      otpLoginEnabled: true,
      otpRegisterEnabled: true,
      googleLoginEnabled: true,
      googleRegisterEnabled: true,
    });

    return this.policyRepository.save(policy);
  }

  /**
   * Checks whether a login method is enabled.
   *
   * @param policy Current authentication policy.
   * @param method Authentication method to check.
   * @returns `true` when the login method is enabled.
   */
  private isLoginMethodEnabled(
    policy: AuthPolicy,
    method: AuthMethod,
  ): boolean {
    switch (method) {
      case AuthMethod.PASSWORD:
        return policy.passwordLoginEnabled;

      case AuthMethod.OTP:
        return policy.otpLoginEnabled;

      case AuthMethod.GOOGLE:
        return policy.googleLoginEnabled;
    }
  }

  /**
   * Checks whether a registration method is enabled.
   *
   * @param policy Current authentication policy.
   * @param method Authentication method to check.
   * @returns `true` when the registration method is enabled.
   */
  private isRegistrationMethodEnabled(
    policy: AuthPolicy,
    method: AuthMethod,
  ): boolean {
    switch (method) {
      case AuthMethod.PASSWORD:
        return policy.passwordRegisterEnabled;

      case AuthMethod.OTP:
        return policy.otpRegisterEnabled;

      case AuthMethod.GOOGLE:
        return policy.googleRegisterEnabled;
    }
  }

  /**
   * Converts the database entity into the public API representation.
   *
   * @param policy Authentication policy entity.
   * @returns Serializable authentication policy.
   */
  private serializePolicy(policy: AuthPolicy): AuthPolicyResponse {
    return {
      passwordLoginEnabled: policy.passwordLoginEnabled,
      passwordRegisterEnabled: policy.passwordRegisterEnabled,
      otpLoginEnabled: policy.otpLoginEnabled,
      otpRegisterEnabled: policy.otpRegisterEnabled,
      googleLoginEnabled: policy.googleLoginEnabled,
      googleRegisterEnabled: policy.googleRegisterEnabled,
    };
  }
}
