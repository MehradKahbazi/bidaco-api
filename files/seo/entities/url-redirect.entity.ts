import { Column, Entity } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';

@Entity('url_redirects')
export class UrlRedirect extends AppBaseEntity {
  @Column({ name: 'from_path', length: 600, unique: true }) fromPath: string;
  @Column({ name: 'to_path', length: 1000 }) toPath: string;
  @Column({ name: 'status_code', default: 301 }) statusCode: number;
}
