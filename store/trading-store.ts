// store/trading-store.ts

import { create } from "zustand";
import { TradeSignal, CopiedTrade } from "@prisma/client";

interface TradingState {
  activeSignals: TradeSignal[];
  copiedTrades: CopiedTrade[];
  isLoading: boolean;
  error: string | null;

  setActiveSignals: (signals: TradeSignal[]) => void;
  setCopiedTrades: (trades: CopiedTrade[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  addSignal: (signal: TradeSignal) => void;
  addCopiedTrade: (trade: CopiedTrade) => void;
  clear: () => void;
}

export const useTradingStore = create<TradingState>((set) => ({
  activeSignals: [],
  copiedTrades: [],
  isLoading: false,
  error: null,

  setActiveSignals: (signals) => set({ activeSignals: signals }),
  setCopiedTrades: (trades) => set({ copiedTrades: trades }),
  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),
  addSignal: (signal) =>
    set((state) => ({
      activeSignals: [signal, ...state.activeSignals],
    })),
  addCopiedTrade: (trade) =>
    set((state) => ({
      copiedTrades: [trade, ...state.copiedTrades],
    })),
  clear: () => set({
    activeSignals: [],
    copiedTrades: [],
    isLoading: false,
    error: null,
  }),
}));
