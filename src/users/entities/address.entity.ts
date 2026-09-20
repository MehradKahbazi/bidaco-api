import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { User } from './user.entity';

@Entity('addresses')
@Index(['user'])
@Index(['user', 'isDefault'])
/**
 * Represents a saved delivery address belonging to a user.
 */
export class Address extends AppBaseEntity {
  @ManyToOne(() => User, (u) => u.addresses, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  title: string | null;

  @Column({
    name: 'receiver_name',
    length: 200,
  })
  receiverName: string;

  @Column({
    length: 30,
  })
  mobile: string;

  @Column({
    length: 100,
  })
  province: string;

  @Column({
    length: 100,
  })
  city: string;

  @Column({
    name: 'postal_code',
    length: 30,
  })
  postalCode: string;

  @Column({
    type: 'text',
  })
  address: string;

  @Column({
    name: 'is_default',
    default: false,
  })
  isDefault: boolean;
}
