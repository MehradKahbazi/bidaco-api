import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';

import { User } from '../../users/entities/user.entity';

@Entity('user_permissions')
@Index('idx_user_permissions_permission_code', ['permissionCode'])
@Index('idx_user_permissions_granted_by', ['grantedBy'])
export class UserPermission {
  @PrimaryColumn({
    name: 'user_id',
    type: 'int',
  })
  userId: number;

  @PrimaryColumn({
    name: 'permission_code',
    type: 'varchar',
    length: 100,
  })
  permissionCode: string;

  @Column({
    name: 'granted_by',
    type: 'int',
    nullable: true,
  })
  grantedBy: number | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'datetime',
    precision: 0,
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;

  @ManyToOne(() => User, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({
    name: 'user_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_user_permissions_user',
  })
  user: User;

  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({
    name: 'granted_by',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_user_permissions_granted_by',
  })
  grantor: User | null;
}
