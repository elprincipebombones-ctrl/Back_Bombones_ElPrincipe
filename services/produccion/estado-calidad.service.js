const { Op } = require('sequelize');
const {
  FormatoCalidad,
  TipoInspeccion,
  VersionFormato,
  Inspeccion,
  SolicitudInspeccionProduccion,
} = require('../../models');

function resumirCalidad(formatos, inspecciones, solicitudes) {
  const pendientes = formatos.filter((f) => {
    const ejecuciones = inspecciones.filter((i) => i.version?.formatoCalidadId === f.id);
    return !ejecuciones.length || ejecuciones.some((i) => i.estado !== 'CERRADA');
  });
  const porAtender = solicitudes.filter((s) => !s.inspeccionId).length;
  const abiertas = inspecciones.filter((i) => i.estado !== 'CERRADA').length;
  const liberada = !pendientes.length && !porAtender && !abiertas;
  const estado = liberada
    ? formatos.length || inspecciones.length || solicitudes.length
      ? 'LIBERADA'
      : 'NO_REQUIERE'
    : porAtender
      ? 'SOLICITADA'
      : abiertas
        ? 'EN_REVISION'
        : 'PENDIENTE';
  const etiquetas = {
    LIBERADA: 'Liberada por Calidad',
    NO_REQUIERE: 'Sin controles de Calidad requeridos',
    SOLICITADA: 'Solicitud enviada a Calidad',
    EN_REVISION: 'En revisión de Calidad',
    PENDIENTE: 'Controles de Calidad pendientes',
  };
  return {
    estado,
    etiqueta: etiquetas[estado],
    liberada,
    solicitudesPendientes: porAtender,
    inspeccionesAbiertas: abiertas,
    formatosPendientes: pendientes.map(({ id, codigo, nombre }) => ({ id, codigo, nombre })),
  };
}

async function obtenerEstadosCalidad(ids, transaction) {
  if (!ids.length) return new Map();
  const [formatos, inspecciones, solicitudes] = await Promise.all([
    FormatoCalidad.findAll({
      where: { estado: true },
      attributes: ['id', 'codigo', 'nombre'],
      include: [
        {
          model: TipoInspeccion,
          as: 'tipoInspeccion',
          where: { codigo: 'PRODUCCION', estado: true },
          required: true,
          attributes: [],
        },
        {
          model: VersionFormato,
          as: 'versiones',
          where: { estadoVersion: 'PUBLICADO' },
          required: true,
          attributes: ['id'],
        },
      ],
      transaction,
    }),
    Inspeccion.findAll({
      where: { ordenProduccionId: { [Op.in]: ids } },
      attributes: ['id', 'estado', 'ordenProduccionId', 'versionFormatoId'],
      include: [{ model: VersionFormato, as: 'version', attributes: ['id', 'formatoCalidadId'] }],
      transaction,
    }),
    SolicitudInspeccionProduccion.findAll({
      where: { ordenProduccionId: { [Op.in]: ids } },
      transaction,
    }),
  ]);
  return new Map(
    ids.map((id) => [
      id,
      resumirCalidad(
        formatos,
        inspecciones.filter((i) => i.ordenProduccionId === id),
        solicitudes.filter((s) => s.ordenProduccionId === id),
      ),
    ]),
  );
}
async function obtenerEstadoCalidad(id, transaction) {
  return (await obtenerEstadosCalidad([id], transaction)).get(id);
}
module.exports = { resumirCalidad, obtenerEstadosCalidad, obtenerEstadoCalidad };
