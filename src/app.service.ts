import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getAppInfo() {
    return {
      name: 'telegram-lead-bot',
      status: 'ok',
      docs: '/docs',
      leadEndpoint: '/leads',
    };
  }
}
