const { ok } = require('../../utils/response');
const {
  obtenerResumenProduccion,
} = require('../../services/produccion/dashboard-produccion.service');

exports.resumen = async (req, res, next) => {
  try {
    const datos = await obtenerResumenProduccion(req.query.anio, req.query.mes);
    return ok(res, datos, 'Resumen de producción');
  } catch (error) {
    return next(error);
  }
};
