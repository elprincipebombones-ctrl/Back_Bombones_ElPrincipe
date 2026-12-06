const { obtenerEstadosCalidad } = require('../../services/produccion/estado-calidad.service');
const { Op } = require('sequelize');

const sequelize = require('../../database/database');
const {
  OrdenProduccion,
  OrdenProduccionDetalle,
  Producto,
  UnidadMedida,
  Usuario,
} = require('../../models');
const { created, fail, ok } = require('../../utils/response');
const {
  ControlProduccionError,
  cerrarProduccion,
  eliminarMerma,
  guardarResultados,
  obtenerDetalleControl,
  prepararCierre,
  validarYGuardarMerma,
} = require('../../services/produccion/control-produccion.service');

const {
  iniciarProduccion,
  registrarParcial,
} = require('../../services/produccion/produccion-parcial.service');

const manejarError = (error, res, next) => {
  if (error instanceof ControlProduccionError || error.status) {
    return fail(res, error.message, error.status || 422, error.details || null);
  }
  return next(error);
};

exports.listarOrdenes = async (req, res, next) => {
  try {
    const buscar = String(req.query.buscar || '').trim();
    const estado = req.query.estado || { [Op.in]: ['LISTA_PRODUCCION', 'EN_PRODUCCION'] };
    const where = { estado };
    if (buscar) {
      where[Op.or] = [
        { numero: { [Op.iLike]: `%${buscar}%` } },
        { '$detalles.productoTerminado.nombre$': { [Op.iLike]: `%${buscar}%` } },
        { '$detalles.productoTerminado.codigo$': { [Op.iLike]: `%${buscar}%` } },
      ];
    }
    const ordenes = await OrdenProduccion.findAll({
      where,
      include: [
        { model: Usuario, as: 'usuario', attributes: ['id', 'nombre', 'correo'] },
        {
          model: OrdenProduccionDetalle,
          as: 'detalles',
          include: [
            {
              model: Producto,
              as: 'productoTerminado',
              attributes: ['id', 'codigo', 'nombre'],
              include: [{ model: UnidadMedida, as: 'unidadMedida' }],
            },
          ],
        },
      ],
      order: [
        ['fechaSalidaMp', 'DESC'],
        ['numero', 'DESC'],
      ],
      subQuery: false,
    });
    const estados = await obtenerEstadosCalidad(ordenes.map((o) => o.id));
    return ok(
      res,
      ordenes.map((o) => ({ ...o.toJSON(), estadoCalidad: estados.get(o.id) })),
    );
  } catch (error) {
    return next(error);
  }
};

exports.prepararCierre = async (req, res, next) => {
  try {
    const preparacion = await sequelize.transaction((transaction) =>
      prepararCierre(req.params.id, transaction),
    );
    return ok(res, preparacion);
  } catch (error) {
    return manejarError(error, res, next);
  }
};

exports.cerrarProduccion = async (req, res, next) => {
  try {
    await sequelize.transaction((transaction) =>
      cerrarProduccion({
        ordenId: req.params.id,
        bodegaId: req.body.bodegaId,
        resultados: req.body.resultados,
        usuarioId: req.usuario.id,
        puedeCambiarBodega: req.permisos?.includes('produccion.cambiar_bodega_destino'),
        transaction,
      }),
    );
    return ok(
      res,
      await obtenerDetalleControl(req.params.id),
      'Producción finalizada correctamente',
    );
  } catch (error) {
    return manejarError(error, res, next);
  }
};

exports.obtenerDetalle = async (req, res, next) => {
  try {
    return ok(res, await obtenerDetalleControl(req.params.id));
  } catch (error) {
    return manejarError(error, res, next);
  }
};

exports.guardarResultados = async (req, res, next) => {
  try {
    await sequelize.transaction(async (transaction) => {
      await guardarResultados(req.params.id, req.body.resultados, transaction);
    });
    return ok(
      res,
      await obtenerDetalleControl(req.params.id),
      'Producción real guardada correctamente',
    );
  } catch (error) {
    return manejarError(error, res, next);
  }
};

exports.listarMermas = async (req, res, next) => {
  try {
    const detalle = await obtenerDetalleControl(req.params.id);
    return ok(res, detalle.mermas);
  } catch (error) {
    return manejarError(error, res, next);
  }
};

exports.crearMerma = async (req, res, next) => {
  try {
    const merma = await sequelize.transaction((transaction) =>
      validarYGuardarMerma({
        ordenId: req.params.id,
        datos: req.body,
        usuarioId: req.usuario.id,
        transaction,
      }),
    );
    return created(res, merma, 'Merma registrada correctamente');
  } catch (error) {
    return manejarError(error, res, next);
  }
};

exports.actualizarMerma = async (req, res, next) => {
  try {
    await sequelize.transaction((transaction) =>
      validarYGuardarMerma({
        ordenId: req.params.id,
        mermaId: req.params.mermaId,
        datos: req.body,
        usuarioId: req.usuario.id,
        transaction,
      }),
    );
    return ok(res, await obtenerDetalleControl(req.params.id), 'Merma actualizada correctamente');
  } catch (error) {
    return manejarError(error, res, next);
  }
};

exports.eliminarMerma = async (req, res, next) => {
  try {
    await sequelize.transaction((transaction) =>
      eliminarMerma(req.params.id, req.params.mermaId, transaction),
    );
    return ok(res, null, 'Merma eliminada correctamente');
  } catch (error) {
    return manejarError(error, res, next);
  }
};

exports.iniciarProduccion = async (req, res, next) => {
  try {
    await sequelize.transaction((transaction) =>
      iniciarProduccion({
        ordenId: req.params.id,
        resultados: req.body.resultados,
        usuarioId: req.usuario.id,
        transaction,
      }),
    );
    return ok(res, await obtenerDetalleControl(req.params.id), 'Producción iniciada');
  } catch (error) {
    return manejarError(error, res, next);
  }
};

exports.registrarParcial = async (req, res, next) => {
  try {
    const reporte = await sequelize.transaction((transaction) =>
      registrarParcial({
        ordenId: req.params.id,
        productoTerminadoId: req.body.productoTerminadoId,
        cantidad: req.body.cantidad,
        usuarioId: req.usuario.id,
        transaction,
      }),
    );
    const detalle = await obtenerDetalleControl(req.params.id);
    return created(
      res,
      {
        ...detalle,
        advertenciasPep: reporte.getDataValue('advertenciasPep'),
      },
      'Parcial registrado',
    );
  } catch (error) {
    return manejarError(error, res, next);
  }
};
