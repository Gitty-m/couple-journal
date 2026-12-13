const KEY = 'zugi:import-ai';

/** Whether the last import here asked AI for titles. Off until someone chooses it. */
export function lastAiChoice() {
  try {
    return localStorage.getItem(KEY) === 'yes';
  } catch {
    return false;
  }
}

export function saveAiChoice(useAi) {
  try {
    localStorage.setItem(KEY, useAi ? 'yes' : 'no');
  } catch {
    // Storage may be unavailable (private mode): the choice then starts off every time.
  }
}
