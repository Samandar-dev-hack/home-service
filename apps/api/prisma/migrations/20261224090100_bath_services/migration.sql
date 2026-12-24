UPDATE "Service" SET "sortOrder" = 24 WHERE "key" = 'kafelOther';

INSERT INTO "Service" ("key", "category", "priceKind", "amount", "sortOrder") VALUES
    ('kafelBathtub', 'kafel', 'ON_SITE', NULL, 18),
    ('kafelSink', 'kafel', 'ON_SITE', NULL, 19),
    ('kafelToilet', 'kafel', 'ON_SITE', NULL, 20),
    ('kafelWallToilet', 'kafel', 'ON_SITE', NULL, 21),
    ('kafelMixer', 'kafel', 'ON_SITE', NULL, 22),
    ('kafelMirror', 'kafel', 'ON_SITE', NULL, 23);
