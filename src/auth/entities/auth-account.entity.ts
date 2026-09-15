import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { User } from '../../users/entities/user.entity';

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
