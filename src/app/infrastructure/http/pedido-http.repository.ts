import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CrearPedidoInvitadoRequest,
  CrearPedidoRequest,
  PedidoCliente,
  PedidoCreado,
  PedidoInvitadoCreado,
  StripePaymentIntent,
} from '../../domain/pedidos/pedido.model';
import { PedidoRepository } from '../../domain/pedidos/pedido.repository';
import { environment } from '../../../environments/environment';

/** Header con el que el invitado prueba que el pedido es suyo (no lleva JWT). */
const HEADER_TOKEN_INVITADO = 'X-Pedido-Token';

/**
 * Adaptador HTTP de pedidos. Los del cliente autenticado van a `/pedidos` (el JWT lo agrega el
 * interceptor); los de invitado, a `/pedidos-invitado` con su token en `X-Pedido-Token`.
 */
@Injectable()
export class PedidoHttpRepository extends PedidoRepository {
  private readonly http = inject(HttpClient);

  crear(request: CrearPedidoRequest): Observable<PedidoCreado> {
    return this.http.post<PedidoCreado>(`${environment.apiUrl}/pedidos`, request);
  }

  pagar(pedidoId: number, metodo: string): Observable<void> {
    return this.http.post<void>(`${environment.apiUrl}/pedidos/${pedidoId}/pago`, { metodo });
  }

  /** Simula la confirmación de la pasarela; devuelve el pedido con su código. */
  confirmarPago(pedidoId: number): Observable<PedidoCliente> {
    return this.http.post<PedidoCliente>(`${environment.apiUrl}/pedidos/${pedidoId}/pago/confirmar`, {});
  }

  iniciarPagoStripe(pedidoId: number): Observable<StripePaymentIntent> {
    return this.http.post<StripePaymentIntent>(`${environment.apiUrl}/pedidos/${pedidoId}/pago/stripe`, {});
  }

  misPedidos(): Observable<PedidoCliente[]> {
    return this.http.get<PedidoCliente[]>(`${environment.apiUrl}/pedidos`);
  }

  crearInvitado(request: CrearPedidoInvitadoRequest): Observable<PedidoInvitadoCreado> {
    return this.http.post<PedidoInvitadoCreado>(`${environment.apiUrl}/pedidos-invitado`, request);
  }

  pagarInvitado(pedidoId: number, token: string, metodo: string): Observable<void> {
    return this.http.post<void>(
      `${environment.apiUrl}/pedidos-invitado/${pedidoId}/pago`,
      { metodo },
      { headers: conToken(token) },
    );
  }

  confirmarPagoInvitado(pedidoId: number, token: string): Observable<PedidoCliente> {
    return this.http.post<PedidoCliente>(
      `${environment.apiUrl}/pedidos-invitado/${pedidoId}/pago/confirmar`,
      {},
      { headers: conToken(token) },
    );
  }

  iniciarPagoStripeInvitado(pedidoId: number, token: string): Observable<StripePaymentIntent> {
    return this.http.post<StripePaymentIntent>(
      `${environment.apiUrl}/pedidos-invitado/${pedidoId}/pago/stripe`,
      {},
      { headers: conToken(token) },
    );
  }

  pedidoInvitado(pedidoId: number, token: string): Observable<PedidoCliente> {
    return this.http.get<PedidoCliente>(`${environment.apiUrl}/pedidos-invitado/${pedidoId}`, {
      headers: conToken(token),
    });
  }
}

function conToken(token: string): HttpHeaders {
  return new HttpHeaders({ [HEADER_TOKEN_INVITADO]: token });
}
