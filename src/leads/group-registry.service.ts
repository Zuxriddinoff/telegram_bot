import { Injectable, Logger } from '@nestjs/common';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export type RegisteredGroup = {
  chatId: string;
  title: string;
  type: string;
  addedAt: string;
  approvalStatus: 'pending' | 'approved';
  approvedAt?: string;
};

type GroupsFile = {
  groups: RegisteredGroup[];
};

@Injectable()
export class GroupRegistryService {
  private readonly logger = new Logger(GroupRegistryService.name);
  private readonly groupsFilePath = resolve(
    process.cwd(),
    'data',
    'telegram-groups.json',
  );
  private readonly chatIdsFilePath = resolve(
    process.cwd(),
    'data',
    'chat-ids.json',
  );

  async getGroups() {
    const data = await this.readGroupsFile();
    return data.groups;
  }

  async registerGroup(group: { chatId: string; title: string; type: string }) {
    const data = await this.readGroupsFile();
    const existingGroup = data.groups.find(
      (item) => item.chatId === group.chatId,
    );

    if (existingGroup) {
      this.logger.log(
        `[GROUP_EXISTS] ${existingGroup.title} | chat_id=${existingGroup.chatId} | type=${existingGroup.type} | status=${existingGroup.approvalStatus}`,
      );
      return {
        group: existingGroup,
        isNew: false,
      };
    }

    const registeredGroup: RegisteredGroup = {
      ...group,
      addedAt: new Date().toISOString(),
      approvalStatus: 'pending',
    };

    data.groups.push(registeredGroup);
    await this.writeGroupsFile(data);

    this.logger.log(
      `[GROUP_PENDING] ${registeredGroup.title} | chat_id=${registeredGroup.chatId} | type=${registeredGroup.type} | added_at=${registeredGroup.addedAt}`,
    );

    return {
      group: registeredGroup,
      isNew: true,
    };
  }

  async approveGroup(chatId: string) {
    const data = await this.readGroupsFile();
    const group = data.groups.find((item) => item.chatId === chatId);

    if (!group) {
      return null;
    }

    group.approvalStatus = 'approved';
    group.approvedAt = new Date().toISOString();

    await this.writeGroupsFile(data);

    this.logger.log(
      `[GROUP_APPROVED] ${group.title} | chat_id=${group.chatId} | approved_at=${group.approvedAt}`,
    );
    this.logger.log(
      `[CHAT_ID_SAVED] ${group.chatId} -> ${this.chatIdsFilePath}`,
    );

    return group;
  }

  async denyGroup(chatId: string) {
    const data = await this.readGroupsFile();
    const nextGroups = data.groups.filter((group) => group.chatId !== chatId);

    if (nextGroups.length === data.groups.length) {
      return false;
    }

    await this.writeGroupsFile({ groups: nextGroups });
    this.logger.log(`[GROUP_DENIED] ${chatId}`);
    this.logger.log(`[CHAT_ID_REMOVED] ${chatId} -> ${this.chatIdsFilePath}`);

    return true;
  }

  async removeGroup(chatId: string) {
    return this.denyGroup(chatId);
  }

  async getApprovedChatIds() {
    const groups = await this.getGroups();
    return groups
      .filter((group) => group.approvalStatus === 'approved')
      .map((group) => group.chatId);
  }

  private async readGroupsFile(): Promise<GroupsFile> {
    try {
      const fileContent = await readFile(this.groupsFilePath, 'utf-8');
      const parsed = JSON.parse(fileContent) as Partial<GroupsFile>;

      if (!Array.isArray(parsed.groups)) {
        return { groups: [] };
      }

      return {
        groups: parsed.groups
          .map((group) => this.normalizeGroup(group))
          .filter((group): group is RegisteredGroup => group !== null),
      };
    } catch {
      return { groups: [] };
    }
  }

  private normalizeGroup(group: unknown): RegisteredGroup | null {
    if (typeof group !== 'object' || group === null) {
      return null;
    }

    const candidate = group as Partial<RegisteredGroup>;

    if (
      typeof candidate.chatId !== 'string' ||
      typeof candidate.title !== 'string' ||
      typeof candidate.type !== 'string' ||
      typeof candidate.addedAt !== 'string'
    ) {
      return null;
    }

    const approvalStatus =
      candidate.approvalStatus === 'pending' ||
      candidate.approvalStatus === 'approved'
        ? candidate.approvalStatus
        : 'approved';

    return {
      chatId: candidate.chatId,
      title: candidate.title,
      type: candidate.type,
      addedAt: candidate.addedAt,
      approvalStatus,
      approvedAt:
        typeof candidate.approvedAt === 'string'
          ? candidate.approvedAt
          : approvalStatus === 'approved'
            ? candidate.addedAt
            : undefined,
    };
  }

  private async writeGroupsFile(data: GroupsFile) {
    await mkdir(dirname(this.groupsFilePath), { recursive: true });
    await writeFile(this.groupsFilePath, JSON.stringify(data, null, 2));
    await this.writeChatIdsFile(data.groups);
  }

  private async writeChatIdsFile(groups: RegisteredGroup[]) {
    const chatIds = groups
      .filter((group) => group.approvalStatus === 'approved')
      .map((group) => group.chatId);
    await writeFile(this.chatIdsFilePath, JSON.stringify(chatIds, null, 2));
  }
}
