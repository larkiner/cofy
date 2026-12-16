/**
 * JWT de mentira para sembrar una sesión en las pruebas: la app descarta al
 * arrancar todo token sin un `exp` futuro (la firma la valida solo la API,
 * que aquí está simulada). Vence en 2100.
 */
const parte = (valor: object) => Buffer.from(JSON.stringify(valor)).toString('base64url');

export const TOKEN_DE_PRUEBA = `${parte({ alg: 'none' })}.${parte({ exp: 4102444800 })}.firma`;
