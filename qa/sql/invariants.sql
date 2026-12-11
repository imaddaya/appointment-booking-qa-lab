-- Q01: zero rows means no duplicate confirmed slot reservations.
\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'slotdesk_test' THEN
    RAISE EXCEPTION 'Run verification only on slotdesk_test';
  END IF;
  IF EXISTS (SELECT slot_id FROM appointments WHERE status='confirmed' GROUP BY slot_id HAVING count(*)>1) THEN
    RAISE EXCEPTION 'Duplicate active slot';
  END IF;
  IF EXISTS (SELECT a.id FROM appointments a JOIN users u ON u.id=a.customer_id JOIN slots s ON s.id=a.slot_id JOIN providers p ON p.id=s.provider_id WHERE u.role <> 'customer' OR a.service_id <> p.service_id) THEN
    RAISE EXCEPTION 'Invalid owner or incompatible service';
  END IF;
END $$;
SELECT slot_id, count(*) FROM appointments WHERE status='confirmed' GROUP BY slot_id HAVING count(*)>1;
-- Q02: every appointment has a valid customer role and compatible service.
SELECT a.id FROM appointments a JOIN users u ON u.id=a.customer_id JOIN slots s ON s.id=a.slot_id JOIN providers p ON p.id=s.provider_id WHERE u.role <> 'customer' OR a.service_id <> p.service_id;
-- Q03: explicit timezone comparison; starts_at is timestamptz and stored as an instant.
SELECT id, starts_at AT TIME ZONE 'UTC' AS utc_time, starts_at AT TIME ZONE 'Africa/Cairo' AS cairo_time FROM slots ORDER BY id LIMIT 5;
-- Q04: cancelled appointments do not reserve a slot by themselves.
SELECT a.id, a.slot_id, NOT EXISTS(SELECT 1 FROM appointments active WHERE active.slot_id=a.slot_id AND active.status='confirmed') AS slot_released FROM appointments a WHERE a.status='cancelled' ORDER BY a.id DESC LIMIT 10;
