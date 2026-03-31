import { Injectable } from '@nestjs/common';
import { CreateLeadDto } from './dto/create-lead.dto';
import { TelegramService } from './telegram.service';

@Injectable()
export class LeadsService {
  constructor(private readonly telegramService: TelegramService) {}

  async createLead(createLeadDto: CreateLeadDto) {
    const { deliveredChats, failedChats } =
      await this.telegramService.sendLead(createLeadDto);

    return {
      success: true,
      message: 'Lead Telegram guruhlarga yuborildi',
      deliveredChats,
      failedChats,
    };
  }
}
