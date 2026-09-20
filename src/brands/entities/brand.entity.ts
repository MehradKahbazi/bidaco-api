import { Column, Entity, Index, OneToMany } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Product } from '../../products/entities/product.entity';

@Entity('brands')
@Index(['slug'], { unique: true })
@Index(['active'])
/**
 * Represents a product brand and its catalog relationships.
 */
export class Brand extends AppBaseEntity {
  @Column({ length: 200 })
  name: string;

  @Column({ length: 220 })
  slug: string;

  @Column({
    type: 'text',
    nullable: true,
  })
  description: string | null;

  @Column({
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  logo: string | null;

  @Column({ default: true })
  active: boolean;

  @OneToMany(() => Product, (p) => p.brand)
  products: Product[];
}
