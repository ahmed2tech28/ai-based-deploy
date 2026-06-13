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
    repoUrl: string | null;
    outDir: string;
}

export const deploymentWorker = new Worker(
    QUEUE_NAME,
    async (job: Job<DeploymentData>) => {
        const {
            image,
            tag,
            name,
            network,
            repoUrl,
            outDir
        } = job.data;

        try {
            let imageToRun = image;

            if (repoUrl) {
                imageToRun = `deploy-${name}`;

                await dockerCLI.buildImage({
                    repoUrl,
                    outDir,
                    imageName: imageToRun,
                });
            } else {
                await dockerCLI.pullImage(image, tag);
            }

            console.log(`Deploying container ${name} with image ${imageToRun}:${tag}`);
            await dockerCLI.runContainer({
                image: imageToRun,
                tag: "latest",
                name,
                network,
            });

            await proxyCache.set(
                name,
                `http://${name}:80`
            );

        } catch (err) {
            throw err;
        }
    },
    {
        connection: redisConnection,
    }
);