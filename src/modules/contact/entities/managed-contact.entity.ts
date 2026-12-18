import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('managed_contacts')
@Index(['sessionId', 'phone'], { unique: true })
export class ManagedContact {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() sessionId: string;
  @Column() phone: string;
  @Column({ default: '' }) name: string;
  @Column({ type: 'simple-json', default: '[]' }) tags: string[];
  @Column({ type: 'simple-json', default: '[]' }) groups: string[];
}
