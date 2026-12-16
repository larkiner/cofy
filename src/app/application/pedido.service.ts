import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CrearPedidoInvitadoRequest,
  CrearPedidoRequest,
  PedidoCliente,
  PedidoCreado,
  PedidoInvitadoCreado,
  StripePaymentIntent,
} from '../domain/pedidos/pedido.model';
import { PedidoRepository } from '../domain/pedidos/pedido.repository';

/**
 * Pedidos del cliente autenticado (el JWT lo agrega el interceptor) y de invitado (compra sin
 * registro, con el token que devuelve `crearInvitado`). Solo los primeros suman puntos.
 */
@Injectable({ providedIn: 'root' })
export class PedidoService {
  private readonly repo = inject(PedidoRepository);

  crear(request: CrearPedidoRequest): Observable<PedidoCreado> {
    return this.repo.crear(request);
  }

  pagar(pedidoId: number, metodo: string): Observable<void> {
    return this.repo.pagar(pedidoId, metodo);
  }

  /** Simula la confirmación de la pasarela; devuelve el pedido con su código. */
  confirmarPago(pedidoId: number): Observable<PedidoCliente> {
    return this.repo.confirmarPago(pedidoId);
  }

  iniciarPagoStripe(pedidoId: number): Observable<StripePaymentIntent> {
    return this.repo.iniciarPagoStripe(pedidoId);
  }

  misPedidos(): Observable<PedidoCliente[]> {
    return this.repo.misPedidos();
  }

  crearInvitado(request: CrearPedidoInvitadoRequest): Observable<PedidoInvitadoCreado> {
    return this.repo.crearInvitado(request);
  }

  pagarInvitado(pedidoId: number, token: string, metodo: string): Observable<void> {
    return this.repo.pagarInvitado(pedidoId, token, metodo);
  }

  confirmarPagoInvitado(pedidoId: number, token: string): Observable<PedidoCliente> {
    return this.repo.confirmarPagoInvitado(pedidoId, token);
  }

  iniciarPagoStripeInvitado(pedidoId: number, token: string): Observable<StripePaymentIntent> {
    return this.repo.iniciarPagoStripeInvitado(pedidoId, token);
  }

  pedidoInvitado(pedidoId: number, token: string): Observable<PedidoCliente> {
    return this.repo.pedidoInvitado(pedidoId, token);
  }
}
