-- How often the public site was visited, a row a day. Nothing about who.
CREATE TABLE "cms_visits" (
    "day" DATE NOT NULL,
    "visits" INTEGER NOT NULL DEFAULT 0,
    "views" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "cms_visits_pkey" PRIMARY KEY ("day")
);
