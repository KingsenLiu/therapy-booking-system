-- 为治疗师生成未来14天的可预约时段
-- Buffer: 15分钟, 每时段60分钟, 实际间隔75分钟
-- 运行: psql -U therapy -d therapy_booking -f seed-slots.sql

DO $$
DECLARE
  t_id UUID;
  d DATE;
  slot_start TIMESTAMPTZ;
  slot_end TIMESTAMPTZ;
  h INT;
BEGIN
  FOR t_id IN SELECT id FROM therapists LIMIT 1
  LOOP
    FOR d IN SELECT generate_series(CURRENT_DATE, CURRENT_DATE + 13, '1 day'::interval)::DATE
    LOOP
      -- 跳过周日
      IF EXTRACT(DOW FROM d) = 0 THEN CONTINUE; END IF;
      -- 9:00-17:00, 每75分钟一个时段 (60min + 15min buffer)
      FOR h IN 0..4 LOOP
        slot_start := (d + TIME '09:00' + (h * 75 || ' minutes')::interval) AT TIME ZONE 'Australia/Canberra';
        slot_end := slot_start + INTERVAL '60 minutes';
        INSERT INTO slots (therapist_id, start_time, end_time, status)
        VALUES (t_id, slot_start, slot_end, 'available')
        ON CONFLICT DO NOTHING;
      END LOOP;
    END LOOP;
  END LOOP;
END $$;
