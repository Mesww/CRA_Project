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
  Put,
  Query,
  Req,
  UseGuards,
  UnauthorizedException,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { StaffGuard, OptionalSessionGuard } from '../auth/session.guard.js';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import { CondoService } from './condo.service.js';
import { PostTemplateService } from './post-template.service.js';
import { CondoPhotoService, type UploadedImage } from './condo-photo.service.js';

// Keep the existing listing response shape while withholding private staff fields.
function publicListing<T extends { ownerName: string; contactChannels: object; status?: string }>(listing: T): T {
  return { ...listing, ownerName: '', contactChannels: {}, status: undefined };
}

@Controller('api/condo')
export class CondoController {
  constructor(
    private readonly condoService: CondoService,
    private readonly postTemplateService: PostTemplateService,
    private readonly condoPhotoService: CondoPhotoService,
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
  async create(@Body() body: unknown) {
    return this.condoPhotoService.hydrateOne(await this.condoService.create(body));
  }

  @Get()
  @UseGuards(OptionalSessionGuard)
  async findAll(@Query() query: Record<string, unknown>, @Req() request: AuthenticatedRequest) {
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
    const result = await this.condoService.findAll(filters, staff);
    const data = await this.condoPhotoService.hydrate(result.data);
    return { ...result, data: staff ? data : data.map(publicListing) };
  }

  @Get(':id/marketing-template')
  @UseGuards(StaffGuard)
  getMarketingTemplate(@Param('id') id: string) {
    return this.postTemplateService.getMarketingTemplate(id);
  }

  @Get(':id')
  @UseGuards(OptionalSessionGuard)
  async findOne(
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
    const listing = await this.condoPhotoService.hydrateOne(await this.condoService.findOne(id, staff));
    return staff ? listing : publicListing(listing);
  }

  @Patch(':id')
  @UseGuards(StaffGuard)
  async update(@Param('id') id: string, @Body() body: unknown) {
    return this.condoPhotoService.hydrateOne(await this.condoService.update(id, body));
  }

  @Post(':id/photos')
  @UseGuards(StaffGuard)
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0, parts: 1 } }))
  addPhoto(@Param('id') id: string, @UploadedFile() file: UploadedImage) {
    return this.condoPhotoService.add(id, file);
  }

  @Put(':id/photos/:photoId')
  @UseGuards(StaffGuard)
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0, parts: 1 } }))
  replacePhoto(@Param('id') id: string, @Param('photoId') photoId: string, @UploadedFile() file: UploadedImage) {
    return this.condoPhotoService.replace(id, photoId, file);
  }

  @Patch(':id/photos/order')
  @UseGuards(StaffGuard)
  reorderPhotos(@Param('id') id: string, @Body() body: unknown) {
    const photoIds = typeof body === 'object' && body !== null && 'photoIds' in body ? (body as { photoIds: unknown }).photoIds : undefined;
    return this.condoPhotoService.reorder(id, photoIds);
  }

  @Patch(':id/photos/:photoId/cover')
  @UseGuards(StaffGuard)
  setCover(@Param('id') id: string, @Param('photoId') photoId: string) {
    return this.condoPhotoService.setCover(id, photoId);
  }

  @Delete(':id/photos/:photoId')
  @UseGuards(StaffGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async removePhoto(@Param('id') id: string, @Param('photoId') photoId: string): Promise<void> {
    await this.condoPhotoService.remove(id, photoId);
  }

  @Get(':id/photos/:photoId/file')
  @UseGuards(OptionalSessionGuard)
  async getPhotoFile(@Param('id') id: string, @Param('photoId') photoId: string, @Req() request: AuthenticatedRequest, @Res() response: Response): Promise<void> {
    const staff = !!request.principal && !request.principal.mustChangePassword;
    const photo = await this.condoPhotoService.read(id, photoId, staff);
    response.setHeader('Content-Type', photo.mimeType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(photo.bytes);
  }

  @Delete(':id')
  @UseGuards(StaffGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string): Promise<void> {
    await this.condoService.remove(id);
  }
}
