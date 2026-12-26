import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { DeviceType } from '../common/utils/user-agent';

@Entity({ name: 'clicks' })
@Index(['linkId', 'clickedAt'])
export class Click {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  linkId!: string;

  @Column({ type: 'timestamptz' })
  clickedAt!: Date;

  @Column({ type: 'varchar', length: 255, nullable: true })
  referrerHost!: string | null;

  @Column({ type: 'varchar', length: 16 })
  device!: DeviceType;

  @Column({ type: 'varchar', length: 64 })
  visitorHash!: string;
}
