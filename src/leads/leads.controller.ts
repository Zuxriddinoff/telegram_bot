import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiInternalServerErrorResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CreateLeadDto } from './dto/create-lead.dto';
import { LeadsService } from './leads.service';

@ApiTags('Leads')
@Controller()
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post('leads')
  @ApiOperation({
    summary:
      'Landing pagedan lead qabul qilish va Telegram guruhlarga yuborish',
  })
  @ApiBody({ type: CreateLeadDto })
  @ApiCreatedResponse({
    description: 'Lead muvaffaqiyatli Telegram guruhlarga yuborildi',
    schema: {
      example: {
        success: true,
        message: 'Lead Telegram guruhlarga yuborildi',
        deliveredChats: ['-1001234567890', '-1009876543210'],
        failedChats: [],
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description:
      'Telegram sozlamasi noto‘g‘ri yoki Telegramga yuborishda xatolik',
  })
  async createLead(@Body() createLeadDto: CreateLeadDto) {
    return this.leadsService.createLead(createLeadDto);
  }

  @Post('submit')
  @ApiOperation({
    summary: 'Landing page uchun submit endpoint',
  })
  @ApiBody({ type: CreateLeadDto })
  @ApiCreatedResponse({
    description: 'Lead muvaffaqiyatli Telegram guruhlarga yuborildi',
    schema: {
      example: {
        success: true,
        message: 'Lead Telegram guruhlarga yuborildi',
        deliveredChats: ['-1001234567890', '-1009876543210'],
        failedChats: [],
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description:
      'Telegram sozlamasi noto‘g‘ri yoki Telegramga yuborishda xatolik',
  })
  async submitLead(@Body() createLeadDto: CreateLeadDto) {
    return this.leadsService.createLead(createLeadDto);
  }
}
