const { query } = require('express-validator');

exports.resumenValidator = [
  query('anio').isInt({ min: 1900, max: 2200 }).withMessage('Selecciona un año válido'),
  query('mes').isInt({ min: 1, max: 12 }).withMessage('Selecciona un mes entre 1 y 12'),
];
