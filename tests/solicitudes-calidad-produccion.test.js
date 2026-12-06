const test = require('node:test');
const assert = require('node:assert/strict');
const { resumirCalidad } = require('../services/produccion/estado-calidad.service');

test('la liberación exige todos los formatos y todas las solicitudes e inspecciones cerradas', () => {
  const formatos = [{ id: 'a' }, { id: 'b' }];
  const cerrada = { id: 'i', estado: 'CERRADA', version: { formatoCalidadId: 'a' } };
  assert.equal(resumirCalidad([], [], []).estado, 'NO_REQUIERE');
  assert.equal(resumirCalidad(formatos, [], []).estado, 'PENDIENTE');
  assert.equal(resumirCalidad(formatos, [], [{ inspeccionId: null }]).estado, 'SOLICITADA');
  assert.equal(resumirCalidad(formatos, [cerrada], []).liberada, false);
  const todas = [cerrada, { ...cerrada, id: 'j', version: { formatoCalidadId: 'b' } }];
  assert.equal(resumirCalidad(formatos, todas, []).estado, 'LIBERADA');
  for (const estado of ['BORRADOR', 'EN_PROCESO', 'PENDIENTE_ACCION', 'CERRADA_INCOMPLETA']) {
    assert.equal(resumirCalidad(formatos, [...todas, { ...cerrada, estado }], []).liberada, false);
  }
  assert.equal(resumirCalidad(formatos, todas, [{ inspeccionId: null }]).liberada, false);
});

test('PCC puede consultar y solicitar sin permisos de Calidad, pero no puede atender inspecciones', () => {
  function ejecutar(router, path, method, permisos) {
    const route = router.stack.find((l) => l.route?.path === path && l.route.methods[method]).route;
    let permitido = false,
      status;
    route.stack[0].handle(
      { permisos },
      {
        status(s) {
          status = s;
          return this;
        },
        json() {},
      },
      () => {
        permitido = true;
      },
    );
    return { permitido, status };
  }
  const pcc = require('../routes/produccion');
  const calidad = require('../routes/calidad');
  const permisos = ['produccion.control.ver'];
  assert.equal(ejecutar(pcc, '/control/ordenes/:ordenId/calidad', 'get', permisos).permitido, true);
  assert.equal(
    ejecutar(pcc, '/control/ordenes/:ordenId/calidad/solicitudes', 'post', permisos).permitido,
    true,
  );
  assert.equal(
    ejecutar(calidad, '/produccion/solicitudes/:solicitudId/atender', 'post', permisos).status,
    403,
  );
  assert.equal(
    ejecutar(calidad, '/produccion/solicitudes/:solicitudId/atender', 'post', [
      'inspecciones.crear',
    ]).permitido,
    true,
  );
});
