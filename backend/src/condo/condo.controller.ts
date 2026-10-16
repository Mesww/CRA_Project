import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CondoService } from './condo.service.js';
import { PostTemplateService } from './post-template.service.js';

@Controller('api/condo')
export class CondoController {
  constructor(
    private readonly condoService: CondoService,
    private readonly postTemplateService: PostTemplateService,
  ) {}

  @Get('post-templates')
  findPostTemplates() {
    return this.postTemplateService.findAll();
  }

  @Post('post-generations')
  generatePost(@Body() body: unknown) {
    return this.postTemplateService.generate(body);
  }

  @Post()
  create(@Body() body: unknown) {
    return this.condoService.create(body);
  }

  @Get()
  findAll(@Query() query: Record<string, unknown>) {
    return this.condoService.findAll(query);
  }

  @Get(':id/marketing-template')
  getMarketingTemplate(@Param('id') id: string) {
    return this.postTemplateService.getMarketingTemplate(id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.condoService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: unknown) {
    return this.condoService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string): Promise<void> {
    await this.condoService.remove(id);
  }
}
