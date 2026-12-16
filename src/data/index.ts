import { BoatDatabase } from './db';
import { createRepo } from './repo';

/** Instancias únicas que usa la interfaz. Las pruebas crean las suyas con createRepo(). */
export const db = new BoatDatabase();
export const repo = createRepo(db);
