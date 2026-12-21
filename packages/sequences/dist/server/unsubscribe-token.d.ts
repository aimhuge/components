export interface UnsubscribePayload {
    orgId: string;
    email: string;
    sequenceId: string | null;
}
export declare function signUnsubscribeToken(secret: string, p: UnsubscribePayload): string;
export declare function verifyUnsubscribeToken(secret: string, token: string): UnsubscribePayload | null;
/** RFC 8058 one-click headers for a sequence email. */
export declare function unsubscribeHeaders(url: string): Record<string, string>;
