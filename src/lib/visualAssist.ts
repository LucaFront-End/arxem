export type VisualFontScale = 'normal' | 'lg' | 'xl';

export interface VisualAssistState {
  scale: VisualFontScale;
  highContrast: boolean;
}

const STORAGE_KEY = 'arxem_visual_assist_v1';

const DEFAULT_STATE: VisualAssistState = {
  scale: 'normal',
  highContrast: false,
};

let currentState: VisualAssistState = { ...DEFAULT_STATE };
let initialized = false;

function sanitizeState(raw: Partial<VisualAssistState> | null | undefined): VisualAssistState {
  const scale: VisualFontScale =
    raw?.scale === 'lg' || raw?.scale === 'xl' ? raw.scale : 'normal';
  return {
    scale,
    highContrast: Boolean(raw?.highContrast),
  };
}

export function applyVisualAssistToDom(state: VisualAssistState): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  if (state.scale === 'normal') {
    delete root.dataset.arxemFont;
  } else {
    root.dataset.arxemFont = state.scale;
  }

  if (state.highContrast) {
    root.dataset.arxemContrast = 'high';
  } else {
    delete root.dataset.arxemContrast;
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<VisualAssistState>('arxem-visual-assist-changed', {
        detail: state,
      })
    );
    window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
  }
}

export function initVisualAssist(): void {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      currentState = sanitizeState(JSON.parse(raw) as Partial<VisualAssistState>);
    }
  } catch {
    currentState = { ...DEFAULT_STATE };
  }

  applyVisualAssistToDom(currentState);
}

export function getVisualAssistState(): VisualAssistState {
  return currentState;
}

export function setVisualAssistState(
  partial: Partial<VisualAssistState>
): VisualAssistState {
  currentState = sanitizeState({
    ...currentState,
    ...partial,
  });

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(currentState));
    } catch {
      // Ignore storage quota errors
    }
  }

  applyVisualAssistToDom(currentState);
  return currentState;
}

export function resetVisualAssist(): VisualAssistState {
  return setVisualAssistState({ ...DEFAULT_STATE });
}
