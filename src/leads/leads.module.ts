import { Module } from '@nestjs/common';
import { LeadsController } from './leads.controller';
import { LeadsService } from './leads.service';
import { GroupRegistryService } from './group-registry.service';
import { TelegramController } from './telegram.controller';
import { TelegramService } from './telegram.service';

@Module({
  controllers: [LeadsController, TelegramController],
  providers: [LeadsService, TelegramService, GroupRegistryService],
})
export class LeadsModule {}
