import { BadRequestException } from '@nestjs/common';
import type { CondoListing } from './entities/condo-listing.entity.js';

export const POST_TEMPLATE_SCALAR_FIELDS = [
  'propertyCode',
  'condoName',
  'price',
  'bedrooms',
  'bathrooms',
  'size',
  'floor',
  'amenities',
  'view',
] as const;

export const POST_TEMPLATE_OPTIONAL_FIELDS = [
  ...POST_TEMPLATE_SCALAR_FIELDS,
  'furnished',
] as const;

export const POST_TEMPLATE_SELLING_POINT_FIELDS = [
  'furnished',
  'amenities',
  'view',
  'floor',
] as const;

type OptionalField = (typeof POST_TEMPLATE_OPTIONAL_FIELDS)[number];
type SellingPointField = (typeof POST_TEMPLATE_SELLING_POINT_FIELDS)[number];

interface TemplateValue {
  values: Record<string, string>;
  available: Set<string>;
}

interface TextNode {
  kind: 'text';
  value: string;
}

interface IfNode {
  kind: 'if';
  field: OptionalField;
  children: Node[];
}

interface SellingPointNode {
  kind: 'sellingPoint';
  field: SellingPointField;
  children: Node[];
}

type Node = TextNode | IfNode | SellingPointNode;

interface StackEntry {
  kind: 'if' | 'sellingPoint';
  field: OptionalField | SellingPointField;
  children: Node[];
}

const TOKEN_PATTERN = /{{([\s\S]*?)}}/g;
const PLACEHOLDER_PATTERN = /@@@POST_TEMPLATE_FIELD:([A-Za-z]+)@@@/g;
const SUPPORTED_SCALAR_FIELDS = new Set<string>(POST_TEMPLATE_SCALAR_FIELDS);
const SUPPORTED_OPTIONAL_FIELDS = new Set<string>(POST_TEMPLATE_OPTIONAL_FIELDS);
const SUPPORTED_SELLING_POINT_FIELDS = new Set<string>(
  POST_TEMPLATE_SELLING_POINT_FIELDS,
);

/**
 * The renderer is intentionally a small, data-only language. Its grammar is
 * parsed before rendering so a bad stored template cannot silently leak tokens
 * or turn into misleading copy.
 */
export function validatePostTemplateContent(content: unknown): void {
  parseTemplate(content);
}

export function renderPostTemplate(
  content: unknown,
  listing: CondoListing,
): string {
  const nodes = parseTemplate(content);
  const templateValue = buildTemplateValue(listing);
  const rendered = renderNodes(nodes, templateValue, false);
  const cleaned = cleanRenderedText(rendered);
  if (!cleaned || /{{[\s\S]*?}}/.test(cleaned)) {
    throw invalidTemplate('template rendered no usable text or retained tokens');
  }
  return cleaned;
}

function parseTemplate(content: unknown): Node[] {
  if (typeof content !== 'string' || content.trim().length === 0) {
    throw invalidTemplate('content must be a nonblank string');
  }
  if (content.includes('@@@POST_TEMPLATE_FIELD:')) {
    throw invalidTemplate('reserved internal marker text is not allowed');
  }

  const root: Node[] = [];
  const stack: StackEntry[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  TOKEN_PATTERN.lastIndex = 0;
  while ((match = TOKEN_PATTERN.exec(content)) !== null) {
    appendNode(stack, root, { kind: 'text', value: content.slice(cursor, match.index) });
    const token = match[1].trim();
    if (token.length === 0) throw invalidTemplate('empty token');
    if (token.startsWith('#if ')) {
      if (stack.length > 0) throw invalidTemplate('nested blocks are not supported');
      const field = token.slice(4).trim();
      if (!SUPPORTED_OPTIONAL_FIELDS.has(field)) {
        throw invalidTemplate(`unknown optional field: ${field}`);
      }
      const node: IfNode = {
        kind: 'if',
        field: field as OptionalField,
        children: [],
      };
      appendNode(stack, root, node);
      stack.push({ kind: 'if', field: node.field, children: node.children });
    } else if (token === '/if') {
      closeBlock(stack, 'if');
    } else if (token.startsWith('#sellingPoint ')) {
      if (stack.length > 0) throw invalidTemplate('nested blocks are not supported');
      const field = token.slice('#sellingPoint '.length).trim();
      if (!SUPPORTED_SELLING_POINT_FIELDS.has(field)) {
        throw invalidTemplate(`unknown selling-point field: ${field}`);
      }
      const node: SellingPointNode = {
        kind: 'sellingPoint',
        field: field as SellingPointField,
        children: [],
      };
      appendNode(stack, root, node);
      stack.push({ kind: 'sellingPoint', field: node.field, children: node.children });
    } else if (token === '/sellingPoint') {
      closeBlock(stack, 'sellingPoint');
    } else if (token.startsWith('#') || token.startsWith('/')) {
      throw invalidTemplate(`unknown or malformed block: ${token}`);
    } else if (!SUPPORTED_SCALAR_FIELDS.has(token)) {
      throw invalidTemplate(`unknown placeholder: ${token}`);
    } else {
      appendNode(stack, root, {
        kind: 'text',
        value: `@@@POST_TEMPLATE_FIELD:${token}@@@`,
      });
    }
    cursor = match.index + match[0].length;
  }
  appendNode(stack, root, { kind: 'text', value: content.slice(cursor) });
  if (stack.length > 0) throw invalidTemplate('unbalanced block');
  if (/{{|}}/.test(content.replace(TOKEN_PATTERN, ''))) {
    throw invalidTemplate('malformed token');
  }
  return root;
}

function appendNode(stack: StackEntry[], root: Node[], node: Node): void {
  (stack.length > 0 ? stack[stack.length - 1].children : root).push(node);
}

function closeBlock(stack: StackEntry[], kind: StackEntry['kind']): void {
  const current = stack.pop();
  if (!current || current.kind !== kind) {
    throw invalidTemplate(`unbalanced ${kind} block`);
  }
}

function buildTemplateValue(listing: CondoListing): TemplateValue {
  const values: Record<string, string> = {};
  const available = new Set<string>();
  const details = isPlainObject(listing.details) ? listing.details : {};

  if (typeof listing.propertyCode === 'string' && listing.propertyCode.trim()) {
    values.propertyCode = listing.propertyCode;
    available.add('propertyCode');
  }
  if (typeof listing.condoName === 'string' && listing.condoName.trim()) {
    values.condoName = listing.condoName;
    available.add('condoName');
  }
  addNumericValue(values, available, 'price', listing.price);
  addNumericValue(values, available, 'bedrooms', listing.bedrooms);
  addNumericValue(values, available, 'bathrooms', listing.bathrooms);
  addNumericValue(values, available, 'size', listing.size);

  if (typeof details.floor === 'number' && Number.isFinite(details.floor)) {
    values.floor = formatNumber(details.floor);
    available.add('floor');
  }
  if (details.furnished === true) {
    values.furnished = 'true';
    available.add('furnished');
  }
  if (Array.isArray(details.amenities) && details.amenities.length > 0 && details.amenities.every(
    (item): item is string => typeof item === 'string' && item.trim().length > 0,
  )) {
    values.amenities = details.amenities.join(', ');
    available.add('amenities');
  }
  if (typeof details.view === 'string' && details.view.trim()) {
    values.view = details.view;
    available.add('view');
  }
  if (!available.has('condoName')) {
    throw new BadRequestException('Condo listing condoName must be a nonblank string');
  }
  if (!available.has('price')) {
    throw new BadRequestException('Condo listing price must be a usable number');
  }
  return { values, available };
}

function addNumericValue(
  values: Record<string, string>,
  available: Set<string>,
  field: string,
  value: unknown,
): void {
  if (typeof value === 'number' && Number.isFinite(value)) {
    values[field] = formatNumber(value);
    available.add(field);
  }
}

function renderNodes(nodes: Node[], value: TemplateValue, sellingPointMode: boolean): string {
  let output = '';
  for (const node of nodes) {
    if (node.kind === 'text') {
      output += node.value.replace(
        PLACEHOLDER_PATTERN,
        (_, field: string) => value.values[field] ?? '',
      );
    } else if (node.kind === 'if') {
      if (value.available.has(node.field)) {
        output += renderNodes(node.children, value, sellingPointMode);
      }
    } else if (!sellingPointMode || value.available.has(node.field)) {
      // A sellingPoint wrapper is handled at this level to preserve its
      // appearance order while applying the global three-feature cap.
      output += renderNodes(node.children, value, true);
    }
  }
  if (!sellingPointMode) {
    output = renderSellingPointCap(nodes, value, output);
  }
  return output;
}

function renderSellingPointCap(nodes: Node[], value: TemplateValue, rendered: string): string {
  const sellingPoints = nodes.filter((node): node is SellingPointNode => node.kind === 'sellingPoint');
  if (sellingPoints.length === 0) return rendered;
  let used = 0;
  let output = '';
  for (const node of nodes) {
    if (node.kind !== 'sellingPoint') {
      // Re-rendering this node keeps nested optional blocks independent and
      // avoids trying to splice strings whose lengths vary by placeholder.
      output += renderNodes([node], value, false);
      continue;
    }
    if (used < 3 && value.available.has(node.field)) {
      output += renderNodes(node.children, value, true);
      used++;
    }
  }
  // `rendered` is unused by the replacement path but retained in the
  // signature to make the two-pass intent explicit to callers and tests.
  void rendered;
  return output;
}

function cleanRenderedText(value: string): string {
  return value
    .replace(PLACEHOLDER_PATTERN, '')
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line, index, lines) => line.trim().length > 0 || (index > 0 && lines[index - 1].trim().length > 0))
    .join('\n')
    .trim();
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US', {
    useGrouping: true,
    maximumFractionDigits: 20,
  }).format(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function invalidTemplate(message: string): BadRequestException {
  return new BadRequestException(`Invalid condo post template content: ${message}`);
}
