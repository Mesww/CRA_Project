import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type Repository,
  type SelectQueryBuilder,
} from 'typeorm';
import { CondoAttributeDefinition } from './entities/condo-attribute-definition.entity.js';
import { CondoListing } from './entities/condo-listing.entity.js';
import type { CondoDetails, ContactChannels } from './types/condo.types.js';
import {
  buildDetailsSchema,
  ContactChannelsSchema,
} from './validation/condo.schemas.js';

const LISTING_FIELDS = new Set([
  'propertyCode',
  'condoName',
  'price',
  'bathrooms',
  'bedrooms',
  'size',
  'ownerName',
  'contactChannels',
  'details',
  'status',
  'latitude',
  'longitude',
  'googleMapsUrl',
]);

const SORT_FIELDS = new Set([
  'id',
  'propertyCode',
  'condoName',
  'price',
  'bathrooms',
  'bedrooms',
  'size',
  'ownerName',
  'status',
  'createdAt',
]);

const QUERY_FIELDS = new Set([
  'id',
  'propertyCode',
  'condoName',
  'ownerName',
  'search',
  'minPrice',
  'maxPrice',
  'minBathrooms',
  'maxBathrooms',
  'minBedrooms',
  'maxBedrooms',
  'minSize',
  'maxSize',
  'contactChannels',
  'details',
  'sortBy',
  'sortOrder',
  'limit',
  'offset',
  'status',
  'columnFilters',
]);

const RANGE_FIELDS = [
  ['minPrice', 'maxPrice', 'price', 0],
  ['minBathrooms', 'maxBathrooms', 'bathrooms', 0],
  ['minBedrooms', 'maxBedrooms', 'bedrooms', 0],
  ['minSize', 'maxSize', 'size', 1],
] as const;

const POSTGRES_INTEGER_MAX = 2_147_483_647;
const POSTGRES_BIGINT_MAX = '9223372036854775807';

type ListingInput = Partial<
  Pick<
    CondoListing,
    | 'propertyCode'
    | 'condoName'
    | 'price'
    | 'bathrooms'
    | 'bedrooms'
    | 'size'
    | 'ownerName'
    | 'contactChannels'
    | 'details'
    | 'status'
    | 'latitude'
    | 'longitude'
    | 'googleMapsUrl'
  >
>;

export interface CondoListQuery {
  id?: string;
  propertyCode?: string;
  condoName?: string;
  ownerName?: string;
  search?: string;
  contactChannels?: ContactChannels;
  details?: CondoDetails;
  ranges: Partial<Record<'price' | 'bathrooms' | 'bedrooms' | 'size', Range>>;
  sortBy: string;
  sortOrder: 'ASC' | 'DESC';
  limit: number;
  offset: number;
  status?: CondoListing['status'];
  columnFilters: ColumnFilter[];
}

interface Range {
  min?: number;
  max?: number;
}

interface ColumnFilter {
  field: string;
  operator: string;
  value: string | number;
}

interface QueryBuilderFactory {
  createQueryBuilder(alias: string): SelectQueryBuilder<CondoListing>;
}

@Injectable()
export class CondoService {
  constructor(
    @InjectRepository(CondoListing)
    private readonly listings: Repository<CondoListing> & QueryBuilderFactory,
    @InjectRepository(CondoAttributeDefinition)
    private readonly definitions: Repository<CondoAttributeDefinition>,
  ) {}

  async create(body: unknown): Promise<CondoListing> {
    const input = validateListingBody(body, false);
    await this.validateNestedFields(input);

    const listing = this.listings.create(input as CondoListing);
    try {
      return await this.listings.save(listing);
    } catch (error) {
      throwPersistenceError(error);
    }
  }

  async findAll(query: Record<string, unknown>, staff = false): Promise<{
    data: CondoListing[];
    total: number;
    limit: number;
    offset: number;
  }> {
    const parsed = await this.parseListQuery(query, staff);
    const qb = this.listings.createQueryBuilder('listing');

    if (staff) {
      if (parsed.status !== undefined) qb.andWhere('listing.status = :status', { status: parsed.status });
    } else {
      qb.andWhere("listing.status = 'published'");
    }

    if (parsed.id !== undefined) {
      qb.andWhere('listing.id = :id', { id: parsed.id });
    }
    for (const [field, value] of [
      ['propertyCode', parsed.propertyCode],
      ['condoName', parsed.condoName],
      ['ownerName', parsed.ownerName],
    ] as const) {
      if (value !== undefined) {
        qb.andWhere(`listing.${field} ILIKE :${field}`, {
          [field]: `%${value}%`,
        });
      }
    }
    if (parsed.search !== undefined) {
      qb.andWhere(
        staff
          ? '(listing.propertyCode ILIKE :search OR listing.condoName ILIKE :search OR listing.ownerName ILIKE :search)'
          : '(listing.propertyCode ILIKE :search OR listing.condoName ILIKE :search)',
        { search: `%${parsed.search}%` },
      );
    }

    for (const [field, range] of Object.entries(parsed.ranges) as [
      keyof CondoListQuery['ranges'],
      Range,
    ][]) {
      if (range.min !== undefined) {
        qb.andWhere(`listing.${field} >= :${field}Min`, {
          [`${field}Min`]: range.min,
        });
      }
      if (range.max !== undefined) {
        qb.andWhere(`listing.${field} <= :${field}Max`, {
          [`${field}Max`]: range.max,
        });
      }
    }
    if (parsed.contactChannels !== undefined) {
      qb.andWhere(
        'listing.contact_channels @> CAST(:contactChannels AS jsonb)',
        { contactChannels: JSON.stringify(parsed.contactChannels) },
      );
    }
    if (parsed.details !== undefined) {
      qb.andWhere('listing.details @> CAST(:details AS jsonb)', {
        details: JSON.stringify(parsed.details),
      });
    }
    parsed.columnFilters.forEach((filter, index) => {
      applyColumnFilter(qb, filter, index);
    });

    qb.orderBy(`listing.${parsed.sortBy}`, parsed.sortOrder);
    if (parsed.sortBy !== 'id') qb.addOrderBy('listing.id', 'DESC');
    const [data, total] = await qb
      .skip(parsed.offset)
      .take(parsed.limit)
      .getManyAndCount();
    return { data, total, limit: parsed.limit, offset: parsed.offset };
  }

  async findOne(id: string, staff = false): Promise<CondoListing> {
    assertId(id);
    const listing = await this.listings.findOneBy(staff ? { id } : { id, status: 'published' });
    if (!listing) {
      throw new NotFoundException(`Condo listing ${id} was not found`);
    }
    return listing;
  }

  async update(id: string, body: unknown): Promise<CondoListing> {
    assertId(id);
    const input = validateListingBody(body, true);
    if (Object.keys(input).length === 0) {
      throw new BadRequestException('PATCH body must contain at least one field');
    }
    await this.validateNestedFields(input);

    const listing = await this.findOne(id, true);
    Object.assign(listing, input);
    try {
      return await this.listings.save(listing);
    } catch (error) {
      throwPersistenceError(error);
    }
  }

  async remove(id: string): Promise<void> {
    assertId(id);
    throw new ForbiddenException('Condo listings cannot be deleted; archive the listing instead');
  }

  private async validateNestedFields(input: ListingInput): Promise<void> {
    if (input.contactChannels !== undefined) {
      const result = ContactChannelsSchema.safeParse(input.contactChannels);
      if (!result.success) {
        throw validationError('contactChannels', result.error.message);
      }
    }
    if (input.details !== undefined) {
      try {
        const defs = await this.definitions.find();
        const result = buildDetailsSchema(defs).safeParse(input.details);
        if (!result.success) {
          throw validationError('details', result.error.message);
        }
      } catch (error) {
        if (error instanceof BadRequestException) throw error;
        throw error;
      }
    }
  }

  private async parseListQuery(
    query: Record<string, unknown>,
    staff: boolean,
  ): Promise<CondoListQuery> {
    assertPlainObject(query, 'query');
    for (const key of Object.keys(query)) {
      if (!QUERY_FIELDS.has(key)) {
        throw new BadRequestException(`Unknown query parameter: ${key}`);
      }
    }

    const id = parsePositiveId(query.id, 'id');
    const propertyCode = parseSearchValue(query.propertyCode, 'propertyCode');
    const condoName = parseSearchValue(query.condoName, 'condoName');
    const ownerName = parseSearchValue(query.ownerName, 'ownerName');
    const search = parseSearchValue(query.search, 'search');
    const ranges: CondoListQuery['ranges'] = {};
    for (const [minKey, maxKey, field, lowerBound] of RANGE_FIELDS) {
      const min = parseRangeValue(query[minKey], minKey, lowerBound);
      const max = parseRangeValue(query[maxKey], maxKey, lowerBound);
      if (min !== undefined && max !== undefined && min > max) {
        throw new BadRequestException(`${minKey} must be less than or equal to ${maxKey}`);
      }
      if (min !== undefined || max !== undefined) ranges[field] = { min, max };
    }

    const contactChannels = await this.parseContactFilter(query.contactChannels);
    const details = await this.parseDetailsFilter(query.details);
    const sortBy = parseSortBy(query.sortBy);
    const sortOrder = parseSortOrder(query.sortOrder);
    const limit = parseInteger(query.limit, 'limit', 20, 1, 100);
    const offset = parseInteger(query.offset, 'offset', 0, 0);
    let status: CondoListing['status'] | undefined;
    if (query.status !== undefined) {
      const value = queryValue(query.status, 'status');
      if (value !== 'draft' && value !== 'published' && value !== 'archived') {
        throw new BadRequestException('status must be draft, published, or archived');
      }
      status = value;
    }
    const columnFilters = parseColumnFilters(query.columnFilters, staff);

    if (!staff && (ownerName !== undefined || contactChannels !== undefined || sortBy === 'ownerName' || columnFilters.some((filter) => filter.field === 'ownerName'))) {
      throw new BadRequestException('Owner filters require scope=staff');
    }

    return {
      id,
      propertyCode,
      condoName,
      ownerName,
      search,
      ranges,
      contactChannels,
      details,
      sortBy,
      sortOrder,
      limit,
      offset,
      status,
      columnFilters,
    };
  }

  private async parseContactFilter(value: unknown): Promise<ContactChannels | undefined> {
    if (value === undefined) return undefined;
    const parsed = parseJsonObject(value, 'contactChannels');
    const result = ContactChannelsSchema.safeParse(parsed);
    if (!result.success) {
      throw validationError('contactChannels', result.error.message);
    }
    return result.data;
  }

  private async parseDetailsFilter(value: unknown): Promise<CondoDetails | undefined> {
    if (value === undefined) return undefined;
    const parsed = parseJsonObject(value, 'details');
    const defs = await this.definitions.find();
    const result = buildDetailsSchema(defs).safeParse(parsed);
    if (!result.success) throw validationError('details', result.error.message);
    return result.data as CondoDetails;
  }
}

const COLUMN_FIELDS = new Set([
  'id', 'propertyCode', 'condoName', 'price', 'bedrooms', 'bathrooms',
  'size', 'ownerName', 'createdAt', 'status',
]);
const TEXT_COLUMN_FIELDS = new Set(['propertyCode', 'condoName', 'ownerName']);
const NUMBER_COLUMN_FIELDS = new Set(['price', 'bedrooms', 'bathrooms', 'size']);

function parseColumnFilters(value: unknown, staff: boolean): ColumnFilter[] {
  if (value === undefined) return [];
  const text = queryValue(value, 'columnFilters')!;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BadRequestException('columnFilters must be valid JSON');
  }
  if (!Array.isArray(raw)) throw new BadRequestException('columnFilters must be a JSON array');
  if (raw.length > 20) throw new BadRequestException('columnFilters must contain at most 20 filters');
  return raw.map((entry, index) => {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new BadRequestException(`columnFilters[${index}] must be an object`);
    }
    const keys = Object.keys(entry);
    if (keys.length !== 3 || !['field', 'operator', 'value'].every((key) => key in entry)) {
      throw new BadRequestException(`columnFilters[${index}] must contain field, operator, and value`);
    }
    const { field, operator, value: rawValue } = entry as Record<string, unknown>;
    if (typeof field !== 'string' || !COLUMN_FIELDS.has(field)) {
      throw new BadRequestException(`columnFilters[${index}].field is not filterable`);
    }
    if (field === 'status' && !staff) {
      throw new BadRequestException('status column filters require scope=staff');
    }
    if (typeof operator !== 'string') {
      throw new BadRequestException(`columnFilters[${index}].operator is invalid for ${field}`);
    }
    if (field === 'id') {
      if (operator !== 'equals') throw new BadRequestException('id supports only the equals operator');
      if (typeof rawValue !== 'string' || !isPostgresBigintId(rawValue)) {
        throw new BadRequestException('columnFilters id value must be a positive decimal integer');
      }
      return { field, operator, value: rawValue };
    }
    if (TEXT_COLUMN_FIELDS.has(field)) {
      if (!['contains', 'equals', 'startsWith', 'endsWith'].includes(operator)) {
        throw new BadRequestException(`${field} has an unsupported text operator`);
      }
      if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
        throw new BadRequestException(`columnFilters ${field} value must be a nonblank string`);
      }
      return { field, operator, value: rawValue };
    }
    if (NUMBER_COLUMN_FIELDS.has(field)) {
      if (!['=', '!=', '>', '>=', '<', '<='].includes(operator)) {
        throw new BadRequestException(`${field} has an unsupported numeric operator`);
      }
      const minimum = field === 'size' ? 1 : 0;
      if (typeof rawValue !== 'string' || !/^\d+$/.test(rawValue)) {
        throw new BadRequestException(`columnFilters ${field} value must be a decimal integer`);
      }
      const numeric = Number(rawValue);
      if (!Number.isSafeInteger(numeric) || numeric < minimum || numeric > POSTGRES_INTEGER_MAX) {
        throw new BadRequestException(`columnFilters ${field} value must be from ${minimum} through ${POSTGRES_INTEGER_MAX}`);
      }
      return { field, operator, value: numeric };
    }
    if (field === 'createdAt') {
      if (!['is', 'after', 'onOrAfter', 'before', 'onOrBefore'].includes(operator)) {
        throw new BadRequestException('createdAt has an unsupported date operator');
      }
      if (typeof rawValue !== 'string' || !isRealCalendarDate(rawValue)) {
        throw new BadRequestException('columnFilters createdAt value must be a real YYYY-MM-DD date');
      }
      return { field, operator, value: rawValue };
    }
    if (field === 'status') {
      if (operator !== 'is') throw new BadRequestException('status supports only the is operator');
      if (rawValue !== 'draft' && rawValue !== 'published' && rawValue !== 'archived') {
        throw new BadRequestException('status value must be draft, published, or archived');
      }
      return { field, operator, value: rawValue };
    }
    throw new BadRequestException(`columnFilters[${index}] is invalid`);
  });
}

function isRealCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function applyColumnFilter(
  qb: SelectQueryBuilder<CondoListing>,
  filter: ColumnFilter,
  index: number,
): void {
  const field = `listing.${filter.field}`;
  const parameter = `columnFilter${index}`;
  if (TEXT_COLUMN_FIELDS.has(filter.field)) {
    const escaped = String(filter.value).replace(/[\\%_]/g, '\\$&');
    const pattern = filter.operator === 'contains' ? `%${escaped}%`
      : filter.operator === 'startsWith' ? `${escaped}%`
        : filter.operator === 'endsWith' ? `%${escaped}` : escaped;
    qb.andWhere(`${field} ILIKE :${parameter}`, { [parameter]: pattern });
    return;
  }
  if (filter.field === 'createdAt') {
    const midnight = `${filter.value}T00:00:00.000Z`;
    const nextDay = new Date(Date.parse(midnight) + 86_400_000).toISOString();
    const clauses: Record<string, string> = {
      is: `${field} >= :${parameter} AND ${field} < :${parameter}End`,
      after: `${field} >= :${parameter}End`,
      onOrAfter: `${field} >= :${parameter}`,
      before: `${field} < :${parameter}`,
      onOrBefore: `${field} < :${parameter}End`,
    };
    qb.andWhere(clauses[filter.operator]!, { [parameter]: midnight, [`${parameter}End`]: nextDay });
    return;
  }
  const operator = filter.field === 'id' ? '=' : filter.field === 'status' ? '=' : filter.operator;
  qb.andWhere(`${field} ${operator} :${parameter}`, { [parameter]: filter.value });
}

function validateListingBody(body: unknown, partial: boolean): ListingInput {
  assertPlainObject(body, 'body');
  if (!partial && 'status' in body) {
    throw new BadRequestException('New listings start as draft');
  }
  for (const key of Object.keys(body)) {
    if (!LISTING_FIELDS.has(key)) {
      throw new BadRequestException(`Unknown listing field: ${key}`);
    }
  }
  if (!partial) {
    for (const field of ['propertyCode', 'condoName', 'price', 'size', 'ownerName']) {
      if (!(field in body)) {
        throw new BadRequestException(`Missing required field: ${field}`);
      }
    }
  }

  const input: ListingInput = {};
  const strings: Array<['propertyCode' | 'condoName' | 'ownerName', number]> = [
    ['propertyCode', 50],
    ['condoName', 255],
    ['ownerName', 255],
  ];
  for (const [field, max] of strings) {
    if (field in body) input[field] = validateString(body[field], field, max);
  }
  for (const field of ['price', 'bathrooms', 'bedrooms', 'size'] as const) {
    if (field in body) {
      const minimum = field === 'size' ? 1 : 0;
      input[field] = validateInteger(body[field], field, minimum);
    }
  }
  if ('contactChannels' in body) {
    assertJsonObject(body.contactChannels, 'contactChannels');
    input.contactChannels = body.contactChannels as ContactChannels;
  }
  if ('details' in body) {
    assertJsonObject(body.details, 'details');
    input.details = body.details as CondoDetails;
  }
  if ('status' in body) {
    if (body.status !== 'draft' && body.status !== 'published' && body.status !== 'archived') {
      throw new BadRequestException('status must be draft, published, or archived');
    }
    input.status = body.status;
  }
  const hasLatitude = 'latitude' in body;
  const hasLongitude = 'longitude' in body;
  if (hasLatitude !== hasLongitude) {
    throw new BadRequestException('latitude and longitude must be supplied together');
  }
  if (hasLatitude) {
    const latitude = body.latitude;
    const longitude = body.longitude;
    if (partial && latitude === null && longitude === null) {
      input.latitude = null;
      input.longitude = null;
    } else {
      input.latitude = validateCoordinate(latitude, 'latitude', -90, 90);
      input.longitude = validateCoordinate(longitude, 'longitude', -180, 180);
    }
  }
  if ('googleMapsUrl' in body) {
    if (body.googleMapsUrl === null && partial) {
      input.googleMapsUrl = null;
    } else {
      input.googleMapsUrl = validateGoogleMapsUrl(body.googleMapsUrl);
    }
  }
  return input;
}

function validateCoordinate(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new BadRequestException(`${field} must be a finite number from ${min} through ${max}`);
  }
  return value;
}

function validateGoogleMapsUrl(value: unknown): string {
  const maxLength = 2048;
  if (typeof value !== 'string' || value.length === 0 || value.length > maxLength || value.trim() !== value) {
    throw new BadRequestException(`googleMapsUrl must be a nonblank HTTPS Google Maps URL of at most ${maxLength} characters`);
  }
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new BadRequestException('googleMapsUrl must be a valid HTTPS Google Maps URL');
  }
  const host = parsed.hostname.toLowerCase();
  const regularMapsHost = ['google.com', 'google.co.th'].some((domain) =>
    host === domain || host === `maps.${domain}` || host === `www.${domain}`,
  );
  const allowed = parsed.protocol === 'https:' && !parsed.username && !parsed.password && (
    (regularMapsHost && parsed.pathname.toLowerCase().startsWith('/maps')) ||
    (host === 'maps.app.goo.gl' && parsed.pathname !== '/') ||
    (host === 'goo.gl' && parsed.pathname.toLowerCase().startsWith('/maps'))
  );
  if (!allowed) throw new BadRequestException('googleMapsUrl must be a valid HTTPS Google Maps sharing URL');
  return value;
}

function assertPlainObject(value: unknown, field: string): asserts value is Record<string, any> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException(`${field} must be a JSON object`);
  }
}

function assertJsonObject(value: unknown, field: string): void {
  assertPlainObject(value, field);
}

function validateString(value: unknown, field: string, max: number): string {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > max) {
    throw new BadRequestException(`${field} must be a nonblank string of at most ${max} characters`);
  }
  return value;
}

function validateInteger(value: unknown, field: string, minimum: number): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < minimum ||
    value > POSTGRES_INTEGER_MAX
  ) {
    throw new BadRequestException(
      `${field} must be an integer from ${minimum} through ${POSTGRES_INTEGER_MAX}`,
    );
  }
  return value;
}

function validationError(field: string, message: string): BadRequestException {
  return new BadRequestException(`${field} is invalid: ${message}`);
}

function assertId(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !isPostgresBigintId(value)) {
    throw new BadRequestException('id must be a positive decimal integer');
  }
}

function isPostgresBigintId(value: string): boolean {
  return (
    /^[1-9]\d*$/.test(value) &&
    (value.length < POSTGRES_BIGINT_MAX.length ||
      (value.length === POSTGRES_BIGINT_MAX.length &&
        value <= POSTGRES_BIGINT_MAX))
  );
}

function queryValue(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.length === 0) {
    throw new BadRequestException(`${field} must be supplied once as a non-empty value`);
  }
  return value;
}

function parsePositiveId(value: unknown, field: string): string | undefined {
  const text = queryValue(value, field);
  if (text === undefined) return undefined;
  if (!isPostgresBigintId(text)) {
    throw new BadRequestException(`${field} must be a positive decimal integer`);
  }
  return text;
}

function parseSearchValue(value: unknown, field: string): string | undefined {
  const text = queryValue(value, field);
  if (text === undefined || text.trim().length === 0) {
    if (text === undefined) return undefined;
    throw new BadRequestException(`${field} must not be blank`);
  }
  return text;
}

function parseRangeValue(value: unknown, field: string, minimum: number): number | undefined {
  const text = queryValue(value, field);
  if (text === undefined) return undefined;
  return parseInteger(text, field, undefined, minimum, POSTGRES_INTEGER_MAX);
}

function parseInteger(
  value: unknown,
  field: string,
  defaultValue?: number,
  minimum = 0,
  maximum?: number,
): number {
  if (value === undefined) {
    if (defaultValue !== undefined) return defaultValue;
    throw new BadRequestException(`${field} is required`);
  }
  const text = queryValue(value, field)!;
  if (!/^\d+$/.test(text)) {
    throw new BadRequestException(`${field} must be a decimal integer`);
  }
  const parsed = Number(text);
  if (!Number.isSafeInteger(parsed) || parsed < minimum || (maximum !== undefined && parsed > maximum)) {
    const maximumMessage = maximum === undefined ? '' : ` and at most ${maximum}`;
    throw new BadRequestException(`${field} must be at least ${minimum}${maximumMessage}`);
  }
  return parsed;
}

function parseJsonObject(value: unknown, field: string): Record<string, unknown> {
  const text = queryValue(value, field)!;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BadRequestException(`${field} must be valid JSON`);
  }
  assertJsonObject(parsed, field);
  return parsed as Record<string, unknown>;
}

function parseSortBy(value: unknown): string {
  const text = queryValue(value, 'sortBy') ?? 'id';
  if (!SORT_FIELDS.has(text)) {
    throw new BadRequestException(`sortBy must be one of: ${[...SORT_FIELDS].join(', ')}`);
  }
  return text;
}

function parseSortOrder(value: unknown): 'ASC' | 'DESC' {
  const text = queryValue(value, 'sortOrder') ?? 'desc';
  if (text !== 'asc' && text !== 'desc') {
    throw new BadRequestException('sortOrder must be asc or desc');
  }
  return text.toUpperCase() as 'ASC' | 'DESC';
}

function throwPersistenceError(error: unknown): never {
  const candidate = error as { code?: string; driverError?: { code?: string } };
  if (candidate.code === '23505' || candidate.driverError?.code === '23505') {
    throw new ConflictException('propertyCode must be unique');
  }
  throw error;
}
