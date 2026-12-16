import { describe, expect, it } from 'vitest';
import { descendantIds, flattenTree } from '../src/domain/tree';
import {
  decodeSpecifications, encodeSpecifications, isValidSpecifications, parseSpecificationLines, specificationsToLines,
} from '../src/domain/specifications';
import { VERIFICATION_STATUSES, OPERATIONAL_STATUSES } from '../src/domain/types';
import { isIsoDate, validateBoat, validateComponentFields } from '../src/domain/validation';
import { normalizeText } from '../src/data/repo';
import { component, T0 } from './helpers';

describe('contrato de datos v0.1', () => {
  it('los códigos de estado coinciden con el esquema', () => {
    expect([...VERIFICATION_STATUSES]).toEqual(['confirmed', 'reported', 'proposed', 'unknown']);
    expect([...OPERATIONAL_STATUSES]).toEqual(['operational', 'faulty', 'removed', 'stored', 'unknown']);
  });
});

describe('especificaciones', () => {
  it('ida y vuelta clave: valor ⇄ JSON', () => {
    const json = encodeSpecifications([['Potencia', '30 CV'], ['Tensión', '12 V: nominal']]);
    expect(isValidSpecifications(json)).toBe(true);
    expect(decodeSpecifications(json)).toEqual([['Potencia', '30 CV'], ['Tensión', '12 V: nominal']]);
    expect(specificationsToLines(json)).toBe('Potencia: 30 CV\nTensión: 12 V: nominal');
  });
  it('acepta vacío y rechaza lo que no es un objeto', () => {
    expect(isValidSpecifications('{}')).toBe(true);
    for (const bad of ['[1]', 'no json', '', 'null', '"x"']) expect(isValidSpecifications(bad)).toBe(false);
  });
  it('parseSpecificationLines tolera líneas en blanco y rechaza líneas sin clave', () => {
    expect(parseSpecificationLines('a: 1\n\n  b :  x: y \r\n')).toEqual([['a', '1'], ['b', 'x: y']]);
    expect(parseSpecificationLines('sin dos puntos')).toBeNull();
    expect(parseSpecificationLines(': sin clave')).toBeNull();
  });
});

describe('árbol', () => {
  const n = (id: string, parent: string | null, name: string) => ({ id, parent, name });
  const flat = (items: ReturnType<typeof n>[]) => flattenTree(items, (x) => x.id, (x) => x.parent, (x) => x.name);
  it('padres antes que hijos, hermanos por nombre (con acentos)', () => {
    const r = flat([n('c', 'a', 'Cable'), n('b', null, 'Batería'), n('a', null, 'Agua'), n('d', 'a', 'Bomba')]);
    expect(r.map((x) => x.item.id)).toEqual(['a', 'd', 'c', 'b']);
    expect(r.map((x) => x.depth)).toEqual([0, 1, 1, 0]);
  });
  it('no pierde huérfanos ni ciclos', () => {
    const r = flat([n('x', 'y', 'X'), n('y', 'x', 'Y'), n('o', 'no-existe', 'Huérfano')]);
    expect(r.map((x) => x.item.id).sort()).toEqual(['o', 'x', 'y']);
  });
  it('descendantIds recorre todos los niveles y sobrevive a ciclos', () => {
    const items = [n('a', null, 'A'), n('b', 'a', 'B'), n('c', 'b', 'C'), n('z', null, 'Z')];
    expect(descendantIds(items, 'a', (x) => x.id, (x) => x.parent)).toEqual(new Set(['b', 'c']));
    const cyc = [n('a', 'b', 'A'), n('b', 'a', 'B')];
    expect(descendantIds(cyc, 'a', (x) => x.id, (x) => x.parent)).toEqual(new Set(['b']));
  });
});

describe('validación', () => {
  it('fechas ISO reales', () => {
    expect(isIsoDate('2024-02-29')).toBe(true);
    for (const bad of ['2023-02-29', '2024-13-01', '01/02/2024', '']) expect(isIsoDate(bad)).toBe(false);
  });
  it('componente: nombre, fechas y especificaciones', () => {
    const e = validateComponentFields(component('c', {
      name: ' ', installationDate: '2024-05-01', removalDate: '2023-01-01', specificationsJson: '[x]',
    }));
    expect(e.name).toBe('required');
    expect(e.removalDate).toBe('date_order');
    expect(e.specifications).toBe('invalid_format');
  });
  it('barco: año y eslora razonables', () => {
    const boat = { id: 'b', name: 'N', manufacturer: null, model: null, homePort: null, registration: null, notes: '' };
    expect(validateBoat({ ...boat, year: 1500, lengthMeters: -3 }, T0)).toMatchObject({ year: 'out_of_range', lengthMeters: 'out_of_range' });
    expect(validateBoat({ ...boat, year: 2001, lengthMeters: 11.5 }, T0)).toEqual({});
  });
});

describe('búsqueda de texto', () => {
  it('ignora mayúsculas y acentos', () => {
    expect(normalizeText('  Sala de MÁQUINAS ')).toBe('sala de maquinas');
  });
});
