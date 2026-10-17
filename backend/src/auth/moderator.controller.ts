import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { AdminGuard } from './session.guard.js';

@Controller('api/moderators')
@UseGuards(AdminGuard)
export class ModeratorController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  findAll() {
    return this.auth.listModerators();
  }

  @Post()
  create(@Body() body: unknown) {
    return this.auth.createModerator(body);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: unknown) {
    return this.auth.updateModerator(id, body);
  }

  @Post(':id/reset-password')
  resetPassword(@Param('id') id: string, @Body() body: unknown) {
    return this.auth.resetModeratorPassword(id, body);
  }
}
