import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Auth, AuthCtx } from '../auth/auth.guard';
import { ChatDto } from './nomi.dto';
import { NomiService } from './nomi.service';

@Controller('nomi')
export class NomiController {
  constructor(private readonly nomi: NomiService) {}

  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @HttpCode(200)
  @Post('chat')
  chat(@Auth() a: AuthCtx, @Body() dto: ChatDto) {
    return this.nomi.chat(a, dto);
  }
}
