import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { CondoListing } from './entities/condo-listing.entity.js';
import { CondoPostTemplate } from './entities/condo-post-template.entity.js';
import {
  renderPostTemplate,
  validatePostTemplateContent,
} from './post-template-renderer.js';

const POSTGRES_BIGINT_MAX = '9223372036854775807';

export interface PostTemplateSummary {
  id: string;
  key: string;
  name: string;
  locale: string;
}

const STANDARD_LISTING_TEMPLATE_KEY = 'standard-listing';

@Injectable()
export class PostTemplateService {
  constructor(
    @InjectRepository(CondoPostTemplate)
    private readonly templates: Repository<CondoPostTemplate>,
    @InjectRepository(CondoListing)
    private readonly listings: Repository<CondoListing>,
  ) {}

  async findAll(): Promise<
    Array<PostTemplateSummary & { content: string }>
  > {
    const templates = await this.templates.find({ order: { key: 'ASC' } });
    return templates.map((template) => {
      validatePostTemplateContent(template.content);
      return this.toTemplateResponse(template);
    });
  }

  async generate(body: unknown): Promise<{
    text: string;
    listing: Pick<CondoListing, 'id' | 'propertyCode' | 'condoName'>;
    template: PostTemplateSummary;
  }> {
    const input = validateGenerationBody(body);
    const listing = await this.listings.findOneBy({ id: input.listingId });
    if (!listing) {
      throw new NotFoundException(`Condo listing ${input.listingId} was not found`);
    }
    const template = await this.templates.findOneBy({ id: input.templateId });
    if (!template) {
      throw new NotFoundException(`Condo post template ${input.templateId} was not found`);
    }
    if (typeof listing.condoName !== 'string' || listing.condoName.trim().length === 0) {
      throw new BadRequestException('Condo listing condoName must be a nonblank string');
    }
    if (typeof listing.price !== 'number' || !Number.isFinite(listing.price)) {
      throw new BadRequestException('Condo listing price must be a usable number');
    }
    const text = renderPostTemplate(template.content, listing);
    return {
      text,
      listing: {
        id: listing.id,
        propertyCode: listing.propertyCode,
        condoName: listing.condoName,
      },
      template: this.toTemplateSummary(template),
    };
  }

  async getMarketingTemplate(id: string): Promise<{ content: string }> {
    const listingId = parseId(id, 'id');
    const listing = await this.listings.findOneBy({ id: listingId });
    if (!listing) {
      throw new NotFoundException(`Condo listing ${listingId} was not found`);
    }
    const template = await this.templates.findOneBy({ key: STANDARD_LISTING_TEMPLATE_KEY });
    if (!template) {
      throw new NotFoundException(
        `Condo post template ${STANDARD_LISTING_TEMPLATE_KEY} was not found`,
      );
    }
    return { content: renderPostTemplate(template.content, listing) };
  }

  private toTemplateSummary(template: CondoPostTemplate): PostTemplateSummary {
    return {
      id: template.id,
      key: template.key,
      name: template.name,
      locale: template.locale,
    };
  }

  private toTemplateResponse(
    template: CondoPostTemplate,
  ): PostTemplateSummary & { content: string } {
    return { ...this.toTemplateSummary(template), content: template.content };
  }
}

function validateGenerationBody(body: unknown): {
  listingId: string;
  templateId: string;
} {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('body must be a JSON object');
  }
  const keys = Object.keys(body);
  for (const key of keys) {
    if (key !== 'listingId' && key !== 'templateId') {
      throw new BadRequestException(`Unknown post-generation field: ${key}`);
    }
  }
  const record = body as Record<string, unknown>;
  if (!('listingId' in record)) {
    throw new BadRequestException('Missing required field: listingId');
  }
  if (!('templateId' in record)) {
    throw new BadRequestException('Missing required field: templateId');
  }
  return {
    listingId: parseId(record.listingId, 'listingId'),
    templateId: parseId(record.templateId, 'templateId'),
  };
}

function parseId(value: unknown, field: string): string {
  if (
    typeof value !== 'string' ||
    !/^[1-9]\d*$/.test(value) ||
    (value.length > POSTGRES_BIGINT_MAX.length ||
      (value.length === POSTGRES_BIGINT_MAX.length && value > POSTGRES_BIGINT_MAX))
  ) {
    throw new BadRequestException(`${field} must be a positive decimal integer`);
  }
  return value;
}
