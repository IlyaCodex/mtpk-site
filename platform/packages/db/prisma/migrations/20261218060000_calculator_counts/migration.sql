CREATE TABLE "leads"."calculator_counts" (
    "day" DATE NOT NULL,
    "calculator" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "calculator_counts_pkey" PRIMARY KEY ("day", "calculator")
);

-- Нижняя граница отчёта даже при отсутствии расчётов в день запуска.
INSERT INTO "leads"."calculator_counts" ("day", "calculator")
VALUES ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Yekaterinburg')::date, 'metal');
