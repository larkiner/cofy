import { Observable } from 'rxjs';
import {
  CrearPedidoInvitadoRequest,
  CrearPedidoRequest,
  PedidoCliente,
  PedidoCreado,
  PedidoInvitadoCreado,
  StripePaymentIntent,
} from './pedido.model';

/**
 * Puerto: pedidos del cliente autenticado (suman puntos) y pedidos de invitado, sin cuenta (no
 * suman puntos; su propiedad se prueba con el token que devuelve `crearInvitado`).
 */
export abstract class PedidoRepository {
  abstract crear(request: CrearPedidoRequest): Observable<PedidoCreado>;
  abstract pagar(pedidoId: number, metodo: string): Observable<void>;
  abstract confirmarPago(pedidoId: number): Observable<PedidoCliente>;
  abstract iniciarPagoStripe(pedidoId: number): Observable<StripePaymentIntent>;
  abstract misPedidos(): Observable<PedidoCliente[]>;

  abstract crearInvitado(request: CrearPedidoInvitadoRequest): Observable<PedidoInvitadoCreado>;
  abstract pagarInvitado(pedidoId: number, token: string, metodo: string): Observable<void>;
  abstract confirmarPagoInvitado(pedidoId: number, token: string): Observable<PedidoCliente>;
  abstract iniciarPagoStripeInvitado(pedidoId: number, token: string): Observable<StripePaymentIntent>;
  abstract pedidoInvitado(pedidoId: number, token: string): Observable<PedidoCliente>;
}
