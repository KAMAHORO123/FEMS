import {

  DeliveryStatus,

  InvoiceGeneratedStatus,

  OtpVerificationStatus,

  PaymentMethod,

  PaymentStatus,

} from '../generated/prisma/index.js';

import {

  EventBus,

  EventType,

  generateInvoiceNumber,

  generateOrderNumber,

  OrderCompletedPayload,

} from '@fems/shared';

import { prisma } from '../prisma/client.js';

import { reduceInventoryStock, fetchProduct } from './inventory.client.js';

import { generateInvoicePdf } from './pdf.service.js';

import { CartService } from './cart.service.js';
import { provisionAssetsFromOrder } from './asset.client.js';



const TAX_RATE = parseFloat(process.env.COMPANY_TAX_RATE || '16');



export class CheckoutService {

  private cartService = new CartService();



  constructor(private eventBus: EventBus) {}



  async checkout(

    customerId: string,

    userId: string,

    input: {

      paymentMethod: PaymentMethod;

      deliveryAddress: string;

      deliveryCity: string;

      deliveryNotes?: string;

      installationRequired?: boolean;

      installationLocation?: string;

      preferredDeliveryDate?: string;

      customerName: string;

      customerEmail?: string;

      customerPhone?: string;

    }

  ) {

    const cart = await this.cartService.getCart(customerId);

    if (!cart || cart.items.length === 0) {

      throw new Error('Cart is empty');

    }



    for (const item of cart.items) {

      const product = await fetchProduct(item.productId);

      if (product && product.quantityInStock < item.quantity) {

        throw new Error(`Insufficient stock for ${product.productName}`);

      }

    }



    const subtotal = cart.items.reduce(

      (sum, item) => sum + Number(item.unitPrice) * item.quantity,

      0

    );

    const taxAmount = Math.round(subtotal * (TAX_RATE / 100) * 100) / 100;

    const totalAmount = subtotal + taxAmount;



    const order = await prisma.order.create({

      data: {

        orderNumber: generateOrderNumber(),

        customerId,

        userId,

        subtotal,

        taxAmount,

        totalAmount,

        paymentMethod: input.paymentMethod,

        paymentStatus: PaymentStatus.Pending,

        deliveryStatus: DeliveryStatus.Pending,

        otpVerificationStatus: OtpVerificationStatus.Verified,

        invoiceGeneratedStatus: InvoiceGeneratedStatus.Pending,

        deliveryAddress: input.deliveryAddress,

        deliveryCity: input.deliveryCity,

        deliveryNotes: input.deliveryNotes,

        installationRequired: input.installationRequired ?? false,

        installationLocation: input.installationLocation,

        preferredDeliveryDate: input.preferredDeliveryDate

          ? new Date(input.preferredDeliveryDate)

          : undefined,

        items: {

          create: cart.items.map((item) => ({

            productId: item.productId,

            productName: item.productName,

            productType: item.productType,

            quantity: item.quantity,

            unitPrice: item.unitPrice,

            lineTotal: Number(item.unitPrice) * item.quantity,

            expirationDate: item.expirationDate,

            expirationPeriodMonths: item.expirationPeriodMonths,

            serviceIntervalMonths: item.serviceIntervalMonths,

          })),

        },

      },

      include: { items: true },

    });



    await this.eventBus.publish(EventType.ORDER_CREATED, {

      orderId: order.id,

      orderNumber: order.orderNumber,

      customerId,

      userId,

      totalAmount: Number(order.totalAmount),

      itemCount: order.items.length,

    });



    await reduceInventoryStock(

      order.id,

      order.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),

      { orderNumber: order.orderNumber, userId }

    );



    const dueDate = new Date();

    dueDate.setDate(dueDate.getDate() + 30);



    const invoiceNumber = generateInvoiceNumber();

    const customerName = input.customerName || 'Customer';

    const customerAddress = [order.deliveryAddress, order.deliveryCity].filter(Boolean).join(', ');



    const invoice = await prisma.invoice.create({

      data: {

        invoiceNumber,

        orderId: order.id,

        customerId,

        customerName,

        customerEmail: input.customerEmail,

        customerPhone: input.customerPhone,

        customerAddress,

        companyName: process.env.COMPANY_NAME || 'FireSafe Solutions Ltd',

        companyAddress: process.env.COMPANY_ADDRESS || '123 Safety Avenue, Nairobi, Kenya',

        companyPhone: process.env.COMPANY_PHONE || '+254 700 000 000',

        companyEmail: process.env.COMPANY_EMAIL || 'billing@firesafe.local',

        subtotal: order.subtotal,

        taxRate: TAX_RATE,

        taxAmount: order.taxAmount,

        totalAmount: order.totalAmount,

        paymentStatus: PaymentStatus.Paid,

        paymentMethod: order.paymentMethod,

        dueDate,

      },

    });



    const pdfUrl = await generateInvoicePdf({ invoice, order, items: order.items });



    const [updatedOrder, payment, updatedInvoice] = await prisma.$transaction([

      prisma.order.update({

        where: { id: order.id },

        data: {

          paymentStatus: PaymentStatus.Paid,

          deliveryStatus: DeliveryStatus.Scheduled,

          invoiceGeneratedStatus: InvoiceGeneratedStatus.Generated,

          confirmedAt: new Date(),

        },

        include: { items: true, invoices: true, payments: true },

      }),

      prisma.payment.create({

        data: {

          orderId: order.id,

          amount: order.totalAmount,

          paymentMethod: order.paymentMethod,

          status: PaymentStatus.Paid,

          transactionRef: `PAY-${order.orderNumber}`,

          paidAt: new Date(),

        },

      }),

      prisma.invoice.update({

        where: { id: invoice.id },

        data: { pdfUrl, paymentStatus: PaymentStatus.Paid },

      }),

    ]);



    await this.cartService.clearCart(customerId);



    await this.eventBus.publish(EventType.INVOICE_GENERATED, {

      invoiceId: updatedInvoice.id,

      invoiceNumber: updatedInvoice.invoiceNumber,

      orderId: order.id,

      orderNumber: order.orderNumber,

      customerId,

      totalAmount: Number(updatedInvoice.totalAmount),

      pdfUrl,

    });



    const completedPayload: OrderCompletedPayload = {

      orderId: order.id,

      orderNumber: order.orderNumber,

      customerId,

      userId,

      items: order.items.map((item) => ({

        productId: item.productId,

        productName: item.productName,

        quantity: item.quantity,

        unitPrice: Number(item.unitPrice),

        expirationPeriodMonths: item.expirationPeriodMonths,

        serviceIntervalMonths: item.serviceIntervalMonths,

        expirationDate: item.expirationDate
          ? item.expirationDate.toISOString().slice(0, 10)
          : undefined,

      })),

      totalAmount: Number(order.totalAmount),

      invoiceId: updatedInvoice.id,

    };



    await this.eventBus.publish(EventType.ORDER_COMPLETED, completedPayload);



    const assetCount = await provisionAssetsFromOrder(completedPayload);

    if (assetCount > 0) {

      console.log(`[CheckoutService] Provisioned ${assetCount} extinguisher asset(s) for order ${order.orderNumber}`);

    }



    return {

      order: updatedOrder,

      payment,

      invoice: updatedInvoice,

      message: 'Order placed successfully',

    };

  }

}


