UPDATE "TourPackage"
SET "chargeNote" = '+ service charge'
WHERE slug IN ('dubai-elite', 'thailand', 'domestic-tours')
  AND "chargeNote" IN ('+ charge', '+charge');
