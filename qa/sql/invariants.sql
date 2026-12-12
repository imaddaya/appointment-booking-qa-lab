-- Real-life interval invariants. Always run on the isolated QA database.
\set ON_ERROR_STOP on
DO $$ BEGIN
 IF current_database()<>'slotdesk_test' THEN RAISE EXCEPTION 'QA database required'; END IF;
 IF EXISTS(SELECT 1 FROM appointments a JOIN users u ON u.id=a.customer_id WHERE u.role<>'customer') THEN RAISE EXCEPTION 'Invalid customer role'; END IF;
 IF EXISTS(SELECT 1 FROM appointments a JOIN slots s ON s.id=a.slot_id WHERE a.provider_id<>s.provider_id OR a.starts_at<>s.starts_at OR a.ends_at<>a.starts_at+make_interval(mins=>a.duration_minutes) OR a.blocks_until<>a.ends_at+make_interval(mins=>a.buffer_minutes)) THEN RAISE EXCEPTION 'Appointment interval or candidate mismatch'; END IF;
 IF EXISTS(SELECT 1 FROM appointments a JOIN appointments b ON a.id<b.id AND a.provider_id=b.provider_id WHERE a.status='confirmed' AND b.status='confirmed' AND tstzrange(a.starts_at,a.blocks_until,'[)') && tstzrange(b.starts_at,b.blocks_until,'[)')) THEN RAISE EXCEPTION 'Provider overlap'; END IF;
 IF EXISTS(SELECT 1 FROM appointments a JOIN appointments b ON a.id<b.id AND a.customer_id=b.customer_id WHERE a.status='confirmed' AND b.status='confirmed' AND tstzrange(a.starts_at,a.ends_at,'[)') && tstzrange(b.starts_at,b.ends_at,'[)')) THEN RAISE EXCEPTION 'Customer overlap'; END IF;
 IF EXISTS(SELECT 1 FROM appointments a WHERE a.status='confirmed' AND a.ends_at>now() AND NOT EXISTS(SELECT 1 FROM provider_services ps WHERE ps.provider_id=a.provider_id AND ps.service_id=a.service_id)) THEN RAISE EXCEPTION 'Future booking lacks offering'; END IF;
 IF EXISTS(SELECT 1 FROM appointments a WHERE NOT EXISTS(SELECT 1 FROM appointment_events e WHERE e.appointment_id=a.id)) THEN RAISE EXCEPTION 'Booking lacks history'; END IF;
END $$;
SELECT 'Interval, customer, offering and history invariants passed' AS result;
-- Display instants without changing them.
SELECT id,starts_at AT TIME ZONE 'UTC' AS utc_start,starts_at AT TIME ZONE 'Asia/Tokyo' AS tokyo_start FROM appointments ORDER BY id DESC LIMIT 5;
