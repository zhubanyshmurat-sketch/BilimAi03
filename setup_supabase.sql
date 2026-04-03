-- Таблица классов
CREATE TABLE classes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL UNIQUE,
  created_at timestamptz DEFAULT now()
);

-- Добавить классы
INSERT INTO classes (name) VALUES 
  ('5А'), ('5Б'), ('5В'),
  ('6А'), ('6Б'), ('6В'),
  ('7А'), ('7Б'), ('7В'),
  ('8А'), ('8Б'), ('8В'),
  ('9А'), ('9Б'), ('9В'),
  ('10А'), ('10Б'), ('10В'),
  ('11А'), ('11Б'), ('11В');

-- Таблица пользователей (привязка к классу)
CREATE TABLE users (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password text NOT NULL, -- В продакшене нужен хэш, но пока для совместимости оставляем как есть. Авторизация самописная.
  role text NOT NULL CHECK (role IN ('student', 'teacher')),
  class_id uuid REFERENCES classes(id) ON DELETE SET NULL,
  coins integer DEFAULT 100,
  created_at timestamptz DEFAULT now()
);

-- Таблица ДЗ отправленных учениками
CREATE TABLE homework_submissions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id uuid REFERENCES users(id) ON DELETE CASCADE,
  teacher_id uuid REFERENCES users(id) ON DELETE SET NULL,
  subject text NOT NULL,
  topic text,
  image_data text, -- Сохраняем Base64 строку (как в LocalStorage)
  ocr_text text,
  status text DEFAULT 'Новое' CHECK (status IN ('Новое', 'Teacher_Verified')),
  score integer,
  scale integer DEFAULT 5,
  verdict text,
  comment text,
  advice text,
  appealed boolean DEFAULT false,
  checked_by_teacher boolean DEFAULT false,
  seen_by_student boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Таблица заданий, разосланных учителем
CREATE TABLE teacher_assignments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id uuid REFERENCES users(id) ON DELETE SET NULL,
  teacher_name text NOT NULL,
  class_id uuid REFERENCES classes(id) ON DELETE CASCADE,
  subject text NOT NULL,
  topic text NOT NULL,
  content text NOT NULL,
  deadline date,
  file_data text, -- Если есть прикрепленный файл
  file_mime text,
  created_at timestamptz DEFAULT now()
);

-- Состояние задания (назначено ли ученику, выполнил ли он его)
CREATE TABLE student_task_status (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  assignment_id uuid REFERENCES teacher_assignments(id) ON DELETE CASCADE,
  student_id uuid REFERENCES users(id) ON DELETE CASCADE,
  status text DEFAULT 'assigned' CHECK (status IN ('assigned', 'completed')),
  assigned_at timestamptz DEFAULT now(),
  UNIQUE(assignment_id, student_id)
);

-- Настройки RLS (отключаем строгую политику для упрощения демо, так как Auth самописный)
-- В реальном проекте здесь будет интеграция с Supabase Auth.
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read classes" ON classes FOR SELECT USING (true);
CREATE POLICY "Public insert classes" ON classes FOR INSERT WITH CHECK (true);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read users" ON users FOR SELECT USING (true);
CREATE POLICY "Public insert users" ON users FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update users" ON users FOR UPDATE USING (true);

ALTER TABLE homework_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read all" ON homework_submissions FOR SELECT USING (true);
CREATE POLICY "Public insert all" ON homework_submissions FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update all" ON homework_submissions FOR UPDATE USING (true);

ALTER TABLE teacher_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read assignments" ON teacher_assignments FOR SELECT USING (true);
CREATE POLICY "Public insert assignments" ON teacher_assignments FOR INSERT WITH CHECK (true);

ALTER TABLE student_task_status ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read task status" ON student_task_status FOR SELECT USING (true);
CREATE POLICY "Public insert task status" ON student_task_status FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update task status" ON student_task_status FOR UPDATE USING (true);
