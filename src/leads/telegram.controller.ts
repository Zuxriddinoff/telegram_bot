import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TelegramService } from './telegram.service';
import type { TelegramWebhookPayload } from './telegram.types';

@ApiTags('Telegram')
@Controller('telegram')
export class TelegramController {
  constructor(private readonly telegramService: TelegramService) {}

  @Post('webhook')
  @ApiOperation({
    summary:
      'Telegram webhook update qabul qilish, guruhlarni saqlash va admin komandalarni boshqarish',
  })
  @ApiBody({
    schema: {
      example: {
        update_id: 10000,
        message: {
          message_id: 1,
          text: '/groups',
          from: {
            id: 123456789,
            first_name: 'Admin',
          },
          chat: {
            id: 123456789,
            type: 'private',
          },
        },
        my_chat_member: {
          chat: {
            id: -1001234567890,
            title: 'Admin Group',
            type: 'supergroup',
          },
          new_chat_member: {
            status: 'administrator',
          },
        },
      },
    },
  })
  @ApiOkResponse({
    schema: {
      example: {
        ok: true,
      },
    },
  })
  async handleWebhook(
    @Body() payload: TelegramWebhookPayload,
    @Headers('x-telegram-bot-api-secret-token') secretToken?: string,
  ) {
    await this.telegramService.handleWebhook(payload, secretToken);

    return { ok: true };
  }

  @Get('groups')
  @ApiOperation({ summary: 'Saqlangan Telegram guruhlar ro‘yxatini olish' })
  @ApiOkResponse({
    schema: {
      example: {
        count: 1,
        groups: [
          {
            chatId: '-1001234567890',
            title: 'Admin Group',
            type: 'supergroup',
            addedAt: '2026-03-31T10:00:00.000Z',
          },
        ],
      },
    },
  })
  async getGroups() {
    return this.telegramService.getGroups();
  }
}
