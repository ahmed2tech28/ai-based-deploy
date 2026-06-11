import express from 'express';
import { dockerCLI } from './services/docker-cli.js';
import httpProxy from "http-proxy";

const dockerApp = express();
const proxyApp = express();

dockerApp.use(express.json());
dockerApp.use(express.static(process.cwd() + '/public'));

const proxy = httpProxy.createProxyServer({});

const DOCKER_NETWORK = "ai-deploy-network";
// TODO: add a queued deployment layer so requests can be retried if Docker is temporarily unavailable.
// TODO: maintain a restart queue for containers that exist but are stopped or unhealthy.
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

        // 1. Pull image
        await dockerCLI.pullImage(image, tag);

        // 2. Run container
        const containerId = await dockerCLI.runContainer({
            image,
            tag,
            name: containerName,
            network: DOCKER_NETWORK,
        });

        res.json({
            message: "Container deployed successfully",
            containerId,
            containerName, // 👈 IMPORTANT for subdomain
            image: `${image}:${tag}`,
            subdomain: `${containerName}.${DNS}`, // optional preview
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
            // ignore stop errors (already stopped / not running)
        }

        // 2. Force remove container
        await dockerCLI.removeContainer(identifier);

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

dockerApp.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}`);
});

proxyApp.use((req, res) => {
    const host = req.headers.host;
    const subdomain = getSubdomain(host);

    if (!subdomain) {
        return res.status(404).send("No subdomain found");
    }

    // TODO: if the Docker daemon is down, enqueue the request and retry when it is available.
    // TODO: if the container exists but is not running, attempt to restart it before proxying.
    // TODO: handle container health checks and restart errors more gracefully.
    // target container inside docker network
    const target = `http://${subdomain}:80`;

    proxy.web(req, res, {
        target,
        changeOrigin: true,
    }, (err) => {
        res.status(502).send("Bad Gateway: container not reachable");
    });
});

proxyApp.listen(80, () => {
    console.log("Proxy running on http://localhost:80");
});