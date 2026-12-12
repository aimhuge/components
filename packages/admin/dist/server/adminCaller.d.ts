export interface AdminCaller {
    email?: string | null | undefined;
    /** The app's verified, server-side role decision. Present-but-undefined denies. */
    isSuperAdmin?: boolean | undefined;
}
/** API and proxy callers can check access without importing Next page navigation. */
export declare function isAdminCaller(caller: AdminCaller): boolean;
