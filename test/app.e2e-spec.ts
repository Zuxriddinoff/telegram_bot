import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { AppController } from '../src/app.controller';
import { AppModule } from '../src/app.module';
import { CreateLeadDto } from '../src/leads/dto/create-lead.dto';
import { LeadsController } from '../src/leads/leads.controller';

describe('AppModule', () => {
  let moduleFixture: TestingModule;

  beforeEach(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
  });

  it('should expose app info from the root controller', () => {
    const appController = moduleFixture.get(AppController);

    expect(appController.getAppInfo()).toEqual({
      name: 'telegram-lead-bot',
      status: 'ok',
      docs: '/docs',
      leadEndpoint: '/leads',
    });
  });

  it('should register the leads controller', () => {
    const leadsController = moduleFixture.get(LeadsController);

    expect(leadsController).toBeDefined();
  });

  it('should reject an invalid lead payload', async () => {
    const dto = new CreateLeadDto();
    dto.name = '';
    dto.phone = '12345';

    const errors = await validate(dto);

    expect(errors).toHaveLength(2);
  });
});
