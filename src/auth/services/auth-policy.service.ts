import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuthPolicy } from '../entities/auth-policy.entity';
import { AuthMethod } from '../enums/auth-method.enum';
import { UpdateAuthPolicyDto } from '../dto/update-auth-policy.dto';

/**
 * Public representation of authentication policies.
 *
 * Sensitive application configuration is intentionally excluded.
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
 * Provides centralized access to application authentication policies.
 *
 * Authentication services should use this service instead of directly
 * checking policy fields. This keeps authentication rules centralized and
 * allows administrators to change supported authentication methods without
 * changing authentication business logic.
 *
 * The policy is stored as a singleton database record.
 *
 * @class AuthPolicyService
 */
@Injectable()
export class AuthPolicyService {
  /**
   * Singleton policy record identifier.
   */
  private readonly policyId = 1;

  /**
   * Creates the authentication policy service.
   *
   * @param policyRepository Repository used to access authentication policies.
   */
  constructor(
    @InjectRepository(AuthPolicy)
    private readonly policyRepository: Repository<AuthPolicy>,
  ) {}

  /**
   * Returns the current authentication policy.
   *
   * If the singleton record does not exist, it is created using the
   * application's default values.
   *
   * @returns Current authentication policy.
   */
  async getPolicy(): Promise<AuthPolicyResponse> {
    const policy = await this.getOrCreatePolicy();

    return this.serializePolicy(policy);
  }

  /**
   * Returns the authentication methods currently available for public
   * authentication flows.
   *
   * This response can safely be exposed to the frontend because it contains
   * only public authentication availability flags.
   *
   * @returns Public authentication-method availability.
   */
  async getAvailableMethods(): Promise<AuthPolicyResponse> {
    return this.getPolicy();
  }

  /**
   * Ensures that a login authentication method is enabled.
   *
   * @param method Authentication method being requested.
   * @throws ForbiddenException When the method is disabled.
   */
  async assertLoginMethodEnabled(method: AuthMethod): Promise<void> {
    const policy = await this.getOrCreatePolicy();

    const enabled = this.isLoginMethodEnabled(policy, method);

    if (!enabled) {
      throw new ForbiddenException('این روش ورود در حال حاضر فعال نیست');
    }
  }

  /**
   * Ensures that a registration authentication method is enabled.
   *
   * @param method Authentication method being requested.
   * @throws ForbiddenException When the method is disabled.
   */
  async assertRegistrationMethodEnabled(method: AuthMethod): Promise<void> {
    const policy = await this.getOrCreatePolicy();

    const enabled = this.isRegistrationMethodEnabled(policy, method);

    if (!enabled) {
      throw new ForbiddenException('ثبت‌نام با این روش در حال حاضر فعال نیست');
    }
  }

  /**
   * Updates authentication policies.
   *
   * Only explicitly supplied properties are changed.
   *
   * @param dto Administrative authentication-policy changes.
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
   * Retrieves the singleton policy record or creates it when necessary.
   *
   * The migration seeds the record with ID `1`, so this fallback primarily
   * protects application startup and future database environments.
   *
   * @returns Singleton authentication policy.
   */
  private async getOrCreatePolicy(): Promise<AuthPolicy> {
    const existingPolicy = await this.policyRepository.findOne({
      where: {
        id: this.policyId,
      },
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
   * Determines whether a login method is enabled.
   *
   * @param policy Current authentication policy.
   * @param method Authentication method.
   * @returns Whether login is enabled for the method.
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
   * Determines whether a registration method is enabled.
   *
   * @param policy Current authentication policy.
   * @param method Authentication method.
   * @returns Whether registration is enabled for the method.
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
   * Converts the persistence entity into the public policy representation.
   *
   * @param policy Authentication policy entity.
   * @returns Serialized authentication policy.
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
