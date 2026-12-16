import type { Boat, BoatComponent, BoatLocation, BoatSystem } from './types';
import { isValidSpecifications } from './specifications';

export type ValidationError =
  | 'required'
  | 'too_long'
  | 'out_of_range'
  | 'invalid_format'
  | 'date_order'
  | 'not_found'
  | 'cycle';

/** Clave = nombre del campo (name, year, parentId, systemId...). */
export type FieldErrors = Record<string, ValidationError | undefined>;

export const LIMITS = {
  name: 120,
  shortText: 120,
  category: 80,
  longText: 5_000,
  specifications: 20_000,
  maxBoatLengthMeters: 200,
  minBoatYear: 1800,
} as const;

function required(errors: FieldErrors, field: string, value: string, max: number) {
  if (value.trim() === '') errors[field] = 'required';
  else if (value.length > max) errors[field] = 'too_long';
}

function optional(errors: FieldErrors, field: string, value: string | null | undefined, max: number) {
  if ((value?.length ?? 0) > max) errors[field] ??= 'too_long';
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some((e) => e !== undefined);
}

export function validateBoat(boat: Boat, now: Date): FieldErrors {
  const e: FieldErrors = {};
  required(e, 'name', boat.name, LIMITS.name);
  optional(e, 'manufacturer', boat.manufacturer, LIMITS.shortText);
  optional(e, 'model', boat.model, LIMITS.shortText);
  optional(e, 'homePort', boat.homePort, LIMITS.shortText);
  optional(e, 'registration', boat.registration, LIMITS.shortText);
  optional(e, 'notes', boat.notes, LIMITS.longText);
  if (boat.year !== null) {
    const maxYear = now.getUTCFullYear() + 1;
    if (!Number.isInteger(boat.year) || boat.year < LIMITS.minBoatYear || boat.year > maxYear) e.year = 'out_of_range';
  }
  if (boat.lengthMeters !== null) {
    if (!Number.isFinite(boat.lengthMeters) || boat.lengthMeters <= 0 || boat.lengthMeters > LIMITS.maxBoatLengthMeters) {
      e.lengthMeters = 'out_of_range';
    }
  }
  return e;
}

export function validateSystemFields(s: BoatSystem): FieldErrors {
  const e: FieldErrors = {};
  required(e, 'name', s.name, LIMITS.name);
  optional(e, 'category', s.category, LIMITS.category);
  optional(e, 'description', s.description, LIMITS.longText);
  optional(e, 'notes', s.notes, LIMITS.longText);
  return e;
}

export function validateLocationFields(l: BoatLocation): FieldErrors {
  const e: FieldErrors = {};
  required(e, 'name', l.name, LIMITS.name);
  optional(e, 'description', l.description, LIMITS.longText);
  optional(e, 'notes', l.notes, LIMITS.longText);
  return e;
}

export function validateComponentFields(c: BoatComponent): FieldErrors {
  const e: FieldErrors = {};
  required(e, 'name', c.name, LIMITS.name);
  optional(e, 'category', c.category, LIMITS.category);
  optional(e, 'manufacturer', c.manufacturer, LIMITS.shortText);
  optional(e, 'model', c.model, LIMITS.shortText);
  optional(e, 'serialNumber', c.serialNumber, LIMITS.shortText);
  optional(e, 'partNumber', c.partNumber, LIMITS.shortText);
  optional(e, 'notes', c.notes, LIMITS.longText);
  optional(e, 'specifications', c.specificationsJson, LIMITS.specifications);
  if (!isValidSpecifications(c.specificationsJson)) e.specifications ??= 'invalid_format';
  if (c.installationDate !== null && !isIsoDate(c.installationDate)) e.installationDate = 'invalid_format';
  if (c.removalDate !== null && !isIsoDate(c.removalDate)) e.removalDate = 'invalid_format';
  if (
    c.installationDate !== null &&
    c.removalDate !== null &&
    isIsoDate(c.installationDate) &&
    isIsoDate(c.removalDate) &&
    c.removalDate < c.installationDate
  ) {
    e.removalDate = 'date_order';
  }
  return e;
}
