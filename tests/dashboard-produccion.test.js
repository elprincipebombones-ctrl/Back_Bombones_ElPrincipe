const test = require('node:test');
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');
const { injectReplacements } = require('sequelize/lib/utils/sql');
const sequelize = require('../database/database');
const { validationResult } = require('express-validator');
const { obtenerResumenProduccion } = require('../services/produccion/dashboard-produccion.service');
const { resumenValidator } = require('../validators/produccion/dashboard-produccion.validator');

test('cuenta OP y OS por fecha de orden, producción activa y cierres en el mes de Bogotá', async () => {
  const pg = await PGlite.create();
  const database = {
    query: async (sql, opciones) =>
      (await pg.query(injectReplacements(sql, sequelize.dialect, opciones.replacements))).rows,
  };
  try {
    await pg.exec(`
      CREATE TABLE ordenes_produccion (
        tipo_orden text, fecha date, estado text, fecha_finalizacion timestamptz
      );
      INSERT INTO ordenes_produccion VALUES
        ('OP', '2026-11-01', 'BORRADOR', null),
        ('OP', '2026-11-02', 'CANCELADA', null),
        ('OS', '2026-11-03', 'LISTA_PRODUCCION', null),
        ('OP', '2026-10-15', 'EN_PRODUCCION', null),
        ('OS', '2026-11-15', 'EN_PRODUCCION', null),
        ('OP', '2026-10-20', 'FINALIZADA', '2026-11-01 04:59:59+00'),
        ('OS', '2026-10-20', 'FINALIZADA', '2026-11-01 05:00:00+00'),
        ('OP', '2026-10-20', 'FINALIZADA', '2026-12-01 04:59:59+00'),
        ('OS', '2026-12-01', 'FINALIZADA', '2026-12-01 05:00:00+00');
    `);
    const noviembre = await obtenerResumenProduccion(2026, 11, database);
    assert.deepEqual(noviembre.registradas, { OP: 2, OS: 2, total: 4 });
    assert.deepEqual(noviembre.enProduccion, { OP: 1, OS: 1, total: 2 });
    assert.deepEqual(noviembre.terminadas, { OP: 1, OS: 1, total: 2 });
    assert.equal(noviembre.primerAnio, 2026);

    const diciembre = await obtenerResumenProduccion(2026, 12, database);
    assert.deepEqual(diciembre.registradas, { OP: 0, OS: 1, total: 1 });
    assert.deepEqual(diciembre.terminadas, { OP: 0, OS: 1, total: 1 });
    assert.equal(diciembre.enProduccion.total, 2);

    await pg.exec(`INSERT INTO ordenes_produccion VALUES
      ('OS', '2025-12-31', 'FINALIZADA', '2026-01-01 04:59:59+00'),
      ('OP', '2024-02-29', 'FINALIZADA', '2024-03-01 04:59:59+00')`);
    assert.equal((await obtenerResumenProduccion(2025, 12, database)).terminadas.OS, 1);
    assert.equal((await obtenerResumenProduccion(2026, 1, database)).terminadas.total, 0);
    assert.equal((await obtenerResumenProduccion(2024, 2, database)).terminadas.OP, 1);

    await pg.exec('DELETE FROM ordenes_produccion');
    const vacio = await obtenerResumenProduccion(2026, 11, database);
    assert.deepEqual(vacio.registradas, { OP: 0, OS: 0, total: 0 });
    assert.deepEqual(vacio.enProduccion, { OP: 0, OS: 0, total: 0 });
    assert.deepEqual(vacio.terminadas, { OP: 0, OS: 0, total: 0 });
  } finally {
    await pg.close();
  }
});

test('valida mes y año antes de consultar el resumen', async () => {
  for (const query of [
    {},
    { anio: 'abc', mes: '1' },
    { anio: '2026', mes: '0' },
    { anio: '2026', mes: '13' },
    { anio: '2026', mes: '1.5' },
  ]) {
    const req = { query };
    for (const validator of resumenValidator) await validator.run(req);
    assert.equal(validationResult(req).isEmpty(), false);
  }
  const req = { query: { anio: '2026', mes: '12' } };
  for (const validator of resumenValidator) await validator.run(req);
  assert.equal(validationResult(req).isEmpty(), true);
});
