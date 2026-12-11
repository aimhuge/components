export interface AdminCaller {
    email: string | null | undefined;
}
/** API and proxy callers can check access without importing Next page navigation. */
export declare function isAdminCaller(caller: AdminCaller): boolean;
