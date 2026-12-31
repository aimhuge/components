import type { SupabaseClient } from "@supabase/supabase-js";
import type { DeviceStore } from "./device-authorization.js";
/** Adapter for the shared mcp_* request/rate schema and transactional device RPCs. */
export declare function createSupabaseDeviceStore(service: SupabaseClient, options?: {
    legacyScope?: string;
}): DeviceStore;
