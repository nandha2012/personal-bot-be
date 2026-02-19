import { Controller, Get, Query, Res } from '@nestjs/common';
import { AuthService } from './auth.service';
import { Response } from 'express';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Get('google')
  redirectToGoogle(@Res() res: Response) {
    const url = this.authService.getAuthUrl();
    res.redirect(url);
  }

  @Get('google/callback')
  async handleCallback(@Query('code') code: string, @Res() res: Response) {
    const tokens = await this.authService.getTokens(code);

    // 🔐 Store refresh_token securely in DB
    console.log(tokens.refresh_token);

    res.redirect('http://localhost:5173/sucess');
  }
}
