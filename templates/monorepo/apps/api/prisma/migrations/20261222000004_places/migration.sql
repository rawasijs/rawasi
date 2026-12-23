-- Countries, and the Kingdom's regions, governorates and cities: empty here, filled by the seed
-- (@rawasi/seed), which finds its rows again by their code.
CREATE TABLE "countries" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT COLLATE rawasi_ar NOT NULL,
    "name_en" TEXT NOT NULL,
    "nationality" TEXT,
    "nationality_en" TEXT,
    "dial_code" TEXT,
    "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name" || ' ' || "name_en" || ' ' || coalesce("nationality", '') || ' ' || coalesce("nationality_en", ''))) STORED,

    CONSTRAINT "countries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "regions" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "country_id" UUID NOT NULL,
    "name" TEXT COLLATE rawasi_ar NOT NULL,
    "name_en" TEXT NOT NULL,
    "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name" || ' ' || "name_en")) STORED,

    CONSTRAINT "regions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "governorates" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "region_id" UUID NOT NULL,
    "name" TEXT COLLATE rawasi_ar NOT NULL,
    "name_en" TEXT NOT NULL,
    "is_region_seat" BOOLEAN NOT NULL DEFAULT false,
    "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name" || ' ' || "name_en")) STORED,

    CONSTRAINT "governorates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cities" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "region_id" UUID NOT NULL,
    "governorate_id" UUID,
    "name" TEXT COLLATE rawasi_ar NOT NULL,
    "name_en" TEXT NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name" || ' ' || "name_en")) STORED,

    CONSTRAINT "cities_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "countries_code_key" ON "countries"("code");
CREATE UNIQUE INDEX "regions_code_key" ON "regions"("code");
CREATE UNIQUE INDEX "governorates_code_key" ON "governorates"("code");
CREATE UNIQUE INDEX "cities_code_key" ON "cities"("code");
CREATE INDEX "regions_country_id_idx" ON "regions"("country_id");
CREATE INDEX "governorates_region_id_idx" ON "governorates"("region_id");
CREATE INDEX "cities_region_id_idx" ON "cities"("region_id");
CREATE INDEX "cities_governorate_id_idx" ON "cities"("governorate_id");

ALTER TABLE "regions" ADD CONSTRAINT "regions_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "governorates" ADD CONSTRAINT "governorates_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cities" ADD CONSTRAINT "cities_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cities" ADD CONSTRAINT "cities_governorate_id_fkey" FOREIGN KEY ("governorate_id") REFERENCES "governorates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
