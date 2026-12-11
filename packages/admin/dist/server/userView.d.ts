import { type AdminCaller } from "./requireSuperAdmin.js";
/** Host-only so an app on a sibling subdomain cannot set the view cookie. */
export declare const USER_VIEW_COOKIE = "__Host-aimhuge-user-view";
export interface UserViewActor extends AdminCaller {
    id: string;
}
export interface UserView {
    viewId: string;
    actorId: string;
    targetId: string;
    startedAt: string;
    expiresAt: string;
}
export interface UserViewAuditEvent extends UserView {
    action: "start" | "end";
    at: string;
}
interface UserViewConfig {
    /** A dedicated, random signing secret per app and environment. */
    secret: string;
    audit: (event: UserViewAuditEvent) => Promise<void>;
    /** Check the app's audit store so a cookie copied before exit stays revoked. */
    isActive: (viewId: string) => Promise<boolean>;
}
export declare function userViewAllowsMethod(view: boolean | UserView | null, method: string): boolean;
export declare function createUserView({ secret, audit, isActive }: UserViewConfig): {
    start(actor: UserViewActor, targetId: string): Promise<{
        name: string;
        value: string;
        path: string;
        sameSite: "strict";
        httpOnly: boolean;
        secure: boolean;
        maxAge: number;
    }>;
    resolve(actor: UserViewActor | null, value?: string): Promise<{
        effectiveUserId: string | null;
        view: UserView | null;
    }>;
    end(actor: UserViewActor, value?: string): Promise<void>;
};
export {};
