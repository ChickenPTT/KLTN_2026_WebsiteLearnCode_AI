// Chặn copy/cut/paste trong Monaco editor (luyện tập + đấu hạng).
// ĐỂ BẬT LẠI: đổi EDITOR_COPY_PASTE_ENABLED = true, hoặc xóa lời gọi
// disableEditorCopyPaste(...) trong onMount của PracticePage / ContestPage.
export const EDITOR_COPY_PASTE_ENABLED = false;

export function disableEditorCopyPaste(editor: unknown): void {
  if (EDITOR_COPY_PASTE_ENABLED) return;

  const ed = editor as {
    onKeyDown: (cb: (e: { keyCode: number; browserEvent: KeyboardEvent }) => void) => void;
    getDomNode?: () => HTMLElement | null;
  };

  // Ctrl/Cmd + C / X / V
  ed.onKeyDown((e) => {
    const ctrl = e.browserEvent.ctrlKey || e.browserEvent.metaKey;
    if (ctrl && (e.browserEvent.keyCode === 67 || e.browserEvent.keyCode === 86 || e.browserEvent.keyCode === 88)) {
      e.browserEvent.preventDefault();
      e.browserEvent.stopPropagation();
    }
  });

  // Chặn sự kiện clipboard trực tiếp trên DOM của editor (paste qua menu/chuột)
  const dom = ed.getDomNode?.();
  if (dom) {
    for (const type of ['copy', 'cut', 'paste']) {
      dom.addEventListener(
        type,
        (e) => {
          e.preventDefault();
          e.stopPropagation();
        },
        true
      );
    }
  }
}
