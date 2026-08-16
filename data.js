// ============================================================
// data.js - データモデル・ストレージ管理
// ============================================================

const STORAGE_KEY = 'udemy-progress-tracker';

// ワークフロー定義（10ステップ）
const WORKFLOW_STEPS = [
  { id: 1, name: '講座の概要作成', description: '講座の構成・目的を策定する' },
  { id: 2, name: '演習課題の大枠決定', description: '演習の方向性・テーマを決定する' },
  { id: 3, name: '演習作成', description: '実際の演習課題を作成する' },
  { id: 4, name: '講座の台本作成', description: '各レクチャーの台本を作成する' },
  { id: 5, name: '講座のスライド作成', description: 'プレゼンテーションスライドを作成する' },
  { id: 6, name: 'PNG化してデザイン確認・修正', description: 'スライドをPNG化してデザインチェック・修正する' },
  { id: 7, name: '音声生成', description: '台本から音声を生成する' },
  { id: 8, name: 'スライドと音声で動画生成', description: 'スライドと音声を合わせて最終動画を生成する' },
  { id: 9, name: '演習・配布資料の最終仕上げ', description: '演習と配布資料をファイナライズする' },
  { id: 10, name: '講座に必要な情報作成', description: 'Udemy掲載用のメタ情報を整備する' },
];

// ステータス定義
const STATUSES = {
  TODO: { id: 'TODO', label: '未着手', color: '#626F86' },
  IN_PROGRESS: { id: 'IN_PROGRESS', label: '作業中', color: '#0065FF' },
  IN_REVIEW: { id: 'IN_REVIEW', label: '確認中', color: '#CF9F02' },
  DONE: { id: 'DONE', label: '完了', color: '#1F845A' },
};

const STATUS_ORDER = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

// 優先度定義
const PRIORITIES = {
  LOW: { id: 'LOW', label: '低', color: '#626F86' },
  MEDIUM: { id: 'MEDIUM', label: '中', color: '#0065FF' },
  HIGH: { id: 'HIGH', label: '高', color: '#E56910' },
  URGENT: { id: 'URGENT', label: '最高', color: '#CA3521' },
};

// ============================================================
// ユーティリティ
// ============================================================

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function nowISO() {
  return new Date().toISOString();
}

// ============================================================
// データストア
// ============================================================

class DataStore {
  constructor() {
    this.courses = [];
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        this.courses = JSON.parse(raw);
      }
    } catch (e) {
      console.error('データの読み込みに失敗しました:', e);
      this.courses = [];
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.courses));
    } catch (e) {
      console.error('データの保存に失敗しました:', e);
    }
  }

  createCourse(name) {
    const course = {
      id: generateId(),
      name: name.trim(),
      createdAt: nowISO(),
      updatedAt: nowISO(),
      tickets: WORKFLOW_STEPS.map(step => ({
        id: generateId(),
        stepId: step.id,
        name: step.name,
        description: step.description,
        status: 'TODO',
        priority: 'MEDIUM',
        notes: '',
        startedAt: null,
        completedAt: null,
        createdAt: nowISO(),
        updatedAt: nowISO(),
      })),
    };
    this.courses.push(course);
    this.save();
    return course;
  }

  getCourse(courseId) {
    return this.courses.find(c => c.id === courseId) || null;
  }

  getAllCourses() {
    return this.courses;
  }

  updateCourseName(courseId, newName) {
    const course = this.getCourse(courseId);
    if (course) {
      course.name = newName.trim();
      course.updatedAt = nowISO();
      this.save();
    }
    return course;
  }

  deleteCourse(courseId) {
    this.courses = this.courses.filter(c => c.id !== courseId);
    this.save();
  }

  getTicket(courseId, ticketId) {
    const course = this.getCourse(courseId);
    if (!course) return null;
    return course.tickets.find(t => t.id === ticketId) || null;
  }

  updateTicketStatus(courseId, ticketId, newStatus) {
    const ticket = this.getTicket(courseId, ticketId);
    if (!ticket) return null;

    const oldStatus = ticket.status;
    ticket.status = newStatus;
    ticket.updatedAt = nowISO();

    if (oldStatus === 'TODO' && newStatus !== 'TODO' && !ticket.startedAt) {
      ticket.startedAt = nowISO();
    }
    if (newStatus === 'DONE' && !ticket.completedAt) {
      ticket.completedAt = nowISO();
    }
    if (newStatus !== 'DONE') {
      ticket.completedAt = null;
    }

    const course = this.getCourse(courseId);
    if (course) course.updatedAt = nowISO();

    this.save();
    return ticket;
  }

  updateTicketPriority(courseId, ticketId, newPriority) {
    const ticket = this.getTicket(courseId, ticketId);
    if (!ticket) return null;
    ticket.priority = newPriority;
    ticket.updatedAt = nowISO();
    this.save();
    return ticket;
  }

  updateTicketNotes(courseId, ticketId, notes) {
    const ticket = this.getTicket(courseId, ticketId);
    if (!ticket) return null;
    ticket.notes = notes;
    ticket.updatedAt = nowISO();
    this.save();
    return ticket;
  }

  getCourseProgress(courseId) {
    const course = this.getCourse(courseId);
    if (!course) return 0;
    const done = course.tickets.filter(t => t.status === 'DONE').length;
    return Math.round((done / course.tickets.length) * 100);
  }

  getCourseStats(courseId) {
    const course = this.getCourse(courseId);
    if (!course) return { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 };
    const stats = { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 };
    course.tickets.forEach(t => { stats[t.status]++; });
    return stats;
  }

  getOverallStats() {
    let completed = 0;
    let inProgress = 0;
    let notStarted = 0;
    const total = this.courses.length;

    this.courses.forEach(course => {
      const progress = this.getCourseProgress(course.id);
      if (progress === 100) completed++;
      else if (progress > 0) inProgress++;
      else notStarted++;
    });

    return { completed, inProgress, notStarted, total };
  }

  getCurrentStep(courseId) {
    const course = this.getCourse(courseId);
    if (!course) return null;
    const active = course.tickets
      .filter(t => t.status !== 'DONE')
      .sort((a, b) => a.stepId - b.stepId);
    return active.length > 0 ? active[0] : null;
  }

  exportJSON() {
    const data = {
      version: 1,
      exportedAt: nowISO(),
      courses: this.courses,
    };
    return JSON.stringify(data, null, 2);
  }

  importJSON(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      if (data.version && Array.isArray(data.courses)) {
        this.courses = data.courses;
        this.save();
        return { success: true, count: data.courses.length };
      }
      throw new Error('無効なデータ形式です');
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  bulkCreateCourses(names) {
    const existing = new Set(this.courses.map(c => c.name));
    let created = 0;
    names.forEach(name => {
      if (!existing.has(name)) {
        this.createCourse(name);
        created++;
      }
    });
    return created;
  }
}

const store = new DataStore();
