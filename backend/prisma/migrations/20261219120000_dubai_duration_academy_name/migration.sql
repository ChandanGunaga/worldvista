-- Dubai package duration 4N/5D -> 3N/4D, and "Market Analysis Education" -> "Market Analysis Academy" in FAQs.
UPDATE "TourPackage" SET "nights" = 3, "days" = 4 WHERE "slug" = 'dubai-elite';
UPDATE "Faq" SET "question" = replace("question", 'Market Analysis Education', 'Market Analysis Academy'), "answer" = replace("answer", 'Market Analysis Education', 'Market Analysis Academy');
