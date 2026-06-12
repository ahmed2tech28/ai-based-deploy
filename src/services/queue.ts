import { Queue, Worker, Job } from "bullmq";
import { redisConnection } from "./redis.js";
import { dockerCLI } from "./docker-cli.js";
import { proxyCache } from "./cache.js";

const QUEUE_NAME = "deployments";

export const deploymentQueue = new Queue(QUEUE_NAME, {
    connection: redisConnection,
});

interface DeploymentData {
    image: string;
    tag: string;
    name: string;
    network: string;
}

export const deploymentWorker = new Worker(
    QUEUE_NAME,
    async (job: Job<DeploymentData>) => {
        const { image, tag, name, network } = job.data;
        console.log(`Processing deployment: ${name}`);

        try {
            // 1. Pull image
            await dockerCLI.pullImage(image, tag);

            // 2. Run container
            await dockerCLI.runContainer({
                image,
                tag,
                name,
                network,
            });

            // 3. Cache target
            const target = `http://${name}:80`;
            await proxyCache.set(name, target);

            console.log(`Successfully deployed: ${name}`);
        } catch (err: any) {
            console.error(`Failed to deploy ${name}:`, err);
            throw err; // Allow BullMQ to retry
        }
    },
    { connection: redisConnection }
);
