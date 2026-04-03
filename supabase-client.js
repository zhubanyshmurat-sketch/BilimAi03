// Конфигурация Supabase (из запроса пользователя)
const SUPABASE_URL = 'https://hxcsvlzeyoazwrntwsws.supabase.co';
const SUPABASE_KEY = 'sb_publishable_6CsEUhrHI9SzC6M1GocfvQ_gX85Ptvq';

// Инициализация клиента Supabase
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const SupabaseAPI = {
  // Загрузка списка классов
  async getClasses() {
    try {
      const { data, error } = await supabase.from('classes').select('*').order('name');
      if (error) throw error;
      return data;
    } catch (e) {
      console.error('getClasses error:', e);
      return [];
    }
  },

  // Регистрация пользователя (возвращает объект пользователя)
  async registerUser(userData) {
    try {
      const { data, error } = await supabase.from('users').insert([{
        name: userData.name,
        email: userData.email,
        password: userData.password,
        role: userData.role,
        class_id: userData.class_id || null,
        coins: 100
      }]).select().single();
      if (error) throw error;
      return data;
    } catch (e) {
      console.error('registerUser error:', e);
      throw e;
    }
  },

  // Вход пользователя
  async loginUser(email, password) {
    try {
      // Ищем по email и паролю
      const { data, error } = await supabase
        .from('users')
        .select(`*, classes(name)`)
        .eq('email', email)
        .eq('password', password)
        .single();
      
      if (error) throw error;
      
      // Форматируем для совместимости с app.js
      return {
        ...data,
        class: data.classes ? data.classes.name : null
      };
    } catch (e) {
      console.error('loginUser error:', e);
      throw e;
    }
  },

  // Получить всех пользователей-учеников (для совместимости)
  async getStudentsByClass(classId) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('role', 'student')
        .eq('class_id', classId);
      if (error) throw error;
      return data;
    } catch (e) {
      console.error('getStudentsByClass error:', e);
      return [];
    }
  },

  // Получить всех учителей (для дропдауна отправки ДЗ)
  async getTeachers() {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('role', 'teacher');
      if (error) throw error;
      return data;
    } catch (e) {
      console.error('getTeachers error:', e);
      return [];
    }
  },

  // Отправка ДЗ учеником
  async submitHomework(hwData) {
    try {
      const { data, error } = await supabase.from('homework_submissions').insert([{
        student_id: hwData.studentId,
        teacher_id: hwData.teacherId,
        subject: hwData.subject,
        topic: hwData.topic,
        image_data: hwData.image,
        scale: hwData.scale,
        status: 'Новое'
      }]).select().single();
      if (error) throw error;
      return data;
    } catch (e) {
      console.error('submitHomework error:', e);
      throw e;
    }
  },

  // Рассылка ДЗ учителем
  async distributeHomework(assignmentData) {
    try {
      // 1. Создаем задание
      const { data: assignment, error: assignmentError } = await supabase
        .from('teacher_assignments')
        .insert([{
          teacher_id: assignmentData.teacherId,
          teacher_name: assignmentData.teacherName,
          class_id: assignmentData.classId,
          subject: assignmentData.subject,
          topic: assignmentData.topic,
          content: assignmentData.content,
          deadline: assignmentData.deadline,
          file_data: assignmentData.fileData,
          file_mime: assignmentData.fileMime
        }])
        .select()
        .single();
      
      if (assignmentError) throw assignmentError;

      // 2. Получаем учеников этого класса
      const students = await this.getStudentsByClass(assignmentData.classId);

      // 3. Создаем записи для каждого ученика
      if (students && students.length > 0) {
        const statusesToInsert = students.map(student => ({
          assignment_id: assignment.id,
          student_id: student.id,
          status: 'assigned'
        }));
        
        const { error: statusesError } = await supabase
          .from('student_task_status')
          .insert(statusesToInsert);
          
        if (statusesError) throw statusesError;
      }

      return { assignment, studentsCount: students ? students.length : 0 };
    } catch (e) {
      console.error('distributeHomework error:', e);
      throw e;
    }
  },

  // Ученик получает свои задания от учителя
  async getStudentTasks(studentId) {
    try {
      const { data, error } = await supabase
        .from('student_task_status')
        .select(`
          id, status, assigned_at,
          assignment:teacher_assignments(*)
        `)
        .eq('student_id', studentId)
        .eq('status', 'assigned');
        
      if (error) throw error;
      
      // Форматируем для совместимости с app.js
      return data.map(item => ({
        id: item.id, // Это ID записи статуса
        masterId: item.assignment.id,
        master: item.assignment, // полные данные о задании
        status: item.status,
        dateAssigned: item.assigned_at
      }));
    } catch (e) {
      console.error('getStudentTasks error:', e);
      return [];
    }
  },

  // Ученик получает свою отправленную историю ДЗ
  async getStudentHomeworkHistory(studentId) {
    try {
      const { data, error } = await supabase
        .from('homework_submissions')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      
      // Форматируем под старый формат
      return data.map(val => ({
        ...val,
        image: val.image_data, 
        date: new Date(val.created_at).getTime()
      }));
    } catch (e) {
      console.error('getStudentHomeworkHistory error:', e);
      return [];
    }
  },

  // Учитель получает работы на проверку
  async getTeacherSubmissions(teacherId) {
    try {
      const { data, error } = await supabase
        .from('homework_submissions')
        .select('*, student:users(name, classes(name))')
        .eq('teacher_id', teacherId)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      
      // Форматируем под старый формат
      return data.map(val => ({
        ...val,
        image: val.image_data,
        date: new Date(val.created_at).getTime(),
        studentName: val.student?.name,
        studentClass: val.student?.classes?.name
      }));
    } catch (e) {
      console.error('getTeacherSubmissions error:', e);
      return [];
    }
  },

  // Учитель сохраняет результат проверки
  async saveTeacherGrading(submissionId, updateData) {
    try {
      const { data, error } = await supabase
        .from('homework_submissions')
        .update({
          score: updateData.score,
          comment: updateData.comment,
          verdict: updateData.verdict,
          status: updateData.status,
          checked_by_teacher: updateData.checkedByTeacher
        })
        .eq('id', submissionId)
        .select();
        
      if (error) throw error;
      return true;
    } catch (e) {
      console.error('saveTeacherGrading error:', e);
      throw e;
    }
  },
  
  // Ученик помечает работу как прочитанную
  async markHwAsSeen(submissionId) {
    try {
      const { data, error } = await supabase
        .from('homework_submissions')
        .update({ seen_by_student: true })
        .eq('id', submissionId)
        .select();
      if (error) throw error;
      return true;
    } catch (e) {
      console.error('markHwAsSeen error:', e);
      return false;
    }
  }
};
