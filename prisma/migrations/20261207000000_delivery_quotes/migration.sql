-- Delivery fees that are confirmed on WhatsApp rather than fixed at checkout.
ALTER TABLE "DeliveryZone" ADD COLUMN "feeNote" TEXT;
ALTER TABLE "Order" ADD COLUMN "deliveryNote" TEXT;
