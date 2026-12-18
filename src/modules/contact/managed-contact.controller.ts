import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ApiKeyRole } from '../auth/entities/api-key.entity';
import { RequireRole } from '../auth/decorators/auth.decorators';
import { ImportContactsDto, ManagedContactDto } from './dto/managed-contact.dto';
import { ManagedContactService } from './managed-contact.service';

@Controller('sessions/:sessionId/address-book')
export class ManagedContactController {
  constructor(private readonly service: ManagedContactService) {}

  @Get()
  list(@Param('sessionId') sessionId: string) { return this.service.list(sessionId); }

  @Post('import')
  @RequireRole(ApiKeyRole.OPERATOR)
  import(@Param('sessionId') sessionId: string, @Body() dto: ImportContactsDto) {
    return this.service.import(sessionId, dto.contacts);
  }

  @Put(':id')
  @RequireRole(ApiKeyRole.OPERATOR)
  update(@Param('sessionId') sessionId: string, @Param('id') id: string, @Body() dto: ManagedContactDto) {
    return this.service.update(sessionId, id, dto);
  }

  @Delete(':id')
  @RequireRole(ApiKeyRole.OPERATOR)
  remove(@Param('sessionId') sessionId: string, @Param('id') id: string) { return this.service.remove(sessionId, id); }

  @Post('import-whatsapp')
  @RequireRole(ApiKeyRole.OPERATOR)
  importWhatsapp(@Param('sessionId') sessionId: string) { return this.service.importWhatsapp(sessionId); }
}
