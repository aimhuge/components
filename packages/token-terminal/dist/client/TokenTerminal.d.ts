import type { ReactElement } from "react";
import type { TokenTerminalDays } from "../index.js";
export type TokenTerminalProps = {
    statsUrl: string;
    backHref?: string;
    subtitle?: string;
    initialDays?: TokenTerminalDays;
    showCost?: boolean;
};
export declare function TokenTerminal({ statsUrl, backHref, subtitle, initialDays, showCost }: TokenTerminalProps): ReactElement;
