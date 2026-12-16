// ---------- Pedidos del cliente ----------

export interface ItemPedidoRequest {
  productoId: number;
  cantidad: number;
}

export interface CrearPedidoRequest {
  sucursalId: number;
  items: ItemPedidoRequest[];
}

/** Datos mínimos de quien compra sin cuenta (compra como invitado). */
export interface ContactoInvitado {
  nombre: string;
  email: string;
  /** Opcional: 10 dígitos o null. */
  telefono: string | null;
}

export interface CrearPedidoInvitadoRequest extends CrearPedidoRequest {
  contacto: ContactoInvitado;
}

export interface PedidoCreado {
  pedidoId: number;
  total: number;
  estado: string;
}

/**
 * Pedido de invitado recién creado. `tokenInvitado` llega una sola vez y es lo único que permite
 * pagar y consultar ese pedido (va en el header `X-Pedido-Token`).
 */
export interface PedidoInvitadoCreado extends PedidoCreado {
  tokenInvitado: string;
}

/** Respuesta del API para inicializar Stripe.js; no contiene claves privadas. */
export interface StripePaymentIntent {
  clientSecret: string;
  paymentIntentId: string;
}

export interface PedidoCliente {
  pedidoId: number;
  /** null en los pedidos de invitado (compra sin registro). */
  clienteId: number | null;
  codigoRetiro: string | null;
  fechaPedido: string;
  fechaEntrega: string | null;
  estado: string;
  total: number;
  sucursalNombre: string;
  sucursalDireccion: string;
}
