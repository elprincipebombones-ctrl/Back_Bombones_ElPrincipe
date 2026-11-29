const { siguienteCodigoMaestro } = require('../../utils/codigo-maestro');
const { Op } = require('sequelize');

const sequelize = require('../../database/database');
const Bodega = require('../../models/Inventario/Bodega');

const { ok, created, fail } = require('../../utils/response');

exports.listar = async (req, res, next) => {
  try {
    const bodegas = await Bodega.findAll({
      order: [['nombre', 'ASC']],
    });

    return ok(res, bodegas);
  } catch (err) {
    return next(err);
  }
};

exports.obtener = async (req, res, next) => {
  try {
    const bodega = await Bodega.findByPk(req.params.id);

    if (!bodega) {
      return fail(res, 'Bodega no encontrada', 404);
    }

    return ok(res, bodega);
  } catch (err) {
    return next(err);
  }
};

exports.crear = async (req, res, next) => {
  try {
    const {
      nombre,
      tipo,
      descripcion,
      direccion,
      responsableId,
      estado,
      esBodegaPtDefault,
      esBodegaSeDefault,
    } = req.body;

    if (!nombre) {
      return fail(res, 'Falta el nombre', 400);
    }

    if (!tipo) {
      return fail(res, 'Falta el tipo de bodega', 400);
    }

    if (esBodegaPtDefault && estado === false) {
      return fail(res, 'La bodega predeterminada de PT debe estar activa', 422);
    }
    if (esBodegaSeDefault && (estado === false || esBodegaPtDefault))
      return fail(res, 'El destino SE debe estar activo y ser diferente del destino PT.', 422);

    const bodega = await sequelize.transaction(async (transaction) => {
      await sequelize.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('bodegas-destino-produccion', 0))",
        { transaction },
      );
      const codigo = await siguienteCodigoMaestro('bodega', sequelize, transaction);
      if (esBodegaPtDefault) {
        await Bodega.update({ esBodegaPtDefault: false }, { where: {}, transaction });
      }
      if (esBodegaSeDefault)
        await Bodega.update({ esBodegaSeDefault: false }, { where: {}, transaction });

      return Bodega.create(
        {
          nombre,
          codigo,
          tipo,
          descripcion,
          direccion,
          responsableId,
          estado: estado !== undefined ? estado : true,
          esBodegaPtDefault: Boolean(esBodegaPtDefault),
          esBodegaSeDefault: Boolean(esBodegaSeDefault),
        },
        { transaction },
      );
    });

    return created(res, bodega);
  } catch (err) {
    return next(err);
  }
};

exports.actualizar = async (req, res, next) => {
  try {
    const bodega = await Bodega.findByPk(req.params.id);

    if (!bodega) {
      return fail(res, 'Bodega no encontrada', 404);
    }

    await sequelize.transaction(async (transaction) => {
      await sequelize.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('bodegas-destino-produccion', 0))",
        { transaction },
      );
      if (
        req.body.esBodegaSeDefault &&
        (req.body.esBodegaPtDefault ||
          bodega.codigo === 'PEP' ||
          (req.body.estado ?? bodega.estado) === false)
      )
        throw Object.assign(
          new Error('Seleccione una bodega MP activa diferente de PEP y del destino PT.'),
          { status: 422 },
        );
      if (req.body.esBodegaSeDefault)
        await Bodega.update(
          { esBodegaSeDefault: false },
          { where: { id: { [Op.ne]: bodega.id } }, transaction },
        );
      if (req.body.esBodegaPtDefault && req.body.estado !== false) {
        await Bodega.update(
          { esBodegaPtDefault: false },
          {
            where: { id: { [Op.ne]: bodega.id } },
            transaction,
          },
        );
      }

      const cambios = { ...req.body };
      if (cambios.esBodegaSeDefault) cambios.esBodegaPtDefault = false;
      if (cambios.esBodegaPtDefault) cambios.esBodegaSeDefault = false;
      delete cambios.codigo;
      if (cambios.estado === false) {
        cambios.esBodegaPtDefault = false;
        cambios.esBodegaSeDefault = false;
      }
      await bodega.update(cambios, { transaction });
    });

    return ok(res, bodega, 'Bodega actualizada');
  } catch (err) {
    return next(err);
  }
};

exports.eliminar = async (req, res, next) => {
  try {
    const bodega = await Bodega.findByPk(req.params.id);

    if (!bodega) {
      return fail(res, 'Bodega no encontrada', 404);
    }

    await bodega.destroy();

    return ok(res, null, 'Bodega eliminada');
  } catch (err) {
    return next(err);
  }
};
