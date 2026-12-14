import { create } from 'zustand';

interface UiState {
  assistantOpen: boolean;
  assistantPoolId?: string;
  socketConnected: boolean;
  openAssistant: (poolId?: string) => void;
  closeAssistant: () => void;
  setSocketConnected: (v: boolean) => void;
}

export const useUi = create<UiState>((set) => ({
  assistantOpen: false,
  socketConnected: false,
  openAssistant: (poolId) => set({ assistantOpen: true, assistantPoolId: poolId }),
  closeAssistant: () => set({ assistantOpen: false }),
  setSocketConnected: (v) => set({ socketConnected: v }),
}));
