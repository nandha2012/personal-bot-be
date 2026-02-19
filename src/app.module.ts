import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { DriveModule } from './drive/drive.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), AuthModule, DriveModule],
})
export class AppModule {}
