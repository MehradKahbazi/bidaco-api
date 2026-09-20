import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities';
import { User } from '../../users/entities/user.entity';

/**
 * Authentication provider used to authenticate a user.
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
 * Stores provider-specific authentication data independently from the user.
 *
 * PASSWORD accounts use passwordHash.
 * External providers such as GOOGLE use providerAccountId.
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
