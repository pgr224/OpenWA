import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SessionService } from '../session/session.service';
import { ManagedContact } from './entities/managed-contact.entity';
import { ManagedContactDto } from './dto/managed-contact.dto';

@Injectable()
export class ManagedContactService {
  constructor(
    @InjectRepository(ManagedContact, 'data') private readonly contacts: Repository<ManagedContact>,
    private readonly sessions: SessionService,
  ) {}

  async list(sessionId: string) {
    await this.sessions.findOne(sessionId);
    return this.contacts.find({ where: { sessionId }, order: { name: 'ASC', phone: 'ASC' }, take: 10000 });
  }

  async import(sessionId: string, rows: ManagedContactDto[]) {
    await this.sessions.findOne(sessionId);
    let added = 0;
    for (const row of rows) {
      const phone = row.phone.replace(/^\+/, '');
      const result = await this.contacts.createQueryBuilder().insert().values({
        sessionId, phone, name: row.name?.trim() ?? '', tags: row.tags ?? [], groups: row.groups ?? [],
      }).orIgnore().execute();
      added += result.identifiers.length;
    }
    return { added, processed: rows.length };
  }

  async update(sessionId: string, id: string, dto: ManagedContactDto) {
    const contact = await this.contacts.findOne({ where: { sessionId, id } });
    if (!contact) throw new NotFoundException('Contact not found');
    contact.phone = dto.phone.replace(/^\+/, '');
    contact.name = dto.name?.trim() ?? '';
    contact.tags = dto.tags ?? [];
    contact.groups = dto.groups ?? [];
    return this.contacts.save(contact);
  }

  async remove(sessionId: string, id: string) {
    const result = await this.contacts.delete({ sessionId, id });
    if (!result.affected) throw new NotFoundException('Contact not found');
    return { success: true };
  }

  async importWhatsapp(sessionId: string) {
    await this.sessions.findOne(sessionId);
    const engine = this.sessions.getEngine(sessionId);
    if (!engine) throw new BadRequestException('Session is not started');
    const rows = (await engine.getContacts()).filter(c => /^\+?[1-9]\d{6,14}$/.test(c.number))
      .map(c => ({ phone: c.number, name: c.name || c.pushName || '' }));
    let added = 0;
    for (let i = 0; i < rows.length; i += 1000) {
      added += (await this.import(sessionId, rows.slice(i, i + 1000))).added;
    }
    return { added, processed: rows.length };
  }
}
