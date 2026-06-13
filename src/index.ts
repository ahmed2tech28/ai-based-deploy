import express from 'express';
import { dockerCLI } from './services/docker-cli.js';
import httpProxy from "http-proxy";
import { deploymentQueue } from './services/queue.js';
import { proxyCache } from './services/cache.js';

const dockerApp = express();
const proxyApp = express();

dockerApp.use(express.json());
dockerApp.use(express.static(process.cwd() + '/public'));

const proxy = httpProxy.createProxyServer({});

const DOCKER_NETWORK = "ai-deploy-network";
const port = 3000;
const DNS = "localhost";

dockerApp.get('/', (req, res) => {
    res.send('Hello, World!');
});

function getSubdomain(host: string | undefined) {
    if (!host) return null;

    // remove port
    const cleanHost = host.split(":")[0] as string;

    const parts = cleanHost.split(".");

    // localhost case: my-app.localhost
    if (parts.length === 2) {
        return parts[0];
    }

    // fallback for real domains
    return parts.length > 2 ? parts[0] : null;
}

dockerApp.post("/container", async (req, res) => {
    try {
        let { image, tag = "latest", name } = req.body;

        if (!image || !name) {
            return res.status(400).json({
                error: "image and name are required",
            });
        }

        // 🔥 make it subdomain-safe
        const slug = name
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");

        const containerName = slug;

        // Check if a container with this name is already running
        const exists = await dockerCLI.containerExists(containerName, true);
        if (exists) {
            return res.status(400).json({
                error: "Container name is already in use or a running container exists with that name",
            });
        }

        // Add to deployment queue
        const job = await deploymentQueue.add("deploy", {
            image,
            tag,
            name: containerName,
            network: DOCKER_NETWORK,
            repoUrl: null
        });

        res.json({
            message: "Deployment queued successfully",
            jobId: job.id,
            containerName,
            subdomain: `${containerName}.${DNS}`,
        });
    } catch (err: any) {
        res.status(500).json({
            error: err.message || err,
        });
    }
});

dockerApp.delete("/container/delete/:identifier", async (req, res) => {
    try {
        const { identifier } = req.params;

        if (!identifier) {
            return res.status(400).json({
                error: "Container identifier is required",
            });
        }

        // 1. Try stopping container (safe ignore if already stopped)
        try {
            await dockerCLI.stopContainer(identifier);
        } catch (err) {
            // ignore stop errors
        }

        // 2. Force remove container
        await dockerCLI.removeContainer(identifier);

        // 3. Remove from cache
        await proxyCache.delete(identifier);

        return res.json({
            message: "Container deleted successfully",
            identifier,
        });

    } catch (err: any) {
        return res.status(500).json({
            error: err.message || err,
        });
    }
});


dockerApp.post("/deploy", async (req, res) => {
    try {
        let { name, repo, outDir = "dist" } = req.body;
        // let { image, tag = "latest", name } = req.body;

        // 🔥 make it subdomain-safe
        const slug = name
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");

        const containerName = slug;

        // Check if a container with this name is already running
        const exists = await dockerCLI.containerExists(containerName, false);
        if (exists) {
            return res.status(400).json({
                error: "Container name is already in use or a running container exists with that name",
            });
        }

        // Add to deployment queue
        const job = await deploymentQueue.add("deploy", {
            image: "nginx",
            tag: "latest",
            name: containerName,
            network: DOCKER_NETWORK,
            repoUrl: repo,
            outDir,
        });

        res.json({
            message: "Deployment queued successfully",
            jobId: job.id,
            containerName,
            subdomain: `${containerName}.${DNS}`,
        });
    } catch (err: any) {
        res.status(500).json({
            error: err.message || err,
        });
    }
});

dockerApp.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}`);
});

proxyApp.use(async (req, res) => {
    const host = req.headers.host;
    const subdomain = getSubdomain(host);

    if (!subdomain) {
        return res.status(404).send("No subdomain found");
    }

    // 1. Check LevelDB cache first
    let target = await proxyCache.get(subdomain);

    if (!target) {
        // Fallback: try to see if container exists but isn't cached
        // (This could happen after a restart or if cache was cleared)
        // For now, we'll just assume it's http://subdomain:80 within the docker network
        target = `http://${subdomain}:80`;
        // Optionally update cache here after verifying it works
    }

    proxy.web(req, res, {
        target,
        changeOrigin: true,
    }, (err) => {
        // If it fails, maybe the cache is stale
        res.status(502).send("Bad Gateway: container not reachable");
    });
});

proxyApp.listen(80, () => {
    console.log("Proxy running on http://localhost:80");
});