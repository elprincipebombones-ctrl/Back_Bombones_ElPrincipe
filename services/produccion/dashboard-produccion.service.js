const { QueryTypes } = require('sequelize');
const sequelize = require('../../database/database');

// Las órdenes se cuentan una vez por cabecera, independientemente de sus productos o parciales.
const CONSULTA_RESUMEN = `
  WITH periodo AS (
    SELECT make_date(:anio, :mes, 1) AS inicio
  )
  SELECT
    COUNT(*) FILTER (WHERE COALESCE(tipo_orden, 'OP') = 'OP'
      AND fecha >= p.inicio AND fecha < p.inicio + INTERVAL '1 month') AS op,
    COUNT(*) FILTER (WHERE tipo_orden = 'OS'
      AND fecha >= p.inicio AND fecha < p.inicio + INTERVAL '1 month') AS os,
    COUNT(*) FILTER (WHERE estado = 'EN_PRODUCCION'
      AND COALESCE(tipo_orden, 'OP') = 'OP') AS proceso_op,
    COUNT(*) FILTER (WHERE estado = 'EN_PRODUCCION' AND tipo_orden = 'OS') AS proceso_os,
    COUNT(*) FILTER (WHERE estado = 'FINALIZADA' AND COALESCE(tipo_orden, 'OP') = 'OP'
      AND fecha_finalizacion >= (p.inicio::timestamp AT TIME ZONE 'America/Bogota')
      AND fecha_finalizacion < ((p.inicio + INTERVAL '1 month') AT TIME ZONE 'America/Bogota')) AS terminadas_op,
    COUNT(*) FILTER (WHERE estado = 'FINALIZADA' AND tipo_orden = 'OS'
      AND fecha_finalizacion >= (p.inicio::timestamp AT TIME ZONE 'America/Bogota')
      AND fecha_finalizacion < ((p.inicio + INTERVAL '1 month') AT TIME ZONE 'America/Bogota')) AS terminadas_os,
    MIN(EXTRACT(YEAR FROM fecha)) AS primer_anio
  FROM ordenes_produccion CROSS JOIN periodo p
`;

async function obtenerResumenProduccion(anio, mes, database = sequelize) {
  const [datos] = await database.query(CONSULTA_RESUMEN, {
    replacements: { anio: Number(anio), mes: Number(mes) },
    type: QueryTypes.SELECT,
  });
  const grupo = (op, os) => ({ OP: Number(op), OS: Number(os), total: Number(op) + Number(os) });
  return {
    anio: Number(anio),
    mes: Number(mes),
    registradas: grupo(datos.op, datos.os),
    enProduccion: grupo(datos.proceso_op, datos.proceso_os),
    terminadas: grupo(datos.terminadas_op, datos.terminadas_os),
    primerAnio: Number(datos.primer_anio || anio),
  };
}

module.exports = { obtenerResumenProduccion };
