import { Level } from "level";
import path from "path";

// Persistence layer for proxy mappings
const dbPath = path.join(process.cwd(), "cache-db");
export const cache = new Level<string, string>(dbPath);

export const proxyCache = {
    async set(subdomain: string, target: string) {
        await cache.put(subdomain, target);
    },

    async get(subdomain: string): Promise<string | null> {
        try {
            return await cache.get(subdomain);
        } catch (err: any) {
            if (err.notFound) return null;
            throw err;
        }
    },

    async delete(subdomain: string) {
        await cache.del(subdomain);
    }
};
