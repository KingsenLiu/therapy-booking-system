-- Therapy Booking System - Database Schema
-- 支持审计跟踪、Buffer Time、状态机

-- 扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 服务项目表
CREATE TABLE services (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  price_cents INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 治疗师表
CREATE TABLE therapists (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  qualifications TEXT,
  specialties TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 患者表 (区分下单人和受治人)
CREATE TABLE patients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  -- 受治人信息 (家长替孩子预约时)
  patient_name VARCHAR(100),
  patient_dob DATE,
  relationship VARCHAR(50),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 排班池 (状态机: Available, Reserved, Booked, Blocked)
CREATE TYPE slot_status AS ENUM ('available', 'reserved', 'booked', 'blocked');

CREATE TABLE slots (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  therapist_id UUID NOT NULL REFERENCES therapists(id) ON DELETE CASCADE,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  status slot_status NOT NULL DEFAULT 'available',
  reserved_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(therapist_id, start_time)
);

CREATE INDEX idx_slots_therapist_date ON slots(therapist_id, start_time);
CREATE INDEX idx_slots_status ON slots(status);
CREATE INDEX idx_slots_start ON slots(start_time);

-- 治疗师假期/不可用
CREATE TABLE therapist_unavailable (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  therapist_id UUID NOT NULL REFERENCES therapists(id) ON DELETE CASCADE,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  reason VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 预约单
CREATE TYPE appointment_status AS ENUM ('pending', 'confirmed', 'completed', 'canceled', 'no_show');

CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id),
  therapist_id UUID NOT NULL REFERENCES therapists(id),
  service_id UUID NOT NULL REFERENCES services(id),
  slot_id UUID NOT NULL REFERENCES slots(id),
  status appointment_status NOT NULL DEFAULT 'pending',
  notes TEXT,
  cancel_token VARCHAR(64) UNIQUE,
  canceled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_by VARCHAR(50) DEFAULT 'system',
  updated_by VARCHAR(50) DEFAULT 'system'
);

CREATE INDEX idx_appointments_patient ON appointments(patient_id);
CREATE INDEX idx_appointments_therapist ON appointments(therapist_id);
CREATE INDEX idx_appointments_slot ON appointments(slot_id);
CREATE INDEX idx_appointments_status ON appointments(status);
CREATE INDEX idx_appointments_date ON appointments(created_at);

-- 审计日志 (可选扩展)
CREATE TABLE audit_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  table_name VARCHAR(50),
  record_id UUID,
  action VARCHAR(20),
  old_data JSONB,
  new_data JSONB,
  changed_at TIMESTAMPTZ DEFAULT NOW(),
  changed_by VARCHAR(100)
);

-- 更新 updated_at 触发器
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER services_updated BEFORE UPDATE ON services
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER therapists_updated BEFORE UPDATE ON therapists
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER patients_updated BEFORE UPDATE ON patients
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER slots_updated BEFORE UPDATE ON slots
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER appointments_updated BEFORE UPDATE ON appointments
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at();

-- 种子数据
INSERT INTO services (name, duration_minutes, price_cents, description) VALUES
  ('儿童发音矫正', 60, 15000, '针对儿童发音问题的专业评估与训练'),
  ('成人吞咽障碍', 45, 12000, '成人吞咽功能评估与康复训练'),
  ('语言发育迟缓', 60, 18000, '儿童语言发育评估与干预');

-- 默认密码: password
INSERT INTO therapists (name, email, password_hash, phone, qualifications, specialties) VALUES
  ('Emma Chen', 'emma@therapy.example.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '0400000000', '言语病理学硕士', ARRAY['儿童发音', '语言发育']),
  ('Dr. Smith', 'smith@therapy.example.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '0411111111', '临床言语治疗师', ARRAY['成人吞咽', '嗓音障碍']);
