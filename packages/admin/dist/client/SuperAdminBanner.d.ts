import { type ReactNode } from "react";
export interface SuperAdminSession {
    id?: string | null;
    name?: string | null;
    email?: string | null;
    teamSlug?: string | null;
    teamId?: string | null;
    isSuperAdmin?: boolean;
}
export declare function SuperAdminBanner({ session, actingAs }: {
    session?: SuperAdminSession | null;
    actingAs?: {
        name: string;
        exit: ReactNode;
    };
}): import("react").JSX.Element;
