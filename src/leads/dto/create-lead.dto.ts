import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsPhoneNumber,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateLeadDto {
  @ApiProperty({
    example: 'Ali Valiyev',
    description: 'Landing pagedan kelgan mijoz ismi',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({
    example: '+998901234567',
    description: 'Mijoz telefon raqami',
  })
  @IsPhoneNumber()
  phone: string;
}
