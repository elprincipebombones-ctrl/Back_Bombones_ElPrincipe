const { Bodega } = require('../../models');

const esOs = (orden) => orden.tipoOrden === 'OS';
const tipoFabricado = (orden) => (esOs(orden) ? 'SE' : 'PT');
const origenOrden = (orden) => (esOs(orden) ? 'OS' : 'OT');
const documentoEntrada = (orden) => (esOs(orden) ? 'ES' : 'EN');
const fechaValida = (valor) =>
  typeof valor === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
  Number.isFinite(Date.parse(valor)) &&
  new Date(valor).toISOString().slice(0, 10) === valor;

async function destinoProduccion(orden, transaction, bodegaId) {
  const donde = bodegaId
    ? { id: bodegaId }
    : esOs(orden)
      ? { esBodegaSeDefault: true }
      : { esBodegaPtDefault: true };
  const bodega = await Bodega.findOne({ where: { ...donde, estado: true }, transaction });
  if (!bodega || bodega.codigo === 'PEP' || (esOs(orden) && bodega.esBodegaPtDefault)) {
    throw Object.assign(
      new Error(
        esOs(orden)
          ? 'Configure una bodega MP activa como destino de semielaborados en Maestros > Bodegas. Debe ser diferente de PEP y del destino de PT.'
          : 'Configure una bodega PT predeterminada activa diferente de PEP.',
      ),
      { status: 409 },
    );
  }
  return bodega;
}

module.exports = {
  esOs,
  tipoFabricado,
  origenOrden,
  documentoEntrada,
  destinoProduccion,
  fechaValida,
};
