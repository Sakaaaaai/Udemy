// ============================================================
// drag-drop.js - ドラッグ&ドロップ機能
// ============================================================

class DragDropManager {
  constructor() {
    this.draggedElement = null;
    this.draggedTicketId = null;
    this.draggedCourseId = null;
    this.placeholder = null;
  }

  init() {
    // ドロップゾーンにイベントを設定
    const dropZones = document.querySelectorAll('[data-drop-status]');
    dropZones.forEach(zone => {
      zone.addEventListener('dragover', (e) => this.handleDragOver(e));
      zone.addEventListener('dragenter', (e) => this.handleDragEnter(e));
      zone.addEventListener('dragleave', (e) => this.handleDragLeave(e));
      zone.addEventListener('drop', (e) => this.handleDrop(e));
    });
  }

  // チケットカードにドラッグイベントを設定
  makeTicketDraggable(cardEl, courseId, ticketId) {
    cardEl.setAttribute('draggable', 'true');
    cardEl.dataset.ticketId = ticketId;
    cardEl.dataset.courseId = courseId;

    cardEl.addEventListener('dragstart', (e) => this.handleDragStart(e, cardEl, courseId, ticketId));
    cardEl.addEventListener('dragend', (e) => this.handleDragEnd(e, cardEl));
  }

  handleDragStart(e, cardEl, courseId, ticketId) {
    this.draggedElement = cardEl;
    this.draggedTicketId = ticketId;
    this.draggedCourseId = courseId;

    // ドラッグ中のスタイル
    requestAnimationFrame(() => {
      cardEl.classList.add('dragging');
    });

    // ドラッグイメージのデータ
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify({ courseId, ticketId }));
  }

  handleDragEnd(e, cardEl) {
    cardEl.classList.remove('dragging');
    this.draggedElement = null;
    this.draggedTicketId = null;
    this.draggedCourseId = null;

    // すべてのドロップゾーンのハイライトを解除
    document.querySelectorAll('.kanban-column').forEach(col => {
      col.classList.remove('drag-over');
    });

    // プレースホルダーを削除
    if (this.placeholder) {
      this.placeholder.remove();
      this.placeholder = null;
    }
  }

  handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }

  handleDragEnter(e) {
    e.preventDefault();
    const column = e.target.closest('.kanban-column');
    if (column) {
      column.classList.add('drag-over');
    }
  }

  handleDragLeave(e) {
    const column = e.target.closest('.kanban-column');
    if (column) {
      // relatedTargetがカラム内の別の要素の場合はハイライト維持
      const relatedTarget = e.relatedTarget;
      if (!column.contains(relatedTarget)) {
        column.classList.remove('drag-over');
      }
    }
  }

  handleDrop(e) {
    e.preventDefault();

    const dropZone = e.target.closest('[data-drop-status]');
    if (!dropZone) return;

    const newStatus = dropZone.dataset.dropStatus;

    // カラムのハイライト解除
    const column = dropZone.closest('.kanban-column');
    if (column) {
      column.classList.remove('drag-over');
    }

    try {
      const data = JSON.parse(e.dataTransfer.getData('text/plain'));
      const { courseId, ticketId } = data;

      // データストアを更新
      const ticket = store.updateTicketStatus(courseId, ticketId, newStatus);
      if (ticket) {
        // コールバックでUIを更新
        if (this.onStatusChange) {
          this.onStatusChange(courseId, ticketId, newStatus);
        }
      }
    } catch (err) {
      console.error('ドロップ処理エラー:', err);
    }
  }

  // ステータス変更時のコールバック（appで設定）
  onStatusChange = null;
}

// グローバルインスタンス
const dragDrop = new DragDropManager();
