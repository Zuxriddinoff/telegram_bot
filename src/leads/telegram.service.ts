import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { CreateLeadDto } from './dto/create-lead.dto';
import {
  GroupRegistryService,
  RegisteredGroup,
} from './group-registry.service';
import {
  TelegramChat,
  TelegramMessage,
  TelegramMyChatMemberUpdate,
  TelegramWebhookPayload,
} from './telegram.types';

type TelegramGetUpdatesResponse = {
  ok: boolean;
  result: TelegramWebhookPayload[];
};

@Injectable()
export class TelegramService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramService.name);
  private pollingTimer?: ReturnType<typeof setInterval>;
  private pollingOffset = 0;
  private isPolling = false;

  constructor(private readonly groupRegistryService: GroupRegistryService) {}

  async onModuleInit() {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;

    if (!botToken) {
      this.logger.warn('TELEGRAM_BOT_TOKEN topilmadi, polling yoqilmadi');
      return;
    }

    if (this.getTelegramMode() !== 'polling') {
      this.logger.log('Telegram webhook mode ishlatilmoqda');
      return;
    }

    await this.deleteWebhook(botToken);
    await this.pollUpdates();

    this.pollingTimer = setInterval(() => {
      void this.pollUpdates();
    }, 2000);

    this.logger.log('Telegram polling ishga tushdi');
  }

  onModuleDestroy() {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
    }
  }

  async sendLead(createLeadDto: CreateLeadDto) {
    const botToken = this.getBotToken();
    const chatIds = await this.groupRegistryService.getApprovedChatIds();

    if (chatIds.length === 0) {
      throw new InternalServerErrorException(
        'Tasdiqlangan Telegram guruhlar topilmadi',
      );
    }

    const messageText = this.buildLeadMessage(createLeadDto);
    const results = await Promise.allSettled(
      chatIds.map((chatId) => this.sendMessage(botToken, chatId, messageText)),
    );

    const deliveredChats = results
      .map((result, index) => ({ result, chatId: chatIds[index] }))
      .filter(
        (
          item,
        ): item is {
          result: PromiseFulfilledResult<void>;
          chatId: string;
        } => item.result.status === 'fulfilled',
      )
      .map((item) => item.chatId);

    const failedChats = results
      .map((result, index) => ({ result, chatId: chatIds[index] }))
      .filter(
        (
          item,
        ): item is {
          result: PromiseRejectedResult;
          chatId: string;
        } => item.result.status === 'rejected',
      )
      .map((item) => item.chatId);

    await Promise.all(
      results.map(async (result, index) => {
        if (result.status !== 'rejected') {
          return;
        }

        if (this.shouldRemoveGroupOnFailure(result.reason)) {
          await this.groupRegistryService.removeGroup(chatIds[index]);
        }
      }),
    );

    if (deliveredChats.length === 0) {
      throw new InternalServerErrorException(
        'Tasdiqlangan guruhlarga xabar yuborib bo‘lmadi',
      );
    }

    return {
      deliveredChats,
      failedChats,
    };
  }

  async handleWebhook(payload: TelegramWebhookPayload, secretToken?: string) {
    if (this.getTelegramMode() === 'webhook') {
      this.assertWebhookSecret(secretToken);
    }

    if (payload.my_chat_member) {
      await this.processMyChatMemberUpdate(payload.my_chat_member);
    }

    if (payload.message) {
      await this.processMessageUpdate(payload.message);
    }
  }

  async getGroups() {
    const groups = await this.groupRegistryService.getGroups();

    return {
      count: groups.length,
      groups,
    };
  }

  private async pollUpdates() {
    if (this.isPolling) {
      return;
    }

    this.isPolling = true;

    try {
      const botToken = this.getBotToken();
      const response = await fetch(
        `https://api.telegram.org/bot${botToken}/getUpdates`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            offset: this.pollingOffset,
            timeout: 0,
            allowed_updates: ['message', 'my_chat_member'],
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(`Polling xatosi: ${errorText}`);
        return;
      }

      const data = (await response.json()) as TelegramGetUpdatesResponse;

      if (!data.ok) {
        this.logger.error('Telegram getUpdates ok=false qaytardi');
        return;
      }

      for (const update of data.result) {
        await this.handleWebhook(update);
        if (typeof update.update_id === 'number') {
          this.pollingOffset = update.update_id + 1;
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Polling exception: ${message}`);
    } finally {
      this.isPolling = false;
    }
  }

  private async deleteWebhook(botToken: string) {
    try {
      const response = await fetch(
        `https://api.telegram.org/bot${botToken}/deleteWebhook`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            drop_pending_updates: false,
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.warn(`Webhook o‘chirilmadi: ${errorText}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Webhook o‘chirishda xato: ${message}`);
    }
  }

  private async processMyChatMemberUpdate(update: TelegramMyChatMemberUpdate) {
    const chat = update.chat;
    const status = update.new_chat_member?.status;

    if (!chat?.id || !chat.type || !this.isGroupChat(chat.type)) {
      return;
    }

    if (!status || !['member', 'administrator'].includes(status)) {
      return;
    }

    await this.registerGroupChat(chat);
  }

  private async processMessageUpdate(message: TelegramMessage) {
    const chat = message.chat;

    if (!chat?.id || !chat.type) {
      return;
    }

    if (this.isGroupChat(chat.type)) {
      const registration = await this.registerGroupChat(chat);
      const command = message.text?.trim().split(/\s+/)[0]?.split('@')[0];

      if (command === '/start') {
        await this.sendMessage(
          this.getBotToken(),
          String(chat.id),
          [
            'Salom',
            `Chat ID: <code>${this.escapeHtml(String(chat.id))}</code>`,
            registration.group.approvalStatus === 'approved'
              ? 'Bu guruh tasdiqlangan va lead oladi.'
              : 'Bu guruh saqlandi va admin tasdiqidan keyin lead oladi.',
          ].join('\n'),
        );
      }

      return;
    }

    if (chat.type !== 'private') {
      return;
    }

    const fromUserId = message.from?.id;
    if (!fromUserId || !this.isAdminUser(fromUserId)) {
      return;
    }

    const messageText = message.text?.trim();
    if (!messageText) {
      return;
    }

    const botToken = this.getBotToken();
    const command = messageText.split(/\s+/)[0]?.split('@')[0];

    if (command === '/start') {
      await this.sendMessage(
        botToken,
        String(chat.id),
        [
          '<b>Bot tayyor</b>',
          '',
          'Komandalar:',
          '/groups - guruhlarni ko‘rish',
          '/approve_group &lt;chat_id&gt; - guruhga ruxsat berish',
          '/deny_group &lt;chat_id&gt; - guruhni rad etish',
          '/remove_group &lt;chat_id&gt; - guruhni o‘chirish',
        ].join('\n'),
      );
      return;
    }

    if (command === '/groups') {
      await this.sendGroupsList(String(chat.id), botToken);
      return;
    }

    if (command === '/approve_group') {
      await this.handleApproveGroupCommand(
        messageText,
        String(chat.id),
        botToken,
      );
      return;
    }

    if (command === '/deny_group') {
      await this.handleDenyGroupCommand(messageText, String(chat.id), botToken);
      return;
    }

    if (command === '/remove_group') {
      await this.handleDenyGroupCommand(messageText, String(chat.id), botToken);
    }
  }

  private buildLeadMessage({ name, phone }: CreateLeadDto) {
    const safeName = this.escapeHtml(name);
    const safePhone = this.escapeHtml(phone);

    return [
      '<b>New Lead</b>',
      '',
      `<b>Name:</b> ${safeName}`,
      `<b>Phone:</b> ${safePhone}`,
    ].join('\n');
  }

  private async registerGroupChat(chat: TelegramChat) {
    const registration = await this.groupRegistryService.registerGroup({
      chatId: String(chat.id),
      title: chat.title ?? 'Untitled group',
      type: chat.type ?? 'group',
    });

    if (registration.isNew) {
      await this.notifyOwnerForApproval(registration.group);
    }

    return registration;
  }

  private async notifyOwnerForApproval(group: RegisteredGroup) {
    const ownerChatId = this.getOwnerChatId();

    if (!ownerChatId) {
      this.logger.warn(
        `Owner chat ID topilmadi, approval so‘rovi yuborilmadi: ${group.chatId}`,
      );
      return;
    }

    await this.sendMessage(
      this.getBotToken(),
      ownerChatId,
      [
        '<b>Yangi guruh ruxsat so‘radi</b>',
        `Nomi: ${this.escapeHtml(group.title)}`,
        `Chat ID: <code>${this.escapeHtml(group.chatId)}</code>`,
        `Turi: ${this.escapeHtml(group.type)}`,
        '',
        `Tasdiqlash: /approve_group ${this.escapeHtml(group.chatId)}`,
        `Rad etish: /deny_group ${this.escapeHtml(group.chatId)}`,
      ].join('\n'),
    );
  }

  private async sendGroupsList(privateChatId: string, botToken: string) {
    const groups = await this.groupRegistryService.getGroups();
    const text =
      groups.length === 0
        ? 'Hozircha saqlangan guruhlar yo‘q.'
        : [
            '<b>Saqlangan guruhlar</b>',
            '',
            ...groups.map(
              (group, index) =>
                `${index + 1}. ${this.escapeHtml(group.title)} - <code>${this.escapeHtml(group.chatId)}</code> - ${group.approvalStatus}`,
            ),
          ].join('\n');

    await this.sendMessage(botToken, privateChatId, text);
  }

  private async handleApproveGroupCommand(
    messageText: string,
    privateChatId: string,
    botToken: string,
  ) {
    const [, rawChatId] = messageText.split(/\s+/, 2);

    if (!rawChatId) {
      await this.sendMessage(
        botToken,
        privateChatId,
        'Foydalanish: /approve_group &lt;chat_id&gt;',
      );
      return;
    }

    const group = await this.groupRegistryService.approveGroup(rawChatId);

    if (!group) {
      await this.sendMessage(
        botToken,
        privateChatId,
        `Bunday guruh topilmadi: <code>${this.escapeHtml(rawChatId)}</code>`,
      );
      return;
    }

    await this.sendMessage(
      botToken,
      privateChatId,
      `Guruh tasdiqlandi: <code>${this.escapeHtml(rawChatId)}</code>`,
    );

    await this.sendMessage(
      botToken,
      rawChatId,
      'Admin ruxsat berdi. Endi bu guruhga leadlar yuboriladi.',
    );
  }

  private async handleDenyGroupCommand(
    messageText: string,
    privateChatId: string,
    botToken: string,
  ) {
    const [, rawChatId] = messageText.split(/\s+/, 2);

    if (!rawChatId) {
      await this.sendMessage(
        botToken,
        privateChatId,
        'Foydalanish: /deny_group &lt;chat_id&gt;',
      );
      return;
    }

    const removed = await this.groupRegistryService.denyGroup(rawChatId);

    await this.sendMessage(
      botToken,
      privateChatId,
      removed
        ? `Guruh rad etildi: <code>${this.escapeHtml(rawChatId)}</code>`
        : `Bunday guruh topilmadi: <code>${this.escapeHtml(rawChatId)}</code>`,
    );
  }

  private async sendMessage(botToken: string, chatId: string, text: string) {
    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
        }),
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(`Telegram API xatosi (${chatId}): ${errorText}`);
      throw new Error(errorText);
    }
  }

  private getBotToken() {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;

    if (!botToken) {
      throw new InternalServerErrorException(
        'TELEGRAM_BOT_TOKEN o‘rnatilmagan',
      );
    }

    return botToken;
  }

  private getOwnerChatId() {
    return process.env.TELEGRAM_OWNER_CHAT_ID ?? process.env.TELEGRAM_CHAT_ID;
  }

  private getTelegramMode() {
    return process.env.TELEGRAM_MODE === 'webhook' ? 'webhook' : 'polling';
  }

  private isGroupChat(type: string) {
    return ['group', 'supergroup'].includes(type);
  }

  private isAdminUser(userId: number) {
    const adminUserId = process.env.TELEGRAM_ADMIN_USER_ID;
    const ownerChatId = this.getOwnerChatId();

    return adminUserId === String(userId) || ownerChatId === String(userId);
  }

  private shouldRemoveGroupOnFailure(error: unknown) {
    const message =
      error instanceof Error ? error.message.toLowerCase() : String(error);

    return (
      message.includes('forbidden') ||
      message.includes('chat not found') ||
      message.includes('bot was kicked')
    );
  }

  private assertWebhookSecret(secretToken?: string) {
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;

    if (!expectedSecret) {
      return;
    }

    if (secretToken !== expectedSecret) {
      throw new ForbiddenException('Webhook secret noto‘g‘ri');
    }
  }

  private escapeHtml(value: string) {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }
}
