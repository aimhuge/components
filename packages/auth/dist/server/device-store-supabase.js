/** Adapter for the shared mcp_* request/rate schema and transactional device RPCs. */
export function createSupabaseDeviceStore(service, options = {}) {
    // Transitional mode maps the existing BlastCP RPC signatures. Use v2 SQL for
    // new apps and after migration: it checks exact scope and enabled client in
    // the same transaction, and returns issued_scope instead of assuming it.
    const legacy = options.legacyScope;
    const unavailable = () => { throw new Error("Device store unavailable"); };
    return {
        async throttle(key, limit, windowSeconds) {
            const { data, error } = await service.rpc("mcp_device_throttle", { p_key: key, p_limit: limit, p_window: windowSeconds });
            if (error || typeof data !== "boolean")
                return unavailable();
            return data;
        },
        async findClient(id) {
            const { data, error } = await service.from("mcp_clients").select("client_id,client_name,device_grant_enabled").eq("client_id", id).maybeSingle();
            if (error)
                return unavailable();
            if (!data)
                return null;
            if (typeof data.client_id !== "string" || typeof data.client_name !== "string" || typeof data.device_grant_enabled !== "boolean")
                return unavailable();
            return { id: data.client_id, name: data.client_name, deviceGrantEnabled: data.device_grant_enabled };
        },
        async registerClient(client) {
            const { error } = await service.from("mcp_clients").insert({ client_id: client.id, client_name: client.name, redirect_uris: [], device_grant_enabled: true });
            if (error)
                unavailable();
        },
        async insertRequest(row) {
            if (legacy && row.scope !== legacy)
                unavailable();
            const { error } = await service.from("mcp_device_requests").insert({ device_hash: row.deviceHash, user_hash: row.userHash, client_id: row.clientId, resource: row.resource,
                scope: row.scope, offline: row.offline, expires_at: row.expiresAt, poll_interval: row.pollIntervalSeconds, next_poll_at: row.nextPollAt });
            if (error)
                unavailable();
        },
        async findRequestByUserHash(hash) {
            const { data, error } = await service.from("mcp_device_requests").select("device_hash,user_hash,client_id,resource,scope,offline,status,expires_at,approved_user_id").eq("user_hash", hash).maybeSingle();
            if (error)
                return unavailable();
            if (!data)
                return null;
            if (![data.device_hash, data.user_hash, data.client_id, data.resource, data.scope, data.status, data.expires_at].every(v => typeof v === "string") ||
                !["pending", "approved", "denied", "consumed"].includes(data.status) || typeof data.offline !== "boolean" ||
                (data.approved_user_id !== null && typeof data.approved_user_id !== "string"))
                return unavailable();
            return { deviceHash: data.device_hash, userHash: data.user_hash, clientId: data.client_id, resource: data.resource, scope: data.scope, offline: data.offline,
                status: data.status, expiresAt: data.expires_at, approvedUserId: data.approved_user_id };
        },
        async decideRequest(row) {
            if (legacy && row.scope !== legacy)
                return false;
            const { data, error } = await service.rpc(legacy ? "mcp_decide_device_request" : "mcp_decide_device_request_v2", {
                p_device: row.deviceHash, p_user_hash: row.userHash, p_user: row.userId, p_approve: row.approve, p_client: row.clientId, p_resource: row.resource, p_offline: row.offline,
                ...(!legacy ? { p_scope: row.scope } : {}),
            });
            if (error || typeof data !== "boolean")
                return unavailable();
            return data;
        },
        async pollAndConsume(row) {
            if (row.renewableAccessSeconds !== 3600)
                return unavailable();
            if (legacy && (row.supportedScopes.length !== 1 || row.supportedScopes[0] !== legacy || row.accessSeconds !== 2592000 || row.renewableAccessSeconds !== 3600))
                return unavailable();
            // Legacy SQL locks the device row but does not recheck the client flag.
            // Precheck that flag here until v2 migration; this is not a substitute
            // for v2's transactional binding if client flags can change concurrently.
            if (legacy) {
                const { data, error } = await service.from("mcp_clients").select("device_grant_enabled").eq("client_id", row.clientId).maybeSingle();
                if (error)
                    return unavailable();
                if (!data?.device_grant_enabled)
                    return { outcome: "invalid_grant" };
            }
            const { data, error } = await service.rpc(legacy ? "mcp_poll_device_request" : "mcp_poll_device_request_v2", {
                p_device: row.deviceHash, p_client: row.clientId, p_resource: row.resource, p_access_hash: row.accessHash, p_grant_hash: row.grantHash, p_refresh_hash: row.refreshHash,
                p_refresh_enabled: row.refreshEnabled, p_blocked_owner: row.blockedOwnerId, ...(!legacy ? { p_supported_scopes: row.supportedScopes, p_access_seconds: row.accessSeconds, p_renewable_seconds: row.renewableAccessSeconds } : {}),
            });
            if (error || !Array.isArray(data) || data.length !== 1)
                return unavailable();
            const result = data[0];
            if (["invalid_grant", "expired_token", "access_denied", "authorization_pending", "slow_down"].includes(result.outcome))
                return { outcome: result.outcome };
            if (result.outcome !== "ok" || typeof result.access_seconds !== "number" || typeof result.offline_granted !== "boolean" || typeof (legacy ?? result.issued_scope) !== "string")
                return unavailable();
            return { outcome: "ok", scope: legacy ?? result.issued_scope, accessSeconds: result.access_seconds, offlineGranted: result.offline_granted };
        },
        async pruneExpired(before, limit) {
            const { data, error } = await service.from("mcp_device_requests").select("device_hash").lt("expires_at", before).order("expires_at").limit(limit);
            if (error)
                return unavailable();
            if (data?.length) {
                const result = await service.from("mcp_device_requests").delete().in("device_hash", data.map(r => r.device_hash));
                if (result.error)
                    unavailable();
            }
        },
    };
}
