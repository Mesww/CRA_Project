import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import { StaffGuard, OptionalSessionGuard } from '../auth/session.guard.js';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import { CondoService } from './condo.service.js';
import { PostTemplateService } from './post-template.service.js';

@Controller('api/condo')
export class CondoController {
  constructor(
    private readonly condoService: CondoService,
    private readonly postTemplateService: PostTemplateService,
  ) {}

  @Get('post-templates')
  @UseGuards(StaffGuard)
  findPostTemplates() {
    return this.postTemplateService.findAll();
  }

  @Post('post-generations')
  @UseGuards(StaffGuard)
  generatePost(@Body() body: unknown) {
    return this.postTemplateService.generate(body);
  }

  @Get('post-templates/:id')
  @UseGuards(StaffGuard)
  findPostTemplate(@Param('id') id: string) {
    return this.postTemplateService.findOne(id);
  }

  @Post('post-templates')
  @UseGuards(StaffGuard)
  createPostTemplate(@Body() body: unknown) {
    return this.postTemplateService.create(body);
  }

  @Patch('post-templates/:id')
  @UseGuards(StaffGuard)
  updatePostTemplate(@Param('id') id: string, @Body() body: unknown) {
    return this.postTemplateService.update(id, body);
  }

  @Delete('post-templates/:id')
  @UseGuards(StaffGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async removePostTemplate(@Param('id') id: string): Promise<void> {
    await this.postTemplateService.remove(id);
  }

  @Post()
  @UseGuards(StaffGuard)
  create(@Body() body: unknown) {
    return this.condoService.create(body);
  }

  @Get()
  @UseGuards(OptionalSessionGuard)
  findAll(@Query() query: Record<string, unknown>, @Req() request: AuthenticatedRequest) {
    const scope = query.scope;
    if (scope !== undefined && scope !== 'staff') {
      throw new BadRequestException('scope must be staff');
    }
    const staff = scope === 'staff';
    if (staff && !request.principal) throw new UnauthorizedException();
    if (staff && request.principal?.mustChangePassword) throw new ForbiddenException('Password change required');
    if (!staff && query.status !== undefined) {
      throw new BadRequestException('status filters require scope=staff');
    }
    const filters = { ...query };
    delete filters.scope;
    return this.condoService.findAll(filters, staff);
  }

  @Get(':id/marketing-template')
  @UseGuards(StaffGuard)
  getMarketingTemplate(@Param('id') id: string) {
    return this.postTemplateService.getMarketingTemplate(id);
  }

  @Get(':id')
  @UseGuards(OptionalSessionGuard)
  findOne(
    @Param('id') id: string,
    @Query('scope') scope: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    if (scope !== undefined && scope !== 'staff') {
      throw new BadRequestException('scope must be staff');
    }
    const staff = scope === 'staff';
    if (staff && !request.principal) throw new UnauthorizedException();
    if (staff && request.principal?.mustChangePassword) throw new ForbiddenException('Password change required');
    return this.condoService.findOne(id, staff);
  }

  @Patch(':id')
  @UseGuards(StaffGuard)
  update(@Param('id') id: string, @Body() body: unknown) {
    return this.condoService.update(id, body);
  }

  @Delete(':id')
  @UseGuards(StaffGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string): Promise<void> {
    await this.condoService.remove(id);
  }
}
