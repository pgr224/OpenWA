import { TypeOrmModule } from '@nestjs/typeorm';
import { ManagedContact } from './entities/managed-contact.entity';
import { ManagedContactService } from './managed-contact.service';
import { ManagedContactController } from './managed-contact.controller';
import { Module } from '@nestjs/common';
import { ContactController } from './contact.controller';
import { ContactService } from './contact.service';
import { SessionModule } from '../session/session.module';

@Module({
  imports: [SessionModule, TypeOrmModule.forFeature([ManagedContact], 'data')],
  controllers: [ContactController, ManagedContactController],
  providers: [ContactService, ManagedContactService],
  exports: [ContactService],
})
export class ContactModule {}
