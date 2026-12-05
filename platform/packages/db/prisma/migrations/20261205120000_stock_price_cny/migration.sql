-- AlterTable: цена позиции склада в юанях — рубли (price) считает контент-сервис по курсу юаня, до тысяч
ALTER TABLE "content"."stock_items" ADD COLUMN     "price_cny" INTEGER;
