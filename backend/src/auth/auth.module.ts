import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthSession } from './entities/auth-session.entity.js';
import { Moderator } from './entities/moderator.entity.js';
import { ModeratorController } from './moderator.controller.js';
import { AdminGuard, OptionalSessionGuard, SessionGuard, StaffGuard } from './session.guard.js';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Moderator, AuthSession])],
  controllers: [AuthController, ModeratorController],
  providers: [AuthService, SessionGuard, StaffGuard, AdminGuard, OptionalSessionGuard],
  exports: [AuthService, SessionGuard, StaffGuard, AdminGuard, OptionalSessionGuard],
})
export class AuthModule {}
