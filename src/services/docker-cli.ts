import { exec } from "child_process";

class DockerCLI {
    private run(command: string): Promise<string> {
        return new Promise((resolve, reject) => {
            exec(command, (error, stdout, stderr) => {
                if (error) return reject(stderr || error.message);
                resolve(stdout.trim());
            });
        });
    }

    /**
     * Pull image
     */
    async pullImage(image: string, tag: string = "latest") {
        const cmd = `docker pull ${image}:${tag}`;
        return this.run(cmd);
    }

    /**
     * Create + run container
     */
    async runContainer(params: {
        image: string;
        tag?: string;
        name: string;
        network?: string;
    }) {
        const imageTag = `${params.image}:${params.tag || "latest"}`;

        const network = params.network
            ? `--network ${params.network}`
            : "";

        const cmd = `docker run -d --name ${params.name} ${network} ${imageTag}`;

        return this.run(cmd);
    }

    /**
     * Stop container
     */
    async stopContainer(name: string) {
        return this.run(`docker stop ${name}`);
    }

    /**
     * Remove container
     */
    async removeContainer(name: string) {
        return this.run(`docker rm -f ${name}`);
    }

    /**
     * Get logs
     */
    async logs(name: string) {
        return this.run(`docker logs ${name}`);
    }

    /**
     * List containers
     */
    async listContainers() {
        return this.run(`docker ps -a`);
    }
}

export const dockerCLI = new DockerCLI();