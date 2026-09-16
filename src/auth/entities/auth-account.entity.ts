import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities';
import { User } from '../../users/entities/user.entity';

/**
 * Authentication account linked to a user for a specific provider.
 */
export enum AuthProvider {
  PASSWORD = 'PASSWORD',
  GOOGLE = 'GOOGLE',
}

@Entity('auth_accounts')
@Index('uq_auth_accounts_user_provider', ['userId', 'provider'], {
  unique: true,
})
@Index('uq_auth_accounts_provider_account', ['provider', 'providerAccountId'], {
  unique: true,
})
/**
 * Stores provider-specific identity data without mixing it into the user row.
 *
 * Password credentials are represented by a hash; external providers use
 * their provider account identifier instead.
 */
export class AuthAccount extends AppBaseEntity {
  @Column({
    name: 'user_id',
    type: 'int',
  })
  userId: number;

  @ManyToOne(() => User, (user) => user.authAccounts, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'user_id',
  })
  user: User;

  @Column({
    type: 'enum',
    enum: AuthProvider,
  })
  provider: AuthProvider;

  @Column({
    name: 'provider_account_id',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  providerAccountId: string | null;

  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  passwordHash: string | null;
}
