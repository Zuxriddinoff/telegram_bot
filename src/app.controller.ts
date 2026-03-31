import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';

@ApiTags('App')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'API holatini tekshirish' })
  @ApiOkResponse({
    description: 'Servis ishlayotganini bildiradi',
    schema: {
      example: {
        name: 'telegram-lead-bot',
        status: 'ok',
        docs: '/docs',
        leadEndpoint: '/leads',
      },
    },
  })
  getAppInfo() {
    return this.appService.getAppInfo();
  }
}
