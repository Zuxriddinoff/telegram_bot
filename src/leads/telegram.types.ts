export type TelegramChat = {
  id?: number;
  title?: string;
  type?: string;
};

export type TelegramUser = {
  id?: number;
  is_bot?: boolean;
  first_name?: string;
  username?: string;
};

export type TelegramMessage = {
  message_id?: number;
  text?: string;
  chat?: TelegramChat;
  from?: TelegramUser;
  new_chat_members?: TelegramUser[];
};

export type TelegramChatMember = {
  user?: TelegramUser;
  status?: string;
};

export type TelegramMyChatMemberUpdate = {
  chat?: TelegramChat;
  from?: TelegramUser;
  old_chat_member?: TelegramChatMember;
  new_chat_member?: TelegramChatMember;
};

export type TelegramWebhookPayload = {
  update_id?: number;
  message?: TelegramMessage;
  my_chat_member?: TelegramMyChatMemberUpdate;
};
