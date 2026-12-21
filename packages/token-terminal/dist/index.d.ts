export type TokenTerminalDays = 1 | 7 | 30 | 0;
export type TokenTerminalRanking = {
    title: string;
    items: {
        label: string;
        cost: number | null;
        tokens: number;
        requests: number;
    }[];
};
export type TokenTerminalLog = {
    id: string;
    createdAt: string;
    operation: string;
    model?: string | null;
    status?: string;
    totalTokens: number | null;
    estimatedCostUsd: number | null;
};
export type TokenTerminalStats = {
    totalCostUsd: number | null;
    totalPromptTokens: number;
    totalCompletionTokens: number;
    totalTokens: number;
    totalRequests: number;
    unpricedRequests: number;
    unmeteredRequests: number;
    rankings: TokenTerminalRanking[];
    recentLogs: TokenTerminalLog[];
};
