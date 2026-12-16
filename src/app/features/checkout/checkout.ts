import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { map, Observable, switchMap, tap } from 'rxjs';
import { AuthService } from '../../application/auth.service';
import { CarritoService } from '../../application/carrito.service';
import { MenuService } from '../../application/menu.service';
import { PedidoService } from '../../application/pedido.service';
import { Sucursal } from '../../domain/menu/menu.model';
import { ContactoInvitado, PedidoCliente } from '../../domain/pedidos/pedido.model';
import { CodigoRetiro } from '../../shared/ui/codigo-retiro/codigo-retiro';
import { Esqueleto } from '../../shared/ui/esqueleto/esqueleto';
import { Icono } from '../../shared/ui/icono/icono';
import { SeguimientoPedido } from '../../shared/ui/seguimiento-pedido/seguimiento-pedido';
import { etiquetaEstado, etiquetaMetodo } from '../../shared/util/etiquetas';
import { StripePago } from './stripe-pago';

const METODOS_PAGO = ['TARJETA', 'PSE', 'NEQUI', 'DAVIPLATA'];
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Checkout (/checkout): sucursal de retiro, método de pago y confirmación del pedido. Es el
 * paso siguiente al carrito (/carrito); la ruta solo se abre con productos en el carrito
 * (`carritoConProductosGuard`).
 *
 * No exige cuenta: el cliente con sesión compra por `/pedidos` y suma puntos; cualquier otra
 * persona compra como invitado (nombre y correo, teléfono opcional) y no suma puntos.
 */
@Component({
  selector: 'app-checkout',
  imports: [
    CodigoRetiro,
    CurrencyPipe,
    Esqueleto,
    FormsModule,
    Icono,
    RouterLink,
    SeguimientoPedido,
    StripePago,
  ],
  templateUrl: './checkout.html',
})
export class Checkout {
  protected readonly carrito = inject(CarritoService);
  protected readonly auth = inject(AuthService);
  private readonly menuService = inject(MenuService);
  private readonly pedidoService = inject(PedidoService);

  protected readonly metodos = METODOS_PAGO;
  protected readonly etiquetaEstado = etiquetaEstado;
  protected readonly etiquetaMetodo = etiquetaMetodo;
  protected readonly sucursales = signal<Sucursal[]>([]);
  protected readonly cargandoSucursales = signal(true);
  protected sucursalId: number | null = null;
  protected metodo = 'TARJETA';

  // Datos del invitado (solo se piden sin sesión de cliente)
  protected nombreInvitado = '';
  protected emailInvitado = '';
  protected telefonoInvitado = '';

  protected readonly procesando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Pedido pagado con su código de retiro (pantalla de éxito). */
  protected readonly resultado = signal<PedidoCliente | null>(null);
  protected readonly stripeClientSecret = signal<string | null>(null);
  private pedidoStripeId: number | null = null;
  /** Token del pedido de invitado en curso; null cuando compra un cliente con sesión. */
  private tokenInvitado: string | null = null;
  /** El pedido confirmado era de invitado (la pantalla de éxito invita a crear cuenta). */
  protected readonly fueInvitado = signal(false);

  constructor() {
    this.menuService.obtenerSucursales().subscribe({
      next: sucursales => {
        this.sucursales.set(sucursales);
        if (sucursales.length > 0) {
          this.sucursalId = sucursales[0].id;
        }
        this.cargandoSucursales.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar las sucursales. Intenta de nuevo.');
        this.cargandoSucursales.set(false);
      },
    });
  }

  /**
   * Flujo completo: crear pedido -> pagar -> confirmar (pasarela simulada), o crear -> Stripe.
   * Con sesión de cliente va por los endpoints del cliente; sin ella, por los de invitado.
   */
  protected pedirYPagar(): void {
    if (this.sucursalId === null || this.carrito.lineas().length === 0) {
      return;
    }

    let contacto: ContactoInvitado | null = null;
    if (!this.auth.esCliente()) {
      contacto = this.contactoInvitado();
      if (contacto === null) return;
    }

    this.error.set(null);
    this.procesando.set(true);
    this.tokenInvitado = null;

    const items = this.carrito.lineas().map(l => ({
      productoId: l.producto.productoId,
      cantidad: l.cantidad,
    }));
    const crear$: Observable<number> = contacto
      ? this.pedidoService.crearInvitado({ sucursalId: this.sucursalId, items, contacto }).pipe(
          tap(pedido => (this.tokenInvitado = pedido.tokenInvitado)),
          map(pedido => pedido.pedidoId),
        )
      : this.pedidoService
          .crear({ sucursalId: this.sucursalId, items })
          .pipe(map(pedido => pedido.pedidoId));

    if (this.metodo === 'TARJETA') {
      crear$.pipe(
        switchMap(pedidoId => {
          this.pedidoStripeId = pedidoId;
          return this.iniciarPagoStripe(pedidoId);
        }),
      ).subscribe({
        next: stripe => {
          this.procesando.set(false);
          this.stripeClientSecret.set(stripe.clientSecret);
        },
        error: err => this.mostrarErrorPago(err),
      });
      return;
    }

    crear$.pipe(
      switchMap(pedidoId => this.pagar(pedidoId).pipe(
        switchMap(() => this.confirmarPago(pedidoId)))),
    ).subscribe({
      next: pedidoPagado => this.mostrarExito(pedidoPagado),
      error: err => this.mostrarErrorPago(err),
    });
  }

  protected cancelarPagoStripe(): void {
    this.stripeClientSecret.set(null);
    this.pedidoStripeId = null;
  }

  protected pagoStripeConfirmado(): void {
    if (this.pedidoStripeId === null) return;
    this.procesando.set(true);
    this.esperarConfirmacionStripe(this.pedidoStripeId, 0);
  }

  /** Valida los datos del invitado; si falta algo deja el error y devuelve null. */
  private contactoInvitado(): ContactoInvitado | null {
    const nombre = this.nombreInvitado.trim();
    const email = this.emailInvitado.trim();
    const telefono = this.telefonoInvitado.trim();
    if (!nombre) {
      this.error.set('Escribe tu nombre para el retiro del pedido.');
      return null;
    }
    if (!EMAIL_VALIDO.test(email)) {
      this.error.set('Escribe un correo electrónico válido.');
      return null;
    }
    if (telefono && !/^\d{10}$/.test(telefono)) {
      this.error.set('El teléfono debe tener exactamente 10 dígitos, o déjalo vacío.');
      return null;
    }
    return { nombre, email, telefono: telefono || null };
  }

  private pagar(pedidoId: number): Observable<void> {
    return this.tokenInvitado
      ? this.pedidoService.pagarInvitado(pedidoId, this.tokenInvitado, this.metodo)
      : this.pedidoService.pagar(pedidoId, this.metodo);
  }

  private confirmarPago(pedidoId: number): Observable<PedidoCliente> {
    return this.tokenInvitado
      ? this.pedidoService.confirmarPagoInvitado(pedidoId, this.tokenInvitado)
      : this.pedidoService.confirmarPago(pedidoId);
  }

  private iniciarPagoStripe(pedidoId: number) {
    return this.tokenInvitado
      ? this.pedidoService.iniciarPagoStripeInvitado(pedidoId, this.tokenInvitado)
      : this.pedidoService.iniciarPagoStripe(pedidoId);
  }

  /** Estado actual del pedido: por su token si es de invitado, o en «mis pedidos» si no. */
  private consultarPedido(pedidoId: number): Observable<PedidoCliente | undefined> {
    return this.tokenInvitado
      ? this.pedidoService.pedidoInvitado(pedidoId, this.tokenInvitado)
      : this.pedidoService
          .misPedidos()
          .pipe(map(pedidos => pedidos.find(p => p.pedidoId === pedidoId)));
  }

  private esperarConfirmacionStripe(pedidoId: number, intento: number): void {
    this.consultarPedido(pedidoId).subscribe({
      next: pedido => {
        if (pedido?.estado === 'PAGADO') {
          this.stripeClientSecret.set(null);
          this.mostrarExito(pedido);
          return;
        }
        if (intento < 10) {
          window.setTimeout(() => this.esperarConfirmacionStripe(pedidoId, intento + 1), 1_000);
          return;
        }
        this.procesando.set(false);
        this.error.set('El pago fue recibido; estamos esperando la confirmación de Stripe.');
      },
      error: err => this.mostrarErrorPago(err),
    });
  }

  private mostrarExito(pedido: PedidoCliente): void {
    this.procesando.set(false);
    this.fueInvitado.set(this.tokenInvitado !== null);
    this.resultado.set(pedido);
    this.carrito.vaciar();
  }

  private mostrarErrorPago(err: { status?: number; mensaje?: string }): void {
    this.procesando.set(false);
    this.error.set(err.status === 401
      ? 'Tu sesión expiró. Inicia sesión de nuevo.'
      : err.mensaje ?? 'No se pudo procesar el pedido. Intenta de nuevo.');
  }
}
